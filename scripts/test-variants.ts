/**
 * Unit tests for mobile variant selection, pricing, specs merging, and naming.
 * Run: npx tsx scripts/test-variants.ts
 */
import { formatProductDisplayName, variantDisplayName } from "../src/lib/product-name";
import {
  hasAmbiguousAxes,
  mergeVariantSpecs,
  resolveVariant,
  resolveVariantPricing,
  selectionFromVariant,
  variantAxes,
} from "../src/lib/variants";
import type { ProductVariant } from "../src/lib/api";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

const variants: ProductVariant[] = [
  {
    id: "v1",
    name: "Cabinet Handle",
    modelNumber: "CH-1",
    finish: "XYZ",
    size: "96mm",
    sku: "CH-96",
    productCode: "PC-96",
    image: "https://example.com/xyz-96.jpg",
    mrp: "260",
    sellingPrice: 240,
    priceLabel: "Consumer",
    discountPercent: 8,
    points: "10",
    specs: [
      { key: "finish", label: "Finish", value: "XYZ" },
      { key: "size", label: "Size", value: "96mm" },
    ],
  },
  {
    id: "v2",
    name: "Cabinet Handle",
    modelNumber: "CH-1",
    finish: "Antique",
    size: "160mm",
    sku: "CH-160",
    productCode: "PC-160",
    image: "https://example.com/ant-160.jpg",
    mrp: "480",
    sellingPrice: 350,
    priceLabel: "Contractor",
    discountPercent: 27,
    points: "20",
    specs: [
      { key: "finish", label: "Finish", value: "Antique" },
      { key: "size", label: "Size", value: "160mm" },
    ],
  },
  {
    id: "v3",
    name: "Cabinet Handle",
    modelNumber: "CH-1",
    finish: "Rose Gold",
    size: "224mm",
    sku: "CH-224",
    image: "https://example.com/rg-224.jpg",
    mrp: "560",
    sellingPrice: 400,
    priceLabel: "Trade",
    discountPercent: 29,
    points: "25",
    price: "400",
  },
  {
    id: "v4",
    name: "Cabinet Handle",
    modelNumber: "CH-1",
    finish: "Black",
    size: "288mm",
    sku: "CH-288",
    image: "https://example.com/blk-288.jpg",
    mrp: "640",
    sellingPrice: 580,
    priceLabel: "Consumer",
    discountPercent: 9,
    points: "30",
  },
];

// Axes & diagonal selection
const axes = variantAxes(variants);
assert(axes.length === 2, "two axes (finish, size)");
assert(axes[0].values.join("|") === "XYZ|Antique|Rose Gold|Black", "all finishes present");
assert(axes[1].values.join("|") === "96mm|160mm|224mm|288mm", "all sizes present");
assert(hasAmbiguousAxes(variants) === false, "distinct tuples are non-ambiguous");

const initialSel = selectionFromVariant(variants[0]);
assert(resolveVariant(variants, initialSel)?.id === "v1", "default is v1");
assert(resolveVariant(variants, { ...initialSel, finish: "Antique" }, "finish")?.id === "v2", "select Antique -> v2");
assert(resolveVariant(variants, { ...initialSel, size: "224mm" }, "size")?.id === "v3", "select 224mm -> v3");
assert(resolveVariant(variants, { ...initialSel, finish: "Black" }, "finish")?.id === "v4", "select Black -> v4");

// Naming: [Selected Size] [Parent Product Name] [Selected Finish]
assert(formatProductDisplayName("Cabinet Handle", "XYZ", "96mm") === "96mm Cabinet Handle XYZ", "parent name");
assert(variantDisplayName("Cabinet Handle", variants[1]) === "160mm Cabinet Handle Antique", "variant v2 name");
assert(
  variantDisplayName("Cabinet Handle", { name: "Variant 3", finish: "Rose Gold", size: "224mm" }) ===
    "224mm Cabinet Handle Rose Gold",
  "placeholder variant name falls back to parent",
);

// Catalogue pricing always resolves to MRP only (no discounted consumer/contractor/trade price)
const parent = { mrp: 999, price: 888 };
const p1 = resolveVariantPricing(variants[0], parent, "consumer", false);
assert(p1.mrp === 260 && p1.selling === 260 && p1.priceLabel === "MRP" && p1.discountPercent === 0, "v1 consumer shows MRP only");

const p2 = resolveVariantPricing(variants[1], parent, "contractor", true);
assert(p2.mrp === 480 && p2.selling === 480 && p2.priceLabel === "MRP" && p2.discountPercent === 0, "v2 contractor shows MRP only");

const p3 = resolveVariantPricing(variants[2], parent, "retailer", true);
assert(p3.mrp === 560 && p3.selling === 560 && p3.priceLabel === "MRP" && p3.discountPercent === 0, "v3 retailer shows MRP only");

// Legacy variant without its own MRP falls back to parent MRP for all accounts
const legacyEmpty: ProductVariant = {
  id: "v-legacy",
  name: "Option 1",
  finish: null,
  size: null,
  image: null,
  mrp: "",
  points: "",
  price: null,
};
const pLegacyTrade = resolveVariantPricing(legacyEmpty, { mrp: 62, price: 31 }, "retailer", true);
assert(pLegacyTrade.mrp === 62 && pLegacyTrade.selling === 62, "legacy empty variant falls back to parent mrp for retailer");
const pLegacyConsumer = resolveVariantPricing(legacyEmpty, { mrp: 62, price: 31 }, "consumer", false);
assert(pLegacyConsumer.mrp === 62 && pLegacyConsumer.selling === 62, "legacy empty variant falls back to parent mrp for consumer");

// Merged specs update SKU & finish/size
const specs = mergeVariantSpecs(
  [
    { key: "material", label: "Material", value: "Brass" },
    { key: "finish", label: "Finish", value: "XYZ" },
  ],
  variants[1],
);
assert(specs.find((s) => s.key === "material")?.value === "Brass", "keeps parent spec");
assert(specs.find((s) => s.key === "finish")?.value === "Antique", "updates finish");
assert(specs.find((s) => s.key === "size")?.value === "160mm", "updates size");
assert(specs.find((s) => s.key === "sku")?.value === "CH-160", "updates sku");

console.log("All mobile variant tests passed.");
