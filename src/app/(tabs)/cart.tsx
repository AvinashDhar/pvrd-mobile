import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FormScroll } from "@/components/form-scroll";
import { Button, Message, ScreenLoader } from "@/components/ui";
import { colors, fonts, radius } from "@/constants/theme";
import { ApiError, api, type Bucket, type BucketItem } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { formatProductDisplayName } from "@/lib/product-name";
import { useSession } from "@/lib/session";

function unitAmount(item: BucketItem) {
  return Number(item.unitPrice || item.tradePrice || item.mrp || 0);
}

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { token, adminToken, ready } = useSession();
  const client = useQueryClient();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const bucket = useQuery({
    queryKey: ["bucket", token],
    enabled: ready && Boolean(token),
    staleTime: 0,
    queryFn: () => api<{ data: Bucket; showRates?: boolean }>("/api/v1/quotations/bucket"),
  });

  const refresh = () => client.invalidateQueries({ queryKey: ["bucket"] });

  const changeQty = useMutation({
    mutationFn: (item: { itemId: string; quantity: number }) =>
      api("/api/v1/quotations/bucket", { method: "PATCH", body: JSON.stringify(item) }),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (itemId: string) =>
      api(`/api/v1/quotations/bucket?itemId=${encodeURIComponent(itemId)}`, { method: "DELETE" }),
    onSuccess: refresh,
  });

  const request = useMutation({
    mutationFn: () =>
      api<{ data: { id: string } }>("/api/v1/quotations", { method: "POST", body: JSON.stringify({ note }) }),
    onSuccess: async (result) => {
      setNote("");
      setError("");
      await client.invalidateQueries({ queryKey: ["bucket"] });
      await client.invalidateQueries({ queryKey: ["quotations"] });
      router.push(`/quotes/${result.data.id}`);
    },
    onError: (caught) =>
      setError(caught instanceof ApiError ? caught.message : "The quotation could not be requested."),
  });

  const items = bucket.data?.data.items ?? [];
  const showRates = bucket.data?.showRates ?? bucket.data?.data.showRates ?? false;
  const totalPieces = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );
  const estimatedTotal = useMemo(
    () => items.reduce((sum, item) => sum + unitAmount(item) * item.quantity, 0),
    [items],
  );
  const hasBlockedItem = useMemo(
    () => items.some((item) => !item.available || item.outOfStock),
    [items],
  );

  if (!ready) return <ScreenLoader />;

  if (!token && adminToken) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
        <View style={[styles.header, styles.signedOutHeader]}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Cart</Text>
            <Text style={styles.sub}>Sales orders are booked from admin tools.</Text>
          </View>
        </View>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>This cart is for customer quotations</Text>
            <Text style={styles.emptyBody}>
              Your admin session can see catalogue prices and book a sales order. A quotation cart belongs to a customer account.
            </Text>
            <View style={styles.emptyActions}>
              <Button label="Book order" onPress={() => router.push("/admin/orders/new")} />
              <Button label="Admin tools" variant="outline" onPress={() => router.push("/admin")} />
            </View>
          </View>
        </View>
      </View>
    );
  }

  if (!token) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
        <View style={[styles.header, styles.signedOutHeader]}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Cart</Text>
            <Text style={styles.sub}>Items ready for quotation.</Text>
          </View>
        </View>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBadge}>
              <SymbolView
                name={{ ios: "cart", android: "shopping_cart", web: "shopping_cart" }}
                tintColor={colors.navy}
                size={28}
              />
            </View>
            <Text style={styles.emptyTitle}>Sign in to view your cart</Text>
            <Text style={styles.emptyBody}>
              Save products, choose sizes and quantities, and send quotation requests directly to OM PVRD.
            </Text>
            <View style={styles.emptyActions}>
              <Button label="Sign in" onPress={() => router.push({ pathname: "/login", params: { notice: "quotation" } })} />
              <Button label="Create account" variant="outline" onPress={() => router.push("/signup")} />
            </View>
          </View>
        </View>
      </View>
    );
  }

  if (bucket.isLoading) return <ScreenLoader />;
  if (bucket.isError) return <Message text={bucket.error.message} onRetry={() => bucket.refetch()} />;

  return (
    <FormScroll
      style={styles.screen}
      contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12 }]}
      refreshControl={
        <RefreshControl
          refreshing={bucket.isRefetching}
          onRefresh={() => void bucket.refetch()}
          tintColor={colors.navy}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Cart</Text>
          <Text style={styles.sub}>
            {items.length > 0
              ? `${items.length} ${items.length === 1 ? "item" : "items"} · ${totalPieces} ${totalPieces === 1 ? "piece" : "pieces"}`
              : "Items ready for quotation."}
          </Text>
        </View>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBadge}>
            <SymbolView
              name={{ ios: "cart", android: "shopping_cart", web: "shopping_cart" }}
              tintColor={colors.navy}
              size={28}
            />
          </View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyBody}>
            Browse categories or products, pick a finish and size, and add quantities to request a quotation.
          </Text>
          <View style={styles.emptyActions}>
            <Button label="Browse products" onPress={() => router.navigate("/(tabs)/products")} />
            <Button label="View my quotations" variant="outline" onPress={() => router.push("/quotes")} />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.list}>
            {items.map((item) => (
              <CartLine
                key={item.id}
                item={item}
                showRates={showRates}
                busy={changeQty.isPending || remove.isPending || request.isPending}
                onQuantity={(quantity) => changeQty.mutate({ itemId: item.id, quantity })}
                onRemove={() => remove.mutate(item.id)}
              />
            ))}
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Quotation summary</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Items</Text>
              <Text style={styles.summaryValue}>
                {items.length} ({totalPieces} {totalPieces === 1 ? "pc" : "pcs"})
              </Text>
            </View>
            {showRates ? (
              <View style={[styles.summaryRow, styles.summaryRowTotal]}>
                <Text style={styles.summaryTotalLabel}>Estimated value</Text>
                <Text style={styles.summaryTotalValue}>{formatINR(estimatedTotal)}</Text>
              </View>
            ) : null}

            <View style={styles.noteWrap}>
              <Text style={styles.noteLabel}>Note for OM PVRD (optional)</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Site name, delivery city, or special packing notes"
                placeholderTextColor={colors.steel}
                multiline
                maxLength={500}
                style={styles.noteInput}
              />
            </View>

            {hasBlockedItem ? (
              <Text style={styles.error}>Remove unavailable or out-of-stock items before requesting a quotation.</Text>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            <View style={styles.summaryActions}>
              <Button
                label="Request quotation"
                onPress={() => {
                  if (hasBlockedItem) {
                    setError("Remove unavailable or out-of-stock items first.");
                    return;
                  }
                  setError("");
                  request.mutate();
                }}
                busy={request.isPending}
              />
              <Button label="Browse more products" variant="outline" onPress={() => router.navigate("/(tabs)/products")} />
            </View>
          </View>
        </>
      )}
    </FormScroll>
  );
}

function CartLine({
  item,
  showRates,
  busy,
  onQuantity,
  onRemove,
}: {
  item: BucketItem;
  showRates: boolean;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const displayName = formatProductDisplayName(item.name, item.finish, item.size);
  const unit = unitAmount(item);
  const mrp = Number(item.mrp || 0);
  const showDiscount = mrp > unit;
  const lineTotal = unit * item.quantity;
  const skuText = item.sku?.trim() || item.unit?.trim() || "";
  const [draft, setDraft] = useState(String(item.quantity));

  useEffect(() => {
    setDraft(String(item.quantity));
  }, [item.quantity]);

  function commit(text: string) {
    const quantity = Number(text);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      setDraft(String(item.quantity));
      return;
    }
    setDraft(String(quantity));
    if (quantity !== item.quantity) onQuantity(quantity);
  }

  function step(next: number) {
    const quantity = Math.min(999, Math.max(1, next));
    setDraft(String(quantity));
    if (quantity !== item.quantity) onQuantity(quantity);
  }

  function openProduct() {
    if (item.variantId) {
      router.push({ pathname: "/product/[id]", params: { id: item.productId, variant: item.variantId } });
      return;
    }
    router.push(`/product/${item.productId}`);
  }

  return (
    <View style={styles.lineCard}>
      <View style={styles.lineTop}>
        <Pressable onPress={openProduct} style={styles.lineInfoPress}>
          {item.image ? (
            <Image source={{ uri: item.image }} style={styles.thumb} contentFit="cover" />
          ) : (
            <View style={[styles.thumb, styles.thumbFallback]}>
              <Text style={styles.thumbInitial}>{item.name.slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.lineText}>
            <Text style={styles.lineName} numberOfLines={2}>
              {displayName}
            </Text>
            {showRates ? (
              <View style={styles.unitRow}>
                {showDiscount ? (
                  <>
                    <Text style={styles.unitPrice}>
                      {formatINR(unit)}
                      {skuText ? <Text style={styles.unitSku}>/{skuText}</Text> : null}
                    </Text>
                    <Text style={styles.unitLabel}>Quoted rate</Text>
                    <Text style={styles.unitMrp}>
                      {formatINR(mrp)}
                      {skuText ? `/${skuText}` : ""}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.unitPrice}>
                      {formatINR(mrp || unit)}
                      {skuText ? <Text style={styles.unitSku}>/{skuText}</Text> : null}
                    </Text>
                    <Text style={styles.unitLabel}>MRP</Text>
                  </>
                )}
              </View>
            ) : null}
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${displayName}`}
          disabled={busy}
          hitSlop={8}
          onPress={onRemove}
          style={({ pressed }) => [styles.deleteBtn, pressed && styles.deleteBtnPressed]}
        >
          <SymbolView
            name={{ ios: "trash.fill", android: "delete", web: "delete" }}
            tintColor={colors.danger}
            size={18}
          />
        </Pressable>
      </View>

      {!item.available ? (
        <View style={styles.alertBanner}>
          <Text style={styles.alertText}>This product is no longer listed. Remove it before requesting.</Text>
        </View>
      ) : item.outOfStock ? (
        <View style={styles.alertBanner}>
          <Text style={styles.alertText}>Currently out of stock. Remove it before requesting.</Text>
        </View>
      ) : null}

      <View style={styles.lineBottom}>
        <View style={styles.stepper}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Decrease quantity"
            disabled={busy || item.quantity <= 1}
            onPress={() => step(item.quantity - 1)}
            style={({ pressed }) => [styles.stepBtn, (busy || item.quantity <= 1) && styles.stepBtnDisabled, pressed && styles.stepBtnPressed]}
          >
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <TextInput
            accessibilityLabel={`Quantity for ${displayName}`}
            value={draft}
            onChangeText={(value) => setDraft(value.replace(/\D/g, "").slice(0, 3))}
            onBlur={() => commit(draft)}
            onSubmitEditing={() => commit(draft)}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={3}
            selectTextOnFocus
            style={styles.qtyInput}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Increase quantity"
            disabled={busy || item.quantity >= 999}
            onPress={() => step(item.quantity + 1)}
            style={({ pressed }) => [styles.stepBtn, (busy || item.quantity >= 999) && styles.stepBtnDisabled, pressed && styles.stepBtnPressed]}
          >
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>

        {showRates ? (
          <View style={styles.lineTotalWrap}>
            <Text style={styles.lineTotalLabel}>Subtotal</Text>
            <Text style={styles.lineTotalValue}>{formatINR(lineTotal)}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 28, gap: 14 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  signedOutHeader: { paddingHorizontal: 16 },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, fontSize: 26, color: colors.navy },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.steel, marginTop: 2 },
  emptyWrap: { flex: 1, justifyContent: "center", paddingHorizontal: 16, paddingBottom: 32 },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius + 4,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
  },
  emptyIconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 19, color: colors.navy, textAlign: "center" },
  emptyBody: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.steel,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },
  emptyActions: { width: "100%", gap: 10 },
  list: { gap: 12 },
  lineCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  lineTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  lineInfoPress: { flex: 1, flexDirection: "row", gap: 12, minWidth: 0 },
  thumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: colors.muted,
  },
  thumbFallback: { alignItems: "center", justifyContent: "center" },
  thumbInitial: { fontFamily: fonts.bold, fontSize: 20, color: colors.navy },
  lineText: { flex: 1, minWidth: 0, gap: 3 },
  lineName: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: colors.navy },
  lineSku: { fontFamily: fonts.regular, fontSize: 12, color: colors.steel },
  unitRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 2 },
  unitPrice: { fontFamily: fonts.semibold, fontSize: 14, color: colors.navy },
  unitSku: { fontFamily: fonts.regular, fontSize: 12, color: colors.steel },
  unitLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.steel, textTransform: "uppercase" },
  unitMrp: { fontFamily: fonts.regular, fontSize: 12, color: colors.steel, textDecorationLine: "line-through" },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FDF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnPressed: { backgroundColor: "#FBE4E4" },
  alertBanner: {
    backgroundColor: "#FDF2F2",
    borderWidth: 1,
    borderColor: "#F2C6C6",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  alertText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.danger },
  lineBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnPressed: { backgroundColor: colors.border },
  stepBtnDisabled: { opacity: 0.45 },
  stepText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18, lineHeight: 22 },
  qtyInput: {
    width: 54,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    textAlign: "center",
    color: colors.navy,
    fontFamily: fonts.semibold,
    fontSize: 15,
    paddingVertical: 0,
  },
  lineTotalWrap: { alignItems: "flex-end" },
  lineTotalLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.steel },
  lineTotalValue: { fontFamily: fonts.bold, fontSize: 16, color: colors.navy },
  summaryCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  summaryTitle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.navy, marginBottom: 2 },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  summaryLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.steel },
  summaryValue: { fontFamily: fonts.medium, fontSize: 14, color: colors.navy },
  summaryRowTotal: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  summaryTotalLabel: { fontFamily: fonts.semibold, fontSize: 15, color: colors.navy },
  summaryTotalValue: { fontFamily: fonts.bold, fontSize: 19, color: colors.navy },
  noteWrap: { gap: 6, marginTop: 4 },
  noteLabel: { fontFamily: fonts.medium, fontSize: 13, color: colors.navy },
  noteInput: {
    minHeight: 78,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    padding: 12,
    color: colors.navy,
    fontFamily: fonts.regular,
    fontSize: 14,
    textAlignVertical: "top",
  },
  summaryActions: { gap: 10, marginTop: 4 },
  error: { fontFamily: fonts.regular, fontSize: 13, color: colors.danger, lineHeight: 18 },
});
