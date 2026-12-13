/**
 * Renders the mobile product options the way the product screen does.
 * Run from pvrd-mobile:
 * node --import ../web/node_modules/tsx/dist/loader.mjs --import ./scripts/register-rn-hooks.mjs scripts/regression-parent-screens.tsx
 */
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductVariantPicker, useVariantSelection } from "../src/components/product-variants";
import type { ProductVariant } from "../src/lib/api";
import { formatProductDisplayName } from "../src/lib/product-name";

const variants: ProductVariant[] = [
  {
    id: "v1",
    name: "Cabinet Handle",
    finish: "XYZ",
    size: "96mm",
    sku: "CH-96",
    image: "https://example.com/a.jpg",
    mrp: "260",
    points: "0",
    specs: [],
  },
  {
    id: "v2",
    name: "Cabinet Handle",
    finish: "Antique",
    size: "160mm",
    sku: "CH-160",
    image: "https://example.com/b.jpg",
    mrp: "480",
    points: "0",
    specs: [],
  },
];

function Probe({ initialVariantId }: { initialVariantId?: string | null }) {
  const selection = useVariantSelection(variants, initialVariantId);
  const parentName = formatProductDisplayName("Cabinet Handle", { finish: "Chrome", size: "128mm" });
  const picked = selection.selected;
  const title = picked ? `${picked.size ?? ""} ${picked.finish ?? ""}`.trim() : parentName;
  return (
    <div>
      <h1>{title}</h1>
      <p data-selected={picked?.id ?? "parent"}>{picked?.sku ?? "CH-PARENT"}</p>
      <ProductVariantPicker
        selection={selection}
        baseName="Cabinet Handle"
        parentPricing={{ mrp: 999, price: 999, priceLabel: "MRP" }}
        parentSku="CH-PARENT"
        parentName={parentName}
        parentImage="https://example.com/parent.jpg"
        showRates
      />
    </div>
  );
}

const parentHtml = renderToStaticMarkup(<Probe />);
assert(parentHtml.includes("128mm Cabinet Handle Chrome"), "opening the product shows the parent title");
assert(parentHtml.includes('data-selected="parent"'), "no variant is selected by default");
assert(parentHtml.includes("CH-PARENT"), "parent SKU stays on the product");
assert(parentHtml.includes(">XYZ<") && parentHtml.includes(">Antique<"), "finish options stay available");
assert(parentHtml.includes(">96mm<") && parentHtml.includes(">160mm<"), "size options stay available");
assert(parentHtml.includes("This product"), "parent can be chosen again");
const parentPressed = parentHtml.match(/aria-pressed="true"/g) ?? [];
assert(parentPressed.length === 1, "only the parent option is pressed on open");

const variantHtml = renderToStaticMarkup(<Probe initialVariantId="v2" />);
assert(variantHtml.includes('data-selected="v2"'), "variant link selects that variant");
assert(variantHtml.includes("CH-160"), "variant SKU is shown");
assert(variantHtml.includes("This product"), "parent remains available from a variant link");

const missingHtml = renderToStaticMarkup(<Probe initialVariantId="missing" />);
assert(missingHtml.includes('data-selected="parent"'), "unknown variant id falls back to the parent");

console.log("Mobile product, catalogue option, and variant-link checks passed.");
