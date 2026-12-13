import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { useSession } from "@/lib/session";

const LINKS = [
  { label: "Book order", href: "/admin/orders/new" },
  { label: "Saved orders", href: "/admin/orders" },
  { label: "Create customer", href: "/admin/customers" },
  { label: "Price lists", href: "/admin/price-lists" },
] as const;

export default function AdminHomeScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken, setAdminSession } = useSession();

  if (!adminToken) {
    return (
      <View style={[styles.screen, { paddingTop: 16 }]}>
        <Text style={styles.title}>Admin session required</Text>
        <Pressable style={styles.card} onPress={() => router.replace({ pathname: "/login", params: { mode: "admin" } })}>
          <Text style={styles.cardText}>Verify OTP</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: 16, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Admin</Text>
      <Text style={styles.sub}>24-hour mobile admin session</Text>
      {LINKS.map((item) => (
        <Pressable key={item.href} style={styles.card} onPress={() => router.push(item.href as never)}>
          <Text style={styles.cardText}>{item.label}</Text>
        </Pressable>
      ))}
      <Pressable
        style={[styles.card, styles.danger]}
        onPress={async () => {
          await setAdminSession(null);
          router.replace("/");
        }}
      >
        <Text style={styles.cardText}>End admin session</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16, gap: 10 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 28 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, marginBottom: 8 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  danger: { borderColor: "#f0c2c2" },
  cardText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
});
