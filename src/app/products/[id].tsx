import { Redirect, useLocalSearchParams } from "expo-router";

/** Universal-link alias: https://…/products/:id → in-app /product/:id */
export default function ProductsDeepLinkAlias() {
  const { id, variant } = useLocalSearchParams<{ id: string; variant?: string }>();
  if (!id) return <Redirect href="/(tabs)" />;
  if (variant) return <Redirect href={{ pathname: "/product/[id]", params: { id, variant } }} />;
  return <Redirect href={`/product/${id}`} />;
}
