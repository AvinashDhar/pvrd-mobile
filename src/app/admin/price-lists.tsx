import { useQuery } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { Message, ScreenLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

type PriceList = { id: string; title: string; fileUrl: string | null; createdAt: string };

export default function AdminPriceListsScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken, token } = useSession();
  const lists = useQuery({
    queryKey: ["admin-price-lists", adminToken],
    enabled: Boolean(adminToken),
    queryFn: () => api<{ data: PriceList[]; latest: PriceList | null }>("/api/v1/admin/price-lists", { bearer: adminToken }),
  });

  if (!adminToken) return <Message text="Admin OTP session required." />;
  if (lists.isLoading) return <ScreenLoader />;
  if (lists.isError) return <Message text={lists.error.message} onRetry={() => lists.refetch()} />;

  const rows = lists.data?.data ?? [];

  return (
    <View style={[styles.screen, { paddingTop: 16, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Price Lists</Text>
      <Text style={styles.sub}>Latest lists uploaded in the Admin Panel</Text>
      {rows.length === 0 ? <Text style={styles.empty}>No price lists uploaded yet.</Text> : null}
      {rows.map((row) => (
        <Pressable
          key={row.id}
          style={styles.card}
          onPress={() => {
            if (row.fileUrl) void WebBrowser.openBrowserAsync(row.fileUrl);
          }}
        >
          <Text style={styles.cardTitle}>{row.title}</Text>
          <Text style={styles.cardMeta}>{new Date(row.createdAt).toLocaleString()}</Text>
        </Pressable>
      ))}
      {token ? null : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16, gap: 10 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, marginBottom: 6 },
  empty: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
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
