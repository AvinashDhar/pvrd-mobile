import { useMemo, useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import type { PriceAudience, PriceLabel, ProductVariant } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { variantDisplayName } from "@/lib/product-name";
import {
  availableAxisValues,
  hasAmbiguousAxes,
  numericAmount,
  resolveVariant,
  resolveVariantPricing,
  selectionFromVariant,
  variantAxes,
  variantIdentityKey,
  type VariantAxisKey,
  type VariantSelection,
} from "@/lib/variants";

export { numericAmount };

export function useVariantSelection(variants: ProductVariant[], initialVariantId?: string | null) {
  const linkedVariant = useMemo(
    () => (initialVariantId ? variants.find((item) => item.id === initialVariantId) ?? null : null),
    [initialVariantId, variants],
  );
  const axes = useMemo(() => variantAxes(variants), [variants]);
  const ambiguousAxes = useMemo(() => hasAmbiguousAxes(variants), [variants]);
  const signature = useMemo(
    () =>
      `${initialVariantId ?? ""}::${variants
        .map(
          (variant) =>
            `${variantIdentityKey(variant)}|${variant.mrp}|${variant.sellingPrice ?? ""}|${variant.images?.join(",") ?? variant.image ?? ""}`,
        )
        .join("~")}`,
    [initialVariantId, variants],
  );

  const [seen, setSeen] = useState(signature);
  const [showParent, setShowParent] = useState(!linkedVariant);
  const [selection, setSelection] = useState<VariantSelection>(() =>
    linkedVariant ? selectionFromVariant(linkedVariant) : {},
  );
  const [selectedKey, setSelectedKey] = useState<string>(() =>
    linkedVariant ? variantIdentityKey(linkedVariant) : "",
  );

  if (seen !== signature) {
    setSeen(signature);
    setShowParent(!linkedVariant);
    setSelection(linkedVariant ? selectionFromVariant(linkedVariant) : {});
    setSelectedKey(linkedVariant ? variantIdentityKey(linkedVariant) : "");
  }

  const selected = useMemo(() => {
    if (showParent || variants.length === 0) return null;
    if (!ambiguousAxes && axes.length > 0) {
      return resolveVariant(variants, selection);
    }
    return variants.find((item) => variantIdentityKey(item) === selectedKey) ?? linkedVariant;
  }, [ambiguousAxes, axes.length, linkedVariant, selectedKey, selection, showParent, variants]);

  function chooseParent() {
    setShowParent(true);
    setSelection({});
    setSelectedKey("");
  }

  function chooseAxis(key: VariantAxisKey, value: string) {
    setShowParent(false);
    const next = { ...selection, [key]: value };
    const matched = resolveVariant(variants, next, key);
    setSelection(matched ? selectionFromVariant(matched) : next);
    if (matched) setSelectedKey(variantIdentityKey(matched));
  }

  function chooseVariant(variant: ProductVariant) {
    setShowParent(false);
    setSelectedKey(variantIdentityKey(variant));
    setSelection(selectionFromVariant(variant));
  }

  return {
    variants,
    axes,
    ambiguousAxes,
    linkedVariant,
    showParent,
    selection,
    selected,
    chooseParent,
    chooseAxis,
    chooseVariant,
  };
}

export function ProductVariantPicker({
  selection,
  baseName = "",
  parentPricing,
  parentSku = "",
  parentName = "",
  parentImage = null,
  audience,
  trade = false,
  showRates = true,
}: {
  selection: ReturnType<typeof useVariantSelection>;
  baseName?: string;
  parentPricing: { mrp: number | null; price?: number | null; priceLabel?: PriceLabel | null };
  parentSku?: string;
  parentName?: string;
  parentImage?: string | null;
  audience?: PriceAudience | null;
  trade?: boolean;
  showRates?: boolean;
}) {
  const { variants, axes, ambiguousAxes, linkedVariant, showParent, selection: activeSelection, selected, chooseParent, chooseAxis, chooseVariant } = selection;
  if (variants.length === 0) return null;

  const linkedKey = linkedVariant ? variantIdentityKey(linkedVariant) : "";
  const parentPricingResolved = resolveVariantPricing(null, parentPricing, audience, trade);
  const parentRow = (
    <Pressable
      onPress={chooseParent}
      accessibilityRole="radio"
      accessibilityState={{ selected: showParent }}
      accessibilityLabel={showRates ? `${parentName || "This product"}, ${formatINR(parentPricingResolved.mrp)}` : parentName || "This product"}
      style={[styles.row, showParent ? styles.rowOn : styles.rowOff]}
    >
      <View style={[styles.radio, showParent && styles.radioOn]}>
        {showParent ? <View style={styles.radioDot} /> : null}
      </View>
      {parentImage ? <Image source={{ uri: parentImage }} style={styles.rowThumb} contentFit="cover" /> : null}
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel} numberOfLines={2}>
          {parentName || "This product"}
        </Text>
        <Text style={styles.rowDetail}>This product</Text>
      </View>
      {showRates ? (
        <View style={styles.priceCol}>
          <Text style={styles.price}>
            {formatINR(parentPricingResolved.mrp)}
            {parentSku.trim() ? <Text style={styles.skuSuffix}>/{parentSku.trim()}</Text> : null}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );

  if (!ambiguousAxes && axes.length > 0) {
    return (
      <View style={styles.wrap}>
        <View style={styles.headingRow}>
          <Text style={styles.heading}>Options</Text>
          <Text style={styles.count}>
            This product and {variants.length} {variants.length === 1 ? "variant" : "variants"}
          </Text>
        </View>

        {parentRow}

        <View style={styles.axesWrap}>
          {axes.map((axis) => {
            const reachable = new Set(availableAxisValues(variants, activeSelection, axis.key));
            const current = showParent ? "" : (activeSelection[axis.key] ?? "");
            return (
              <View key={axis.key} style={styles.axisBlock}>
                <Text style={styles.axisLabel}>{axis.label}</Text>
                <View style={styles.chips} accessibilityRole="radiogroup">
                  {axis.values.map((value) => {
                    const pressed = Boolean(current) && value === current;
                    const isReachable = reachable.has(value);
                    const candidate = resolveVariant(variants, { ...activeSelection, [axis.key]: value }, axis.key);
                    const isDefault = Boolean(linkedKey && candidate && variantIdentityKey(candidate) === linkedKey);
                    return (
                      <Pressable
                        key={value}
                        onPress={() => chooseAxis(axis.key, value)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: pressed }}
                        accessibilityLabel={`${axis.label} ${value}`}
                        style={[
                          styles.chip,
                          pressed ? styles.chipOn : isReachable ? styles.chipOff : styles.chipAlt,
                        ]}
                      >
                        <Text style={[styles.chipText, pressed && styles.chipTextOn]}>
                          {value}
                          {isDefault ? (
                            <Text style={[styles.defaultTag, pressed && styles.defaultTagOn]}>
                              {"  "}Default
                            </Text>
                          ) : null}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.headingRow}>
        <Text style={styles.heading}>Options</Text>
          <Text style={styles.count}>
            This product and {variants.length} {variants.length === 1 ? "variant" : "variants"}
          </Text>
        </View>

        <View style={styles.list}>
          {parentRow}
        {variants.map((variant) => {
          const key = variantIdentityKey(variant);
          const pressed = selected ? variantIdentityKey(selected) === key : false;
          const pricing = resolveVariantPricing(variant, parentPricing, audience, trade);
          const title = baseName ? variantDisplayName(baseName, variant) : variant.name;
          const fallbackSpecs =
            !variant.finish && !variant.size
              ? (variant.specs ?? [])
                  .filter((spec) => spec.value && !["finish", "size", "modelNumber"].includes(spec.key))
                  .slice(0, 2)
                  .map((spec) => spec.value)
              : [];
          const metaParts = [
            variant.sku,
            variant.finish,
            variant.size,
            variant.packing,
            ...fallbackSpecs,
          ].filter(Boolean);
          const rowSku =
            variant.sku?.trim() ||
            variant.productCode?.trim() ||
            parentSku.trim() ||
            variant.unit?.trim() ||
            "";

          return (
            <Pressable
              key={key}
              onPress={() => chooseVariant(variant)}
              accessibilityRole="radio"
              accessibilityState={{ selected: pressed }}
              accessibilityLabel={showRates ? `${title}, ${formatINR(pricing.mrp)}` : title}
              style={[styles.row, pressed ? styles.rowOn : styles.rowOff]}
            >
              <View style={[styles.radio, pressed && styles.radioOn]}>
                {pressed ? <View style={styles.radioDot} /> : null}
              </View>
              {variant.image ? (
                <Image source={{ uri: variant.image }} style={styles.rowThumb} contentFit="cover" />
              ) : null}
              <View style={styles.rowCopy}>
                <Text style={styles.rowLabel} numberOfLines={2}>
                  {title}
                </Text>
                {metaParts.length > 0 ? (
                  <Text style={styles.rowDetail} numberOfLines={1}>
                    {metaParts.join(" · ")}
                  </Text>
                ) : key === linkedKey ? (
                  <Text style={styles.rowDetail}>Default</Text>
                ) : null}
              </View>
              {showRates ? (
                <View style={styles.priceCol}>
                  <Text style={styles.price}>
                    {formatINR(pricing.mrp)}
                    {rowSku ? <Text style={styles.skuSuffix}>/{rowSku}</Text> : null}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  headingRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  heading: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  count: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  axesWrap: { gap: 12 },
  axisBlock: { gap: 8 },
  axisLabel: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 40, borderRadius: 999, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  chipOn: { backgroundColor: colors.navy },
  chipOff: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  chipAlt: { backgroundColor: colors.background, borderWidth: 1, borderStyle: "dashed", borderColor: colors.border },
  chipText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  chipTextOn: { color: colors.white },
  defaultTag: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  defaultTagOn: { color: "rgba(255,255,255,0.8)" },
  list: { gap: 8 },
  row: {
    minHeight: 64,
    borderRadius: radius,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rowOn: { backgroundColor: "#E8F1F8", borderWidth: 1.5, borderColor: colors.navy },
  rowOff: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: colors.navy, backgroundColor: colors.navy },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  rowThumb: { width: 42, height: 42, borderRadius: 8, backgroundColor: colors.white },
  rowCopy: { flex: 1, minWidth: 0 },
  rowLabel: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 15 },
  rowDetail: { marginTop: 2, color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  priceCol: { alignItems: "flex-end", flexShrink: 0 },
  priceTopRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  mrpStrike: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12, textDecorationLine: "line-through" },
  price: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  skuSuffix: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  priceCaption: { marginTop: 2, color: colors.steel, fontFamily: fonts.medium, fontSize: 11 },
});
