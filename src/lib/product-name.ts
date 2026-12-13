/** Display-only product naming: [Selected Size] [Parent Product Name] [Selected Finish]. Never mutates stored data. */

export type DisplayNameParts = {
  modelNumber?: string | null;
  finish?: string | null;
  size?: string | null;
};

export function cleanDisplayPart(value: string | null | undefined) {
  const text = value?.trim();
  return text ? text : null;
}

/** True when `token` already appears as a whitespace-bounded segment in `haystack`. */
export function hasDisplayToken(haystack: string, token: string) {
  const needle = token.trim();
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`, "i").test(haystack);
}

function appendUnique(parts: string[], token: string | null) {
  if (!token) return;
  const haystack = parts.join(" ");
  if (hasDisplayToken(haystack, token)) return;
  parts.push(token);
}

function prependUnique(parts: string[], token: string | null) {
  if (!token) return;
  const haystack = parts.join(" ");
  if (hasDisplayToken(haystack, token)) return;
  parts.unshift(token);
}

/**
 * Compose a storefront product title.
 * Agreed format: `[Selected Size] [Parent Product Name] [Selected Finish]`
 * Brackets are placeholders — unavailable parts are omitted cleanly.
 */
export function formatProductDisplayName(
  parentName: string,
  finishOrParts?: string | null | DisplayNameParts,
  size?: string | null,
) {
  const attrs: DisplayNameParts =
    finishOrParts && typeof finishOrParts === "object"
      ? finishOrParts
      : { finish: finishOrParts as string | null | undefined, size };

  const base = parentName.trim();
  const finishText = cleanDisplayPart(attrs.finish);
  const sizeText = cleanDisplayPart(attrs.size);

  if (!base) {
    return [sizeText, finishText].filter(Boolean).join(" ");
  }

  const parts = [base];
  prependUnique(parts, sizeText);
  appendUnique(parts, finishText);

  return parts.join(" ");
}

/**
 * Display title for a specific variant. Uses the variant's own `name` when customized,
 * falling back to `parentName` when the stored variant name is empty or an auto-joined
 * `model / finish / size` / `Variant N` placeholder.
 */
export function variantDisplayName(
  parentName: string,
  variant: {
    name?: string | null;
    modelNumber?: string | null;
    finish?: string | null;
    size?: string | null;
  },
) {
  const rawName = cleanDisplayPart(variant.name);
  const model = cleanDisplayPart(variant.modelNumber);
  const finish = cleanDisplayPart(variant.finish);
  const size = cleanDisplayPart(variant.size);
  const knownParts = new Set([model, finish, size].filter((part): part is string => Boolean(part)));
  const slashParts = rawName?.includes("/") ? rawName.split(/\s*\/\s*/).filter(Boolean) : [];
  const spaceParts = rawName ? rawName.split(/\s+/).filter(Boolean) : [];
  const isSlashPlaceholder = slashParts.length >= 2 && slashParts.every((part) => knownParts.has(part));
  const isSpacePlaceholder = spaceParts.length >= 1 && knownParts.size > 0 && spaceParts.every((part) => knownParts.has(part));
  const isPlaceholder =
    !rawName ||
    isSlashPlaceholder ||
    isSpacePlaceholder ||
    /^Variant\s+\d+$/i.test(rawName);
  const base = isPlaceholder ? parentName : rawName;
  return formatProductDisplayName(base, { modelNumber: model, finish, size });
}
