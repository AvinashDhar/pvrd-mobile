import { apiBaseUrl } from "@/lib/api";

/** HTTPS product URL that matches the web storefront (OG / share / install). */
export function productWebUrl(productId: string) {
  const base = (process.env.EXPO_PUBLIC_SITE_URL?.trim() || apiBaseUrl()).replace(/\/$/, "");
  return `${base}/products/${encodeURIComponent(productId)}`;
}

export function productAppDeepLink(productId: string) {
  return `ompvrd://product/${encodeURIComponent(productId)}`;
}
