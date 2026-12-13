import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { Message, ScreenLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function AdminOrdersScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken } = useSession();
  const orders = useQuery({
    queryKey: ["admin-sales-orders", adminToken],
    enabled: Boolean(adminToken),
    queryFn: () =>
      api<{ data: { id: string; reference: string; customerName: string; isEdited: boolean; createdAt: string }[] }>(
        "/api/v1/admin/sales-orders",
        { bearer: adminToken },
      ),
  });

  if (!adminToken) return <Message text="Admin OTP session required." />;
  if (orders.isLoading) return <ScreenLoader />;
  if (orders.isError) return <Message text={orders.error.message} onRetry={() => orders.refetch()} />;

  return (
    <View style={[styles.screen, { paddingTop: 16, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Orders</Text>
      <Pressable style={styles.primary} onPress={() => router.push("/admin/orders/new")}>
        <Text style={styles.primaryText}>Book new order</Text>
      </Pressable>
      {(orders.data?.data ?? []).map((order) => (
        <View key={order.id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {order.reference}
            {order.isEdited ? " · EDITED" : ""}
          </Text>
          <Text style={styles.cardMeta}>
            {order.customerName} · {new Date(order.createdAt).toLocaleString()}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16, gap: 10 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  primary: {
    backgroundColor: colors.navy,
    borderRadius: radius,
    padding: 14,
    alignItems: "center",
  },
  primaryText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  cardTitle: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
  cardMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12, marginTop: 4 },
});
