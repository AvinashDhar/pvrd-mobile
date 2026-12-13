import type { PriceAudience, PriceLabel, ProductVariant } from "@/lib/api";

export type VariantAxisKey = "modelNumber" | "finish" | "size";

export type VariantAxis = {
  key: VariantAxisKey;
  label: string;
  values: string[];
};

export type VariantSelection = Partial<Record<VariantAxisKey, string | null>>;

const AXIS_LABELS: Record<VariantAxisKey, string> = {
  modelNumber: "Model Number",
  finish: "Finish",
  size: "Size",
};

function clean(value: string | null | undefined) {
  const text = value?.trim();
  return text ? text : null;
}

function unique(values: (string | null)[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

export function numericAmount(value: string | number | null | undefined) {
  if (value == null || value === "") return null;
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
}

export function variantAxisValue(variant: ProductVariant, key: VariantAxisKey) {
  return clean(variant[key]);
}

export function variantAxes(variants: ProductVariant[]): VariantAxis[] {
  const keys: VariantAxisKey[] = ["modelNumber", "finish", "size"];
  return keys.flatMap((key) => {
    const values = unique(variants.map((variant) => variantAxisValue(variant, key)));
    if (values.length <= 1) return [];
    return [{ key, label: AXIS_LABELS[key], values }];
  });
}

export function selectionFromVariant(variant: ProductVariant | null | undefined): VariantSelection {
  if (!variant) return {};
  return {
    modelNumber: variantAxisValue(variant, "modelNumber"),
    finish: variantAxisValue(variant, "finish"),
    size: variantAxisValue(variant, "size"),
  };
}

export function availableAxisValues(
  variants: ProductVariant[],
  selection: VariantSelection,
  axis: VariantAxisKey,
) {
  return unique(
    variants
      .filter((variant) =>
        (Object.keys(selection) as VariantAxisKey[]).every((key) => {
          if (key === axis) return true;
          const wanted = clean(selection[key] ?? null);
          if (!wanted) return true;
          return variantAxisValue(variant, key) === wanted;
        }),
      )
      .map((variant) => variantAxisValue(variant, axis)),
  );
}

export function resolveVariant(
  variants: ProductVariant[],
  selection: VariantSelection,
  preferredAxis?: VariantAxisKey,
): ProductVariant | null {
  if (variants.length === 0) return null;
  const keys = (Object.keys(selection) as VariantAxisKey[]).filter((key) => clean(selection[key] ?? null));
  if (keys.length === 0) return variants[0] ?? null;

  const scored = variants.map((variant, index) => {
    let score = 0;
    let miss = false;
    for (const key of keys) {
      const wanted = clean(selection[key] ?? null);
      const actual = variantAxisValue(variant, key);
      if (!wanted) continue;
      if (actual === wanted) score += 1;
      else miss = true;
    }
    return { variant, index, score, miss };
  });

  const exact = scored.filter((row) => !row.miss && row.score === keys.length);
  if (exact.length) return exact.sort((a, b) => a.index - b.index)[0].variant;

  const preferredValue = preferredAxis ? clean(selection[preferredAxis] ?? null) : null;
  if (preferredAxis && preferredValue) {
    const matchingPreferred = scored
      .filter((row) => variantAxisValue(row.variant, preferredAxis) === preferredValue)
      .sort((a, b) => b.score - a.score || a.index - b.index);
    if (matchingPreferred.length) return matchingPreferred[0].variant;
  }

  const partial = scored.filter((row) => row.score > 0).sort((a, b) => b.score - a.score || a.index - b.index);
  return partial[0]?.variant ?? variants[0] ?? null;
}

export function variantIdentityKey(variant: ProductVariant) {
  return [
    variant.id ?? "",
    variant.modelNumber ?? "",
    variant.finish ?? "",
    variant.size ?? "",
    variant.name,
  ].join("|");
}

export function hasAmbiguousAxes(variants: ProductVariant[]) {
  if (variants.length <= 1) return false;
  if (variantAxes(variants).length === 0) return true;
  const seen = new Set<string>();
  for (const variant of variants) {
    const tuple = [
      clean(variant.modelNumber) ?? "",
      clean(variant.finish) ?? "",
      clean(variant.size) ?? "",
    ].join("|");
    if (seen.has(tuple)) return true;
    seen.add(tuple);
  }
  return false;
}

export function labelForAudience(): PriceLabel {
  return "MRP";
}

export function resolveVariantPricing(
  variant: ProductVariant | null,
  parent: {
    mrp: number | null;
    price?: number | null;
    priceLabel?: PriceLabel | null;
  },
  _audience?: PriceAudience | null,
  _tradeFallback = false,
): { mrp: number; selling: number; priceLabel: PriceLabel; discountPercent: number } {
  const parentMrp = parent.mrp ?? 0;
  if (!variant) {
    return { mrp: parentMrp, selling: parentMrp, priceLabel: "MRP", discountPercent: 0 };
  }

  const rawVariantMrp = numericAmount(variant.mrp);
  const mrp = rawVariantMrp != null && rawVariantMrp > 0 ? rawVariantMrp : parentMrp;
  return { mrp, selling: mrp, priceLabel: "MRP", discountPercent: 0 };
}

export function mergeVariantSpecs(
  parentSpecs: { key?: string; label: string; value: string }[],
  selected: ProductVariant | null,
) {
  if (!selected) return parentSpecs;
  const map = new Map<string, { key: string; label: string; value: string }>();
  for (const spec of parentSpecs) {
    const key = spec.key ?? spec.label;
    map.set(key, { key, label: spec.label, value: String(spec.value) });
  }
  map.delete("finish");
  map.delete("Finish");
  map.delete("size");
  map.delete("Size");
  map.delete("modelNumber");
  map.delete("model");
  map.delete("Model Number");
  map.delete("sku");
  map.delete("productCode");
  for (const spec of selected.specs ?? []) {
    map.set(spec.key, { key: spec.key, label: spec.label, value: spec.value });
  }
  const sku = clean(selected.sku) ?? clean(selected.productCode);
  if (sku) {
    map.set("sku", { key: "sku", label: "SKU / Product Code", value: sku });
  }
  const productCode = clean(selected.productCode);
  if (productCode && productCode !== sku) {
    map.set("productCode", { key: "productCode", label: "Product Code", value: productCode });
  }
  return [...map.values()];
}
