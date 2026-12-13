import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import { FavouriteButton } from "@/components/favourite-button";
import { ProductVariantPicker, useVariantSelection } from "@/components/product-variants";
import { AccountBenefits } from "@/components/account-benefits";
import { ProductGallery } from "@/components/product-gallery";
import { Button, Message, PriceBlock, ProductGrid, ScreenLoader } from "@/components/ui";
import { ApiError, api, type PriceAudience, type ProductDetail } from "@/lib/api";
import { productWebUrl } from "@/lib/product-links";
import { formatProductDisplayName, variantDisplayName } from "@/lib/product-name";
import { useSession } from "@/lib/session";
import { mergeVariantSpecs, resolveVariantPricing, variantIdentityKey } from "@/lib/variants";

export default function ProductScreen() {
  const { id, variant: initialVariantId } = useLocalSearchParams<{ id: string; variant?: string }>();
  const { token, adminToken, userType } = useSession();
  const client = useQueryClient();
  const [quantity, setQuantity] = useState(1);
  const [qtyText, setQtyText] = useState("1");
  const quantityRef = useRef(1);
  const qtyTextRef = useRef("1");
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState("");
  const product = useQuery({
    queryKey: ["product", id, token, adminToken],
    queryFn: () =>
      api<{ data: ProductDetail; showRates?: boolean; trade: boolean; audience?: PriceAudience }>(`/api/v1/products/${id}`),
  });
  const reviews = useQuery({
    queryKey: ["product-reviews", id],
    queryFn: () =>
      api<{ data: { id: string; rating: number; comment: string | null; userName: string }[]; summary: { average: number; total: number } }>(
        `/api/v1/products/${id}/reviews`,
      ),
  });
  const selection = useVariantSelection(product.data?.data.variants ?? [], initialVariantId);

  if (product.isLoading) return <ScreenLoader />;
  if (product.isError || !product.data?.data) {
    return <Message text={product.error?.message || "Product not found."} onRetry={() => product.refetch()} />;
  }

  const item = product.data.data;
  const showRates = product.data.showRates ?? item.showRates ?? false;
  const trade = Boolean(product.data.trade);
  const audience: PriceAudience | undefined =
    product.data.audience ?? (userType ?? (trade ? "retailer" : "guest"));
  const variants = item.variants ?? [];
  const picked = selection.selected;
  const pricing = resolveVariantPricing(picked, item, audience, trade);
  const baseName = item.baseName?.trim() || item.name;
  const parentName = formatProductDisplayName(baseName, {
    modelNumber: item.parentModelNumber,
    finish: item.parentFinish,
    size: item.parentSize,
  });
  const displayName = picked ? variantDisplayName(baseName, picked) : parentName;
  const displaySku =
    picked?.sku?.trim() || picked?.productCode?.trim() || item.sku?.trim() || picked?.unit?.trim() || "";
  const variantImages = picked
    ? (picked.images?.filter(Boolean) ?? (picked.image ? [picked.image] : []))
    : [];
  const galleryImages =
    variantImages.length > 0
      ? variantImages
      : item.images?.length
        ? item.images
        : [item.image];
  const displaySpecs = mergeVariantSpecs(item.specs ?? [], picked);
  const showDescription = picked?.description?.trim() || item.description;
  const isCurrentFavourited = picked?.id
    ? Boolean(item.favouritedVariantIds?.includes(picked.id))
    : Boolean(item.favourited);
  const ratingAverage = reviews.data?.summary.average ?? 0;
  const ratingTotal = reviews.data?.summary.total ?? 0;

  function applyQuantity(next: number) {
    const value = Math.min(999, Math.max(1, next));
    quantityRef.current = value;
    qtyTextRef.current = String(value);
    setQuantity(value);
    setQtyText(String(value));
    return value;
  }

  function parsedDraft() {
    const parsed = Number(qtyTextRef.current);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 999) return parsed;
    return quantityRef.current;
  }

  function onQuantityText(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 3);
    qtyTextRef.current = digits;
    setQtyText(digits);
    const parsed = Number(digits);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 999) {
      quantityRef.current = parsed;
      setQuantity(parsed);
    }
  }

  function commitQuantity() {
    return applyQuantity(parsedDraft());
  }

  function stepQuantity(delta: number) {
    applyQuantity(parsedDraft() + delta);
  }

  async function addToQuotation() {
    if (adminToken && !token) {
      router.push("/admin/orders/new");
      return;
    }
    if (!token) {
      router.push({ pathname: "/login", params: { notice: "quotation" } });
      return;
    }
    const nextQuantity = commitQuantity();
    setAdding(true);
    setNotice("");
    try {
      await api("/api/v1/quotations/bucket", {
        method: "POST",
        body: JSON.stringify({ productId: item.id, variantId: picked?.id ?? null, quantity: nextQuantity }),
      });
      setNotice("Added to your quotation bucket.");
      await client.invalidateQueries({ queryKey: ["bucket"] });
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "This could not be added.");
    } finally {
      setAdding(false);
    }
  }

  async function shareProduct() {
    const url = productWebUrl(item.id);
    // Android ignores `url` and shares `message` only. Keep a single https
    // product page in that text so Copy / WhatsApp opens it in the browser.
    const message = `${displayName}\n${url}`;
    try {
      await Share.share({ message, title: displayName, url });
    } catch {
      // cancelled
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.panel}>
        <Text style={styles.kicker}>
          {item.subcategory ? `${item.category} · ${item.subcategory}` : item.category}
        </Text>
        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.rating}>
          {ratingTotal > 0 ? `${ratingAverage.toFixed(1)} ★ · ${ratingTotal} reviews` : "No ratings yet"}
        </Text>
        {item.brand?.trim() ? <Text style={styles.meta}>{item.brand.trim()}</Text> : null}
        {item.outOfStock ? <Text style={styles.stockBadge}>Out of stock</Text> : null}
        <PriceBlock
          product={{
            mrp: pricing.mrp,
            price: pricing.mrp,
            priceLabel: "MRP",
            discountPercent: 0,
          }}
          sku={displaySku}
          showRates={showRates}
          light
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share product"
          onPress={() => void shareProduct()}
          style={({ pressed }) => [styles.shareBtn, pressed && styles.shareBtnPressed]}
        >
          <SymbolView
            name={{ ios: "square.and.arrow.up", android: "share", web: "share" }}
            tintColor={colors.white}
            size={15}
          />
          <Text style={styles.shareText}>Share</Text>
        </Pressable>
      </View>

      <View style={styles.galleryWrap}>
        <ProductGallery
          key={picked ? variantIdentityKey(picked) : "parent"}
          images={galleryImages}
          name={displayName}
        />
        <View style={styles.heart}>
          <FavouriteButton
            key={`${item.id}:${picked?.id ?? "parent"}`}
            productId={item.id}
            variantId={picked?.id ?? null}
            initial={isCurrentFavourited}
          />
        </View>
      </View>

      <View style={styles.body}>
        <ProductVariantPicker
          selection={selection}
          baseName={baseName}
          parentPricing={item}
          parentSku={item.sku}
          parentName={parentName}
          parentImage={item.images?.[0] || item.image}
          audience={audience}
          trade={trade}
          showRates={showRates}
        />
        {displaySpecs.map((spec) => (
          <View key={`${spec.key ?? spec.label}-${spec.value}`} style={styles.spec}>
            <Text style={styles.specLabel}>{spec.label}</Text>
            <Text style={styles.specValue}>{spec.value}</Text>
          </View>
        ))}
        {showDescription ? (
          <>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{showDescription}</Text>
          </>
        ) : null}

        <Text style={styles.sectionTitle}>Customer reviews</Text>
        {(reviews.data?.data ?? []).length === 0 ? (
          <Text style={styles.description}>No reviews yet.</Text>
        ) : (
          (reviews.data?.data ?? []).map((review) => (
            <View key={review.id} style={styles.review}>
              <Text style={styles.reviewTitle}>
                {review.userName} · {review.rating}★
              </Text>
              {review.comment ? <Text style={styles.description}>{review.comment}</Text> : null}
            </View>
          ))
        )}

        <View style={styles.quote}>
          {item.outOfStock ? (
            <>
              <Text style={styles.quoteTitle}>Out of stock</Text>
              <Text style={styles.quoteHint}>
                This product is unavailable right now. Check back later or browse similar items.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.quoteTitle}>
                {token ? "Request a quotation" : adminToken ? "Book an order" : "Sign in to unlock"}
              </Text>
              {token ? (
                <Text style={styles.quoteHint}>
                  Add this {displayName || "product"} with a quantity, then request the quotation and discuss it with OM PVRD.
                </Text>
              ) : adminToken ? (
                <Text style={styles.quoteHint}>
                  Prices are visible on this admin session. Book a sales order with the customer’s name and mobile.
                </Text>
              ) : (
                <AccountBenefits />
              )}
              {adminToken && !token ? null : (
              <View style={styles.qtyRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease quantity"
                  disabled={quantity <= 1}
                  style={[styles.qtyBtn, quantity <= 1 && styles.qtyBtnDisabled]}
                  onPress={() => stepQuantity(-1)}
                >
                  <Text style={styles.qtyBtnText}>−</Text>
                </Pressable>
                <TextInput
                  accessibilityLabel="Quantity"
                  value={qtyText}
                  onChangeText={onQuantityText}
                  onBlur={commitQuantity}
                  onSubmitEditing={commitQuantity}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={3}
                  selectTextOnFocus
                  style={styles.qtyInput}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase quantity"
                  disabled={quantity >= 999}
                  style={[styles.qtyBtn, quantity >= 999 && styles.qtyBtnDisabled]}
                  onPress={() => stepQuantity(1)}
                >
                  <Text style={styles.qtyBtnText}>+</Text>
                </Pressable>
              </View>
              )}
              <Button
                label={adminToken && !token ? "Book order" : adding ? "Adding…" : "Add to quotation"}
                onPress={addToQuotation}
                busy={adding}
              />
              {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            </>
          )}
        </View>

        {item.related?.length ? (
          <>
            <Text style={styles.sectionTitle}>You may also like</Text>
            <ProductGrid products={item.related} trade={trade} showRates={showRates} />
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 36 },
  panel: { backgroundColor: colors.navy, padding: 16, gap: 6 },
  kicker: { color: "rgba(255,255,255,0.7)", fontFamily: fonts.medium, fontSize: 12, textTransform: "uppercase" },
  name: { color: colors.white, fontFamily: fonts.semibold, fontSize: 24, lineHeight: 30 },
  rating: { color: colors.lime, fontFamily: fonts.medium, fontSize: 14 },
  meta: { color: "rgba(255,255,255,0.75)", fontFamily: fonts.regular, fontSize: 14 },
  stockBadge: {
    alignSelf: "flex-start",
    marginTop: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    color: colors.white,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  shareBtn: {
    alignSelf: "flex-start",
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  shareBtnPressed: {
    backgroundColor: "rgba(255,255,255,0.24)",
    transform: [{ scale: 0.96 }],
  },
  shareText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13 },
  galleryWrap: { position: "relative", backgroundColor: colors.white },
  heart: { position: "absolute", right: 12, bottom: 12 },
  body: { padding: 16, gap: 12 },
  sectionTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16, marginTop: 8 },
  spec: { backgroundColor: colors.white, borderRadius: radius, padding: 12, borderWidth: 1, borderColor: colors.border },
  specLabel: { color: colors.steel, fontFamily: fonts.medium, fontSize: 12, textTransform: "uppercase" },
  specValue: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 15, marginTop: 4 },
  description: { color: colors.steel, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  review: { backgroundColor: colors.white, borderRadius: radius, padding: 12, borderWidth: 1, borderColor: colors.border },
  reviewTitle: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14, marginBottom: 4 },
  quote: { backgroundColor: colors.white, borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.border, gap: 10 },
  quoteTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  quoteHint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  qtyBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyBtnText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  qtyBtnDisabled: { opacity: 0.4 },
  qtyInput: {
    width: 72,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    textAlign: "center",
    color: colors.navy,
    fontFamily: fonts.semibold,
    fontSize: 18,
    paddingVertical: 0,
  },
  notice: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
});
