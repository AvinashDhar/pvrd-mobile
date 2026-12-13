import { Image } from "expo-image";
import { Link, type Href } from "expo-router";
import { memo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { FavouriteButton } from "@/components/favourite-button";
import { colors, fonts, radius } from "@/constants/theme";
import type { ProductCard } from "@/lib/api";
import { formatINR } from "@/lib/money";

export function ScreenLoader() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.navy} />
    </View>
  );
}

export function Message({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={styles.message}>
      <Text style={styles.messageText}>{text}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function SectionTitle({ title, kicker }: { title: string; kicker: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.kicker}>{kicker}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

export function PriceBlock({
  product,
  light = false,
  sku,
  showRates = true,
}: {
  product: Pick<ProductCard, "mrp" | "price" | "priceLabel" | "discountPercent">;
  light?: boolean;
  trade?: boolean;
  priceLabel?: string;
  sku?: string | null;
  showRates?: boolean;
}) {
  if (!showRates || typeof product.mrp !== "number") return null;
  const skuText = sku?.trim() || "";
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.price, light && styles.lightText]}>
        {formatINR(product.mrp)}
        {skuText ? <Text style={[styles.skuSuffix, light && styles.lightMuted]}>/{skuText}</Text> : null}
      </Text>
    </View>
  );
}

export const ProductCardView = memo(function ProductCardView({
  product,
  badge,
  showRates = true,
  onFavouriteToggled,
}: {
  product: ProductCard;
  badge?: string;
  trade?: boolean;
  showRates?: boolean;
  onFavouriteToggled?: (product: ProductCard, favourited: boolean) => void;
}) {
  const skuText = product.sku?.trim() || "";
  const tag = product.category.replace(/[^a-zA-Z0-9]+/g, "");
  const cardKey = `${product.id}:${product.variantId || product.sku || product.name}`;
  const stockBadge = product.outOfStock ? "Out of stock" : badge;
  const ratesVisible = showRates && product.showRates !== false && typeof product.mrp === "number";
  const href: Href = product.variantId
    ? { pathname: "/product/[id]", params: { id: product.id, variant: product.variantId } }
    : (`/product/${product.id}` as Href);

  return (
    <View style={styles.card}>
      <Link href={href} asChild>
        <Pressable style={styles.cardPress}>
          <View>
            <Image source={{ uri: product.image }} style={styles.cardImage} contentFit="cover" recyclingKey={cardKey} />
            {stockBadge ? (
              <View style={[styles.badge, product.outOfStock ? styles.stockBadge : null]}>
                <Text style={[styles.badgeText, product.outOfStock ? styles.stockBadgeText : null]}>{stockBadge}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {product.brand ? <Text style={styles.cardBrand}>{product.brand} </Text> : null}
              {product.name}
            </Text>
            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {product.category}
            </Text>
            {ratesVisible ? (
              <View style={styles.cardPriceRow}>
                <Text style={styles.cardPrice}>
                  {formatINR(product.mrp as number)}
                  {skuText ? <Text style={styles.cardSkuSuffix}>/{skuText}</Text> : null}
                </Text>
              </View>
            ) : null}
            <View style={styles.cardFooter}>
              {tag && skuText ? (
                <Text style={styles.tag} numberOfLines={1}>
                  #{tag}
                </Text>
              ) : (
                <View style={styles.tagSpacer} />
              )}
              <FavouriteButton
                productId={product.id}
                variantId={product.variantId ?? null}
                initial={Boolean(product.favourited)}
                compact
                onToggled={onFavouriteToggled ? (next) => onFavouriteToggled(product, next) : undefined}
              />
            </View>
          </View>
        </Pressable>
      </Link>
    </View>
  );
});

export function ProductGrid({
  products,
  badge,
  trade = false,
  showRates = true,
  onFavouriteToggled,
  animateRemoval = false,
}: {
  products: ProductCard[];
  badge?: string;
  trade?: boolean;
  showRates?: boolean;
  onFavouriteToggled?: (product: ProductCard, favourited: boolean) => void;
  animateRemoval?: boolean;
}) {
  return (
    <View style={styles.productGrid}>
      {products.map((product) => {
        const key = product.variantId ? `${product.id}:${product.variantId}` : product.id;
        return (
          <Animated.View
            key={key}
            layout={animateRemoval ? LinearTransition.springify().damping(18) : undefined}
            exiting={animateRemoval ? FadeOut.duration(180) : undefined}
            style={styles.productCell}
          >
            <ProductCardView
              product={product}
              badge={badge}
              trade={trade}
              showRates={showRates}
              onFavouriteToggled={onFavouriteToggled}
            />
          </Animated.View>
        );
      })}
    </View>
  );
}

export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.steel}
        {...props}
        style={[styles.input, error ? styles.inputError : null, props.style]}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function Button({
  label,
  onPress,
  busy,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  variant?: "primary" | "lime" | "outline";
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      style={[
        styles.button,
        variant === "lime" && styles.buttonLime,
        variant === "outline" && styles.buttonOutline,
        disabled && !busy ? styles.buttonDisabled : null,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === "outline" ? colors.navy : variant === "lime" ? colors.navy : colors.white} />
      ) : (
        <Text style={[styles.buttonText, variant !== "primary" && styles.buttonTextNavy]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  message: { padding: 24, alignItems: "flex-start", gap: 12 },
  messageText: { color: colors.steel, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  retry: { backgroundColor: colors.navy, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 14 },
  section: { marginTop: 28, marginBottom: 12 },
  kicker: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase" },
  sectionTitle: { marginTop: 4, color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  priceRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 8 },
  price: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 22 },
  skuSuffix: { color: colors.steel, fontFamily: fonts.regular, fontSize: 15 },
  priceLabel: { color: colors.steel, fontFamily: fonts.medium, fontSize: 11, letterSpacing: 0.6, textTransform: "uppercase" },
  mrpStrike: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13, textDecorationLine: "line-through" },
  lightText: { color: colors.white },
  lightMuted: { color: "rgba(255,255,255,0.7)" },
  card: {
    flex: 1,
    position: "relative",
    backgroundColor: colors.white,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E6E6E6",
  },
  cardPress: { flex: 1 },
  cardImage: { width: "100%", aspectRatio: 1, backgroundColor: "#F7F8FA" },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    borderRadius: 999,
    backgroundColor: colors.lime,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stockBadge: { backgroundColor: "#3D4F63" },
  badgeText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 0.4, textTransform: "uppercase" },
  stockBadgeText: { color: colors.white },
  cardBody: { flex: 1, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10 },
  cardTitle: { color: "#222222", fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  cardBrand: { color: colors.navy, fontFamily: fonts.bold },
  cardSubtitle: { marginTop: 2, color: "#8A9199", fontFamily: fonts.regular, fontSize: 11 },
  cardPriceRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 4, marginTop: 6 },
  discount: { color: "#078A4C", fontFamily: fonts.semibold, fontSize: 12 },
  strike: { color: "#9AA0A6", fontFamily: fonts.regular, fontSize: 12, textDecorationLine: "line-through" },
  cardPrice: { color: "#222222", fontFamily: fonts.bold, fontSize: 15 },
  cardSkuSuffix: { color: "#555555", fontFamily: fonts.medium, fontSize: 11 },
  priceKind: { color: "#8B93A0", fontFamily: fonts.medium, fontSize: 10, letterSpacing: 0.4, textTransform: "uppercase" },
  cardFooter: {
    marginTop: "auto",
    paddingTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  tag: { flex: 1, minWidth: 0, color: "#3D4F63", fontFamily: fonts.semibold, fontSize: 12 },
  tagSpacer: { flex: 1 },
  productGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  productCell: { width: "50%", paddingHorizontal: 6, marginBottom: 12 },
  field: { gap: 6 },
  fieldLabel: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    color: colors.navy,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontFamily: fonts.regular, fontSize: 13 },
  button: { height: 48, borderRadius: 12, backgroundColor: colors.navy, alignItems: "center", justifyContent: "center" },
  buttonDisabled: { opacity: 0.45 },
  buttonLime: { backgroundColor: colors.lime },
  buttonOutline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  buttonText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 16 },
  buttonTextNavy: { color: colors.navy },
});
