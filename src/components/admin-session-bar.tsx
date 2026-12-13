import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import { useSession } from "@/lib/session";

export function AdminSessionBar() {
  const { adminToken, adminName } = useSession();
  if (!adminToken) return null;
  const who = adminName?.trim().split(/\s+/)[0];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open admin tools"
      onPress={() => router.push("/admin")}
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
    >
      <Text style={styles.text} numberOfLines={1}>
        {who ? `${who} · admin` : "Admin session"} · prices visible
      </Text>
      <Text style={styles.action}>Tools</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  text: { flex: 1, color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  action: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14 },
  pressed: { backgroundColor: colors.muted },
});
