/**
 * Unit checks for product display naming (mirrors web helper).
 * Run: node scripts/test-product-name.mjs
 */

function cleanDisplayPart(value) {
  const text = value?.trim();
  return text ? text : null;
}

function hasDisplayToken(haystack, token) {
  const needle = token.trim();
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, "i").test(haystack);
}

function formatProductDisplayName(parentName, finish, size) {
  const base = parentName.trim();
  const finishText = cleanDisplayPart(finish);
  const sizeText = cleanDisplayPart(size);
  if (!base) {
    return [sizeText, finishText].filter(Boolean).join(" ");
  }
  const parts = [base];
  if (sizeText && !hasDisplayToken(parts.join(" "), sizeText)) parts.unshift(sizeText);
  if (finishText && !hasDisplayToken(parts.join(" "), finishText)) parts.push(finishText);
  return parts.join(" ");
}

function assert(name, ok) {
  if (!ok) {
    console.error(`FAIL ${name}`);
    process.exitCode = 1;
    return;
  }
  console.log(`ok ${name}`);
}

assert("parent_only", formatProductDisplayName("Cabinet Handle") === "Cabinet Handle");
assert(
  "parent_finish_size",
  formatProductDisplayName("Cabinet Handle", "XYZ", "96mm") === "96mm Cabinet Handle XYZ",
);
assert(
  "variant_antique",
  formatProductDisplayName("Cabinet Handle", "Antique", "160mm") === "160mm Cabinet Handle Antique",
);
assert(
  "variant_rose_gold",
  formatProductDisplayName("Cabinet Handle", "Rose Gold", "224mm") === "224mm Cabinet Handle Rose Gold",
);
assert(
  "avoid_duplicate",
  formatProductDisplayName("Cabinet Handle 1298 C.P 96mm", "C.P", "96mm") === "Cabinet Handle 1298 C.P 96mm",
);
assert(
  "live_api_shape",
  formatProductDisplayName("Cabinet Handle 1298", "C.P", "160mm") === "160mm Cabinet Handle 1298 C.P",
);

if (process.exitCode) {
  console.error("\nMobile display name tests failed.");
  process.exit(1);
}
console.log("\nAll mobile display name tests passed.");
