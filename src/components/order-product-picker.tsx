import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProductVariantPicker, useVariantSelection } from "@/components/product-variants";
import { FormScroll } from "@/components/form-scroll";
import { Button, Field } from "@/components/ui";
import { colors, fonts, radius } from "@/constants/theme";
import { api, type ProductCard, type ProductDetail, type ProductList } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { formatProductDisplayName, variantDisplayName } from "@/lib/product-name";
import { useSession } from "@/lib/session";
import { mergeVariantSpecs, resolveVariantPricing } from "@/lib/variants";

const UNITS = ["Pkt", "Pcs", "Dzn", "Bnd", "Set", "C.S."] as const;
type Unit = (typeof UNITS)[number];

export type OrderProductPick = {
  productId: string;
  variantId: string | null;
  particular: string;
  image: string | null;
  sku: string;
  quantity: string;
  unit: Unit;
  quotedRate: string;
};

type ProductGroup = {
  id: string;
  title: string;
  subtitle: string;
  image: string | null;
  mrp: number | null;
  outOfStock: boolean;
  hits: ProductCard[];
  previewVariantId: string | null;
};

function orderLabel(brand: string | undefined, name: string, sku?: string | null) {
  const label = brand?.trim() ? `${brand.trim()} ${name.trim()}` : name.trim();
  const code = sku?.trim();
  if (code && !label.toLowerCase().includes(code.toLowerCase())) return `${label} · ${code}`;
  return label;
}

function groupProducts(cards: ProductCard[]): ProductGroup[] {
  const groups: ProductGroup[] = [];
  const indexById = new Map<string, number>();
  for (const card of cards) {
    const existing = indexById.get(card.id);
    if (existing == null) {
      indexById.set(card.id, groups.length);
      groups.push({
        id: card.id,
        title: card.name,
        subtitle: "",
        image: card.image || null,
        mrp: card.mrp,
        outOfStock: Boolean(card.outOfStock),
        hits: [card],
        previewVariantId: card.variantId ?? null,
      });
      continue;
    }
    const group = groups[existing];
    group.hits.push(card);
    if (!group.image && card.image) group.image = card.image;
    if (group.mrp == null && card.mrp != null) group.mrp = card.mrp;
    if (!group.previewVariantId && card.variantId) group.previewVariantId = card.variantId;
  }

  return groups.map((group) => {
    const parent = group.hits.find((hit) => !hit.variantId);
    const variants = group.hits.filter((hit) => hit.variantId);
    const lead = variants[0] ?? parent ?? group.hits[0];
    const optionCount = variants.length;
    const meta = [lead.brand, lead.category, lead.sku].filter((part) => part?.trim()).join(" · ");
    return {
      ...group,
      title: parent?.name || lead.name,
      subtitle:
        optionCount > 1
          ? `${meta}${meta ? " · " : ""}${optionCount} variants match`
          : meta,
      image: lead.image || group.image,
      mrp: lead.mrp ?? group.mrp,
      previewVariantId: lead.variantId ?? null,
      outOfStock: group.hits.some((hit) => hit.outOfStock),
    };
  });
}

function ProductPhoto({
  uri,
  style,
  radiusSize = 10,
}: {
  uri?: string | null;
  style: { width: number; height: number };
  radiusSize?: number;
}) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={[style, styles.photoFallback, { borderRadius: radiusSize }]}>
        <Text style={styles.photoFallbackText}>No photo</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[style, { borderRadius: radiusSize }]}
      contentFit="cover"
      onError={() => setFailed(true)}
    />
  );
}

export function OrderProductSearch({ onAdd }: { onAdd: (pick: OrderProductPick) => void }) {
  const { adminToken } = useSession();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [detail, setDetail] = useState<{ productId: string; variantId: string | null } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const products = useQuery({
    queryKey: ["admin-order-products", debounced, adminToken],
    enabled: Boolean(adminToken) && debounced.length >= 2,
    queryFn: () => api<ProductList>(`/api/v1/products?limit=20&q=${encodeURIComponent(debounced)}`),
  });

  const groups = useMemo(() => groupProducts(products.data?.data ?? []), [products.data?.data]);

  function addCard(card: ProductCard, quantity = "1", unit: Unit = "Pcs", quotedRate?: string) {
    const priced = card.mrp ?? card.price;
    onAdd({
      productId: card.id,
      variantId: card.variantId ?? null,
      particular: orderLabel(card.brand, card.name, card.sku),
      image: card.image || null,
      sku: card.sku || "",
      quantity,
      unit,
      quotedRate: quotedRate ?? (priced == null ? "" : String(priced)),
    });
    setQuery("");
    setDebounced("");
    setDetail(null);
  }

  return (
    <View style={styles.searchBlock}>
      <Text style={styles.section}>Find a product</Text>
      <Text style={styles.hint}>Search by name, finish, size, or code. Open a product to check the photo and variant before you add it.</Text>
      <Field label="Search products" value={query} onChangeText={setQuery} placeholder="Type at least 2 letters" autoCorrect={false} />
      {query.trim().length > 0 && query.trim().length < 2 ? (
        <Text style={styles.hint}>Keep typing — search starts at 2 letters.</Text>
      ) : null}
      {products.isFetching ? <ActivityIndicator color={colors.navy} /> : null}
      {products.isError ? <Text style={styles.error}>Products could not be loaded. Try the search again.</Text> : null}
      {debounced.length >= 2 && !products.isFetching && !products.isError && groups.length === 0 ? (
        <Text style={styles.hint}>No products match “{debounced}”.</Text>
      ) : null}
      {groups.map((group) => {
        const single = group.hits.length === 1;
        const thumbs = [...new Set(group.hits.map((hit) => hit.image).filter(Boolean))].slice(0, 4);
        return (
          <View key={group.id} style={styles.result}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${group.title}`}
              onPress={() => setDetail({ productId: group.id, variantId: group.previewVariantId })}
              style={styles.resultMain}
            >
              <ProductPhoto uri={group.image} style={styles.thumb} />
              <View style={styles.resultCopy}>
                <Text style={styles.resultTitle} numberOfLines={2}>
                  {group.title}
                </Text>
                {group.subtitle ? (
                  <Text style={styles.resultMeta} numberOfLines={2}>
                    {group.subtitle}
                  </Text>
                ) : null}
                <Text style={styles.resultPrice}>{typeof group.mrp === "number" ? formatINR(group.mrp) : "No rate"}</Text>
                {group.outOfStock ? <Text style={styles.stock}>Out of stock</Text> : null}
                {thumbs.length > 1 ? (
                  <View style={styles.thumbRow}>
                    {thumbs.map((uri) => (
                      <ProductPhoto key={uri} uri={uri} style={styles.miniThumb} radiusSize={6} />
                    ))}
                  </View>
                ) : null}
              </View>
            </Pressable>
            <View style={styles.resultActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDetail({ productId: group.id, variantId: group.previewVariantId })}
                style={styles.action}
              >
                <Text style={styles.actionText}>Details</Text>
              </Pressable>
              {single ? (
                <Pressable accessibilityRole="button" onPress={() => addCard(group.hits[0])} style={[styles.action, styles.actionPrimary]}>
                  <Text style={[styles.actionText, styles.actionTextOn]}>Add</Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDetail({ productId: group.id, variantId: group.previewVariantId })}
                  style={[styles.action, styles.actionPrimary]}
                >
                  <Text style={[styles.actionText, styles.actionTextOn]}>Choose variant</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}

      <ProductOrderSheet
        productId={detail?.productId ?? null}
        initialVariantId={detail?.variantId ?? null}
        visible={Boolean(detail)}
        onClose={() => setDetail(null)}
        onAdd={(pick) => {
          onAdd(pick);
          setQuery("");
          setDebounced("");
          setDetail(null);
        }}
      />
    </View>
  );
}

function ProductOrderSheet({
  productId,
  initialVariantId,
  visible,
  onClose,
  onAdd,
}: {
  productId: string | null;
  initialVariantId: string | null;
  visible: boolean;
  onClose: () => void;
  onAdd: (pick: OrderProductPick) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const product = useQuery({
    queryKey: ["admin-order-product", productId],
    enabled: visible && Boolean(productId),
    queryFn: () => api<{ data: ProductDetail; showRates?: boolean }>(`/api/v1/products/${productId}`),
  });
  const item = product.data?.data;
  const selection = useVariantSelection(item?.variants ?? [], initialVariantId);
  const picked = selection.selected;
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState<Unit>("Pcs");
  const [rate, setRate] = useState("");
  const [slide, setSlide] = useState(0);

  const showRates = product.data?.showRates ?? item?.showRates ?? true;
  const pricing = item ? resolveVariantPricing(picked, item) : null;
  const selectionKey = picked?.id ?? "parent";

  useEffect(() => {
    setQty("1");
    setUnit("Pcs");
    setSlide(0);
  }, [productId, initialVariantId]);

  useEffect(() => {
    setSlide(0);
    if (!pricing) return;
    setRate(pricing.mrp > 0 ? String(pricing.mrp) : "");
    const nextUnit = picked?.unit?.trim();
    if (nextUnit && (UNITS as readonly string[]).includes(nextUnit)) setUnit(nextUnit as Unit);
  }, [selectionKey, pricing?.mrp, picked?.unit]);

  const baseName = item?.baseName?.trim() || item?.name || "";
  const parentName = item
    ? formatProductDisplayName(baseName, {
        modelNumber: item.parentModelNumber,
        finish: item.parentFinish,
        size: item.parentSize,
      })
    : "";
  const displayName = item ? (picked ? variantDisplayName(baseName, picked) : parentName) : "";
  const displaySku = picked?.sku?.trim() || picked?.productCode?.trim() || item?.sku?.trim() || "";
  const variantImages = picked ? (picked.images?.filter(Boolean) ?? (picked.image ? [picked.image] : [])) : [];
  const images =
    variantImages.length > 0 ? variantImages : item?.images?.length ? item.images : item?.image ? [item.image] : [];
  const specs = item ? mergeVariantSpecs(item.specs ?? [], picked) : [];
  const description = picked?.description?.trim() || item?.description || "";
  const slideWidth = Math.max(width - 32, 240);

  function confirm() {
    if (!item) return;
    onAdd({
      productId: item.id,
      variantId: picked?.id ?? null,
      particular: orderLabel(item.brand, displayName, displaySku),
      image: images[0] || item.image || null,
      sku: displaySku,
      quantity: qty.trim() || "1",
      unit,
      quotedRate: rate.trim(),
    });
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { paddingTop: insets.top > 0 ? insets.top : 12 }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Product details</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close product details" onPress={onClose} style={styles.close}>
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
        {product.isLoading ? (
          <View style={styles.sheetCenter}>
            <ActivityIndicator color={colors.navy} />
          </View>
        ) : product.isError || !item ? (
          <View style={styles.sheetCenter}>
            <Text style={styles.error}>{product.error?.message || "This product could not be opened."}</Text>
            <Button label="Try again" variant="outline" onPress={() => void product.refetch()} />
          </View>
        ) : (
          <FormScroll contentContainerStyle={[styles.sheetBody, { paddingBottom: insets.bottom + 28 }]}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(event) => setSlide(Math.round(event.nativeEvent.contentOffset.x / slideWidth))}
            >
              {(images.length ? images : [null]).map((uri, index) => (
                <ProductPhoto key={`${uri ?? "empty"}-${index}`} uri={uri} style={{ width: slideWidth, height: 240 }} radiusSize={radius} />
              ))}
            </ScrollView>
            {images.length > 1 ? (
              <Text style={styles.slideCount}>
                Photo {Math.min(slide + 1, images.length)} of {images.length}
              </Text>
            ) : null}

            <Text style={styles.kicker}>{item.subcategory ? `${item.category} · ${item.subcategory}` : item.category}</Text>
            <Text style={styles.productName}>{displayName}</Text>
            {item.brand?.trim() ? <Text style={styles.resultMeta}>{item.brand.trim()}</Text> : null}
            {displaySku ? <Text style={styles.resultMeta}>Code {displaySku}</Text> : null}
            {showRates && pricing && pricing.mrp > 0 ? <Text style={styles.resultPrice}>{formatINR(pricing.mrp)}</Text> : null}
            {item.outOfStock ? <Text style={styles.stock}>Out of stock — you can still book it if the customer wants this item.</Text> : null}

            <ProductVariantPicker
              selection={selection}
              baseName={baseName}
              parentPricing={item}
              parentSku={item.sku}
              parentName={parentName}
              parentImage={item.images?.[0] || item.image}
              showRates={showRates}
            />

            {specs.length > 0 ? (
              <View style={styles.specList}>
                {specs.map((spec) => (
                  <View key={`${spec.key}-${spec.value}`} style={styles.specRow}>
                    <Text style={styles.specLabel}>{spec.label}</Text>
                    <Text style={styles.specValue}>{spec.value}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {description ? (
              <View style={styles.descriptionBlock}>
                <Text style={styles.specLabel}>Description</Text>
                <Text style={styles.description}>{description}</Text>
              </View>
            ) : null}

            <Text style={styles.section}>Add to this order</Text>
            <View style={styles.pair}>
              <View style={styles.pairItem}>
                <Field label="Qty" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
              </View>
              <View style={styles.pairItem}>
                <Field label="Quoted rate" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder="MRP" />
              </View>
            </View>
            <View style={styles.units}>
              {UNITS.map((itemUnit) => (
                <Pressable key={itemUnit} style={[styles.unit, unit === itemUnit && styles.unitOn]} onPress={() => setUnit(itemUnit)}>
                  <Text style={[styles.unitText, unit === itemUnit && styles.unitTextOn]}>{itemUnit}</Text>
                </Pressable>
              ))}
            </View>
            <Button label={picked ? "Add selected variant" : "Add this product"} onPress={confirm} />
          </FormScroll>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  searchBlock: { gap: 10 },
  section: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16, marginTop: 4 },
  hint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  error: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  result: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  resultMain: { flexDirection: "row", gap: 12, padding: 12 },
  thumb: { width: 84, height: 84, backgroundColor: colors.muted },
  resultCopy: { flex: 1, minWidth: 0, gap: 3 },
  resultTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 15 },
  resultMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  resultPrice: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14 },
  stock: { color: colors.danger, fontFamily: fonts.medium, fontSize: 12 },
  thumbRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  miniThumb: { width: 36, height: 36, backgroundColor: colors.muted },
  resultActions: { flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border },
  action: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" },
  actionPrimary: { backgroundColor: colors.navy },
  actionText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14 },
  actionTextOn: { color: colors.white },
  photoFallback: { backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" },
  photoFallbackText: { color: colors.steel, fontFamily: fonts.medium, fontSize: 11 },
  sheet: { flex: 1, backgroundColor: colors.background },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  sheetTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  close: { minHeight: 36, justifyContent: "center", paddingHorizontal: 4 },
  closeText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 15 },
  sheetCenter: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24 },
  sheetBody: { paddingHorizontal: 16, gap: 12 },
  slideCount: { color: colors.steel, fontFamily: fonts.medium, fontSize: 12, textAlign: "center" },
  kicker: { color: colors.steel, fontFamily: fonts.medium, fontSize: 12, textTransform: "uppercase" },
  productName: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 22, lineHeight: 28 },
  specList: { backgroundColor: colors.white, borderRadius: radius, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  specRow: { flexDirection: "row", gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  specLabel: { width: 120, color: colors.steel, fontFamily: fonts.medium, fontSize: 13 },
  specValue: { flex: 1, color: colors.navy, fontFamily: fonts.regular, fontSize: 14 },
  descriptionBlock: { gap: 6 },
  description: { color: colors.navy, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  pair: { flexDirection: "row", gap: 10 },
  pairItem: { flex: 1 },
  units: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  unit: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.white },
  unitOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  unitText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  unitTextOn: { color: colors.white },
});
