import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { Field, Message, ScreenLoader } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/session";

type OrderRow = {
  id: string;
  reference: string;
  customerName: string;
  customerMobile: string;
  isEdited: boolean;
  status: string;
  createdAt: string;
};

function when(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function AdminOrdersScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken } = useSession();
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const orders = useQuery({
    queryKey: ["admin-sales-orders", adminToken, debounced],
    enabled: Boolean(adminToken),
    queryFn: () =>
      api<{ data: OrderRow[] }>(
        `/api/v1/admin/sales-orders${debounced ? `?q=${encodeURIComponent(debounced)}` : ""}`,
        { bearer: adminToken },
      ),
  });

  if (!adminToken) return <Message text="Sign in as an admin to continue." />;
  if (orders.isLoading) return <ScreenLoader />;
  if (orders.isError) return <Message text={orders.error.message} onRetry={() => orders.refetch()} />;

  const rows = orders.data?.data ?? [];

  function askDelete(order: OrderRow) {
    Alert.alert(
      `Delete ${order.reference}?`,
      `${order.customerName} will be removed from the sales book. This cannot be undone.`,
      [
        { text: "Keep order", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void remove(order) },
      ],
    );
  }

  async function remove(order: OrderRow) {
    setDeletingId(order.id);
    try {
      await api(`/api/v1/admin/sales-orders/${order.id}`, { method: "DELETE", bearer: adminToken });
      await client.invalidateQueries({ queryKey: ["admin-sales-orders"] });
      await client.removeQueries({ queryKey: ["admin-sales-order", order.id] });
    } catch (caught) {
      Alert.alert("Could not delete", caught instanceof ApiError ? caught.message : "Try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()} tintColor={colors.navy} />
      }
    >
      <View style={styles.head}>
        <Text style={styles.title}>Sales book</Text>
        <Text style={styles.count}>
          {rows.length} {rows.length === 1 ? "order" : "orders"}
        </Text>
      </View>
      <Pressable style={styles.primary} onPress={() => router.push("/admin/orders/new")}>
        <Text style={styles.primaryText}>Book new order</Text>
      </Pressable>
      <Field label="Search" value={query} onChangeText={setQuery} placeholder="Reference, customer, or mobile" autoCorrect={false} />
      {rows.length === 0 ? (
        <Text style={styles.empty}>{debounced ? `No orders match “${debounced}”.` : "No sales orders booked yet."}</Text>
      ) : null}
      {rows.map((order) => (
        <View key={order.id} style={styles.card}>
          <Pressable accessibilityRole="button" onPress={() => router.push(`/admin/orders/${order.id}`)} style={styles.cardMain}>
            <View style={styles.row}>
              <Text style={styles.cardTitle}>{order.reference}</Text>
              {order.isEdited ? <Text style={styles.edited}>EDITED</Text> : null}
            </View>
            <Text style={styles.customer}>{order.customerName}</Text>
            <Text style={styles.cardMeta}>{order.customerMobile}</Text>
            <Text style={styles.cardMeta}>
              {order.status} · {when(order.createdAt)}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${order.reference}`}
            disabled={deletingId === order.id}
            onPress={() => askDelete(order)}
            style={styles.delete}
          >
            <Text style={styles.deleteText}>{deletingId === order.id ? "Deleting…" : "Delete"}</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 10 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  count: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  primary: { backgroundColor: colors.navy, borderRadius: radius, padding: 14, alignItems: "center" },
  primaryText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
  empty: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: colors.white, borderRadius: radius, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  cardMain: { padding: 14, gap: 3 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  cardTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  customer: { color: colors.navy, fontFamily: fonts.medium, fontSize: 15 },
  edited: { color: "#9A6700", fontFamily: fonts.semibold, fontSize: 11 },
  cardMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  delete: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 14 },
});
