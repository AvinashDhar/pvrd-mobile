import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { useSession } from "@/lib/session";

type MenuSymbol = Extract<SymbolViewProps["name"], { ios?: string }>;

type AdminLink = {
  label: string;
  detail: string;
  href: Href;
  icon: MenuSymbol;
};

const GROUPS: { title: string; items: AdminLink[] }[] = [
  {
    title: "Selling",
    items: [
      {
        label: "Book order",
        detail: "Start a sales order for a customer",
        href: "/admin/orders/new",
        icon: { ios: "doc.badge.plus", android: "note_add", web: "note_add" },
      },
      {
        label: "Sales orders",
        detail: "Orders already booked from the app",
        href: "/admin/orders",
        icon: { ios: "list.bullet.rectangle", android: "receipt_long", web: "receipt_long" },
      },
      {
        label: "Users",
        detail: "Approve, edit, block, or delete accounts",
        href: "/admin/users",
        icon: { ios: "person.2", android: "group", web: "group" },
      },
    ],
  },
  {
    title: "Catalogue",
    items: [
      {
        label: "Browse catalogue",
        detail: "Products, with prices visible",
        href: "/",
        icon: { ios: "square.grid.2x2", android: "grid_view", web: "grid_view" },
      },
    ],
  },
];

function sessionUntil(iso: string | null) {
  if (!iso) return "Signed in on this phone";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Signed in on this phone";
  const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const day = date.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `Active until ${time}, ${day}`;
}

export default function AdminHomeScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken, adminName, adminExpiresAt, setAdminSession } = useSession();
  const client = useQueryClient();
  const name = adminName?.trim() || "Admin";
  const initial = name.charAt(0).toUpperCase();

  async function endSession() {
    await setAdminSession(null);
    await client.invalidateQueries();
    router.replace("/");
  }

  if (!adminToken) {
    return (
      <View style={[styles.screen, styles.signedOutScreen]}>
        <Text style={styles.signedOut}>Admin session required</Text>
        <Pressable style={styles.signedOutBtn} onPress={() => router.replace({ pathname: "/login", params: { mode: "admin" } })}>
          <Text style={styles.signedOutBtnText}>Admin sign in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
    >
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View style={styles.identityText}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.until}>{sessionUntil(adminExpiresAt)}</Text>
        </View>
      </View>

      {GROUPS.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle}>{group.title}</Text>
          <View style={styles.card}>
            {group.items.map((item, index) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => router.navigate(item.href)}
                style={({ pressed }) => [styles.row, index > 0 && styles.rowBorder, pressed && styles.rowPressed]}
              >
                <View style={styles.iconWrap}>
                  <SymbolView name={item.icon} tintColor={colors.navy} size={18} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                  <Text style={styles.rowDetail}>{item.detail}</Text>
                </View>
                <SymbolView
                  name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
                  tintColor={colors.steel}
                  size={14}
                />
              </Pressable>
            ))}
          </View>
        </View>
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="End admin session"
        onPress={() => {
          Alert.alert("End admin session?", "Catalogue prices hide again until you sign in.", [
            { text: "Keep session", style: "cancel" },
            { text: "End session", style: "destructive", onPress: () => void endSession() },
          ]);
        }}
        style={({ pressed }) => [styles.endBtn, pressed && styles.rowPressed]}
      >
        <Text style={styles.endText}>End admin session</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 18 },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 18 },
  identityText: { flex: 1, gap: 2 },
  name: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  until: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  group: { gap: 8 },
  groupTitle: {
    color: colors.steel,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowPressed: { backgroundColor: colors.muted },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
  rowDetail: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  endBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: "#f0c2c2",
    backgroundColor: colors.white,
  },
  endText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 16 },
  signedOutScreen: { paddingHorizontal: 16, paddingTop: 16 },
  signedOut: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 22, marginBottom: 12 },
  signedOutBtn: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  signedOutBtnText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
});
