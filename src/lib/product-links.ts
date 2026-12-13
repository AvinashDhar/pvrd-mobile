import Constants from "expo-constants";
import { getExpoGoProjectConfig } from "expo";
import { apiBaseUrl } from "@/lib/api";

/** Public catalogue. Android builds share this so the link opens in a browser. */
export const PUBLIC_PRODUCT_SITE = "https://pvrd.in";

/**
 * Origin used in the share text.
 * A built app (not Expo Go) always shares an https product page. Preview and
 * production builds set EXPO_PUBLIC_API_URL to https://pvrd.in. A local APK
 * whose API URL is still a LAN address also shares https://pvrd.in, because
 * 10.0.2.2 and 192.168.x.x do not open on someone else's phone.
 * Expo Go keeps the dev server origin so the simulator can open the local site.
 */
export function browserProductOrigin(input: {
  siteUrl?: string | null;
  apiUrl?: string | null;
  expoGo: boolean;
  runtimeApiBase: string;
}) {
  const site = input.siteUrl?.trim();
  if (site) return site.replace(/\/$/, "");
  const api = input.apiUrl?.trim() || "";
  if (!input.expoGo) {
    if (/^https:\/\//i.test(api)) return api.replace(/\/$/, "");
    return PUBLIC_PRODUCT_SITE;
  }
  return input.runtimeApiBase.replace(/\/$/, "");
}

/** Product page a browser can open. */
export function productWebUrl(productId: string) {
  const origin = browserProductOrigin({
    siteUrl: process.env.EXPO_PUBLIC_SITE_URL,
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    expoGo: Boolean(getExpoGoProjectConfig()),
    runtimeApiBase: apiBaseUrl(),
  });
  return `${origin}/products/${encodeURIComponent(productId)}`;
}

/**
 * Opens this product in the running app.
 * Expo Go does not register the ompvrd scheme, so a dev session uses
 * exp://<packager>/--/product/<id>. A standalone build uses ompvrd://product/<id>.
 * Share does not include this. Android only sends the message text, and a
 * custom scheme opens the app instead of the product page in the browser.
 */
export function productAppDeepLink(productId: string) {
  const path = `product/${encodeURIComponent(productId)}`;
  const expoGo = getExpoGoProjectConfig();
  const host = expoGo?.debuggerHost || (expoGo ? Constants.expoConfig?.hostUri : undefined);
  if (host) {
    const authority = host.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, "").replace(/\/.*$/, "");
    return `exp://${authority}/--/${path}`;
  }
  return `ompvrd://${path}`;
}
