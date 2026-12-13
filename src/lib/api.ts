import Constants from "expo-constants";
import { Platform } from "react-native";

export class ApiError extends Error {
  field?: string;
  status: number;

  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

let token: string | null = null;
let adminToken: string | null = null;

export function setApiToken(value: string | null) {
  token = value;
}

/** Admin OTP token. Sent separately so catalogue calls can still use the customer bearer. */
export function setAdminApiToken(value: string | null) {
  adminToken = value;
}

function localApiPort() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const match = configured?.match(/:(\d+)\s*$/);
  return match?.[1] || "3010";
}

export function apiBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/$/, "");
  if (configured && !/localhost|127\.0\.0\.1/.test(configured)) return configured;

  const port = localApiPort();
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (host && host !== "localhost" && host !== "127.0.0.1") return `http://${host}:${port}`;
  if (Platform.OS === "android") return `http://10.0.2.2:${port}`;
  return configured || `http://127.0.0.1:${port}`;
}

export async function api<T>(path: string, init?: RequestInit & { bearer?: string | null }): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  const isForm = typeof FormData !== "undefined" && init?.body instanceof FormData;
  if (init?.body && !isForm && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const bearer = init?.bearer === undefined ? token : init.bearer;
  if (bearer) headers.set("Authorization", `Bearer ${bearer}`);
  if (adminToken) headers.set("X-Admin-Authorization", `Bearer ${adminToken}`);

  const { bearer: _ignored, ...rest } = init ?? {};
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, { ...rest, headers });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ApiError("The catalogue could not be reached. Check that the website is running.", 0);
  }

  const body = (await response.json().catch(() => null)) as { error?: string; field?: string } | null;
  if (!response.ok) throw new ApiError(body?.error || "Something went wrong.", response.status, body?.field);
  return body as T;
}

export type PriceAudience = "guest" | "consumer" | "retailer" | "contractor";
export type PriceLabel = "MRP" | "Trade" | "Contractor" | "Consumer";

export type ProductCard = {
  id: string;
  name: string;
  brand: string;
  category: string;
  categorySlug: string;
  subcategory?: string;
  subcategorySlug?: string;
  mrp: number | null;
  image: string;
  sku: string;
  productCode?: string;
  variantId?: string | null;
  price?: number | null;
  priceLabel?: PriceLabel | null;
  discountPercent?: number;
  showRates?: boolean;
  favourited?: boolean;
  favouriteCount?: number;
  outOfStock?: boolean;
};

export type ProductList = {
  data: ProductCard[];
  showRates?: boolean;
  trade?: boolean;
  audience?: PriceAudience;
  total: number;
  nextCursor: string | null;
};

export type ProductVariant = {
  id?: string | null;
  name: string;
  modelNumber?: string | null;
  finish: string | null;
  size: string | null;
  sku?: string | null;
  productCode?: string | null;
  description?: string | null;
  image: string | null;
  images?: string[];
  mrp: string | null;
  sellingPrice?: number | null;
  priceLabel?: PriceLabel | null;
  discountPercent?: number;
  points: string;
  packing?: string | null;
  unit?: string | null;
  price?: string | null;
  specs?: { key: string; label: string; value: string }[];
};

export type ProductDetail = ProductCard & {
  description: string | null;
  images: string[];
  specs: { key?: string; label: string; value: string }[];
  displayRates?: { label: string; formula: string; value: string | null }[];
  variants: ProductVariant[];
  related?: ProductCard[];
  favourited?: boolean;
  favouritedVariantIds?: string[];
  /** Raw parent product name for composing variant titles. */
  baseName?: string;
  parentModelNumber?: string | null;
  parentFinish?: string | null;
  parentSize?: string | null;
};

export type BucketItem = {
  id: string;
  productId: string;
  variantId: string | null;
  name: string;
  sku: string | null;
  unit?: string | null;
  finish: string | null;
  size: string | null;
  quantity: number;
  unitPrice: string | null;
  priceLabel: "mrp" | "trade";
  mrp: string | null;
  tradePrice: string | null;
  image: string | null;
  available: boolean;
  outOfStock?: boolean;
};

export type Bucket = { items: BucketItem[]; count: number; pieces: number; showRates?: boolean };

export type QuotationSummary = {
  id: string;
  reference: string;
  status: "open" | "closed";
  outcome: "pending" | "accepted" | "declined";
  createdAt: string | null;
  updatedAt: string | null;
  items: number;
  pieces: number;
  summary: string;
  previews?: { name: string; image: string | null }[];
};

export type QuotationDetail = {
  id: string;
  reference: string;
  status: "open" | "closed";
  outcome: "pending" | "accepted" | "declined";
  note: string | null;
  showRates?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  closedAt: string | null;
  items: {
    id: string;
    name: string;
    sku: string | null;
    finish: string | null;
    size: string | null;
    unit: string | null;
    packing: string | null;
    quantity: number;
    unitPrice: string | null;
    priceLabel: string;
    availability: "unspecified" | "available" | "limited" | "unavailable";
    leadTime: string | null;
    itemNote: string | null;
  }[];
  messages: {
    id: string;
    role: "user" | "admin";
    author: string;
    kind: string;
    body: string;
    createdAt: string | null;
  }[];
};

export type Subcategory = {
  id: string;
  slug: string;
  name: string;
  products: number;
  image?: string;
  parentId?: string | null;
  children?: Subcategory[];
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  products: number;
  image: string;
  subcategories?: Subcategory[];
  allSubcategories?: Subcategory[];
};

export type Brand = {
  id: string;
  name: string;
  slug?: string;
  products: number;
  categories: string[];
  image: string;
};

export type Banner = {
  id: string;
  title: string;
  description: string | null;
  image: string | null;
  type: string;
  redirectUrl: string | null;
};

export type Offer = {
  id: string;
  name: string;
  scope: string;
  type: string;
  startAt: string | null;
  endAt: string | null;
};

export type FeedPostCta = {
  label: string;
  kind: "product" | "offer" | "catalogue" | "url";
  href: string | null;
  productId: string | null;
};

export type FeedPost = {
  id: string;
  title: string | null;
  body: string;
  pinned: boolean;
  publishedAt: string;
  images: string[];
  cta: FeedPostCta | null;
};

export type FeedPosts = {
  companyName: string;
  logoUrl: string | null;
  data: FeedPost[];
};

export type Notification = {
  id: string;
  title: string;
  message: string;
  image?: string | null;
  type?: string;
  productId?: string | null;
  redirectUrl?: string | null;
  read?: boolean;
  createdAt?: string | null;
};

export type LoyaltyTransaction = {
  id: string;
  type: string;
  points: number;
  note: string | null;
  createdAt: string;
  expiresAt?: string | null;
};

export type LoyaltySummary = {
  available: number;
  redeemed: number;
  expired?: number;
  redeemable: number;
  protected: number;
  transactions: LoyaltyTransaction[];
};

export type Catalogue = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  products: number;
  pdfUrl: string | null;
  viewUrl: string | null;
};

export type Company = {
  companyName: string;
  tagline: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  logoUrl: string | null;
  showRates?: boolean;
};

export type Account = {
  id: string;
  name: string;
  email: string | null;
  mobile: string;
  whatsapp?: string | null;
  userType: "retailer" | "contractor" | "consumer";
  role: string;
  state?: string | null;
  city: string | null;
  pinCode?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  status: string;
  photoUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export type SessionPayload = {
  token: string;
  expiresAt: string;
  account: Account;
};
