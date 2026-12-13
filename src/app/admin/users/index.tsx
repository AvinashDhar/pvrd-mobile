import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { Message, ScreenLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { roleLabel, statusColor } from "@/lib/admin-labels";
import { useSession } from "@/lib/session";

type CatalogueUser = {
  id: string;
  name: string;
  email: string | null;
  mobile: string;
  userType: string;
  status: string;
  city: string | null;
  businessName: string | null;
};

const TYPES = [
  { id: "", label: "All" },
  { id: "retailer", label: "Retailer" },
  { id: "contractor", label: "Carpenter" },
  { id: "consumer", label: "Consumer" },
] as const;

const STATUSES = [
  { id: "", label: "Any status" },
  { id: "pending", label: "Pending" },
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
  { id: "blocked", label: "Blocked" },
] as const;

export default function AdminUsersScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken } = useSession();
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");

  const users = useQuery({
    queryKey: ["admin-users", adminToken, q, type, status],
    enabled: Boolean(adminToken),
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (type) params.set("type", type);
      if (status) params.set("status", status);
      const query = params.toString();
      return api<{ data: CatalogueUser[]; summary: { total: number; retailers: number; contractors: number; pending: number } }>(
        `/api/v1/admin/users${query ? `?${query}` : ""}`,
        { bearer: adminToken },
      );
    },
  });

  if (!adminToken) return <Message text="Sign in as an admin to continue." />;
  if (users.isLoading) return <ScreenLoader />;
  if (users.isError) return <Message text={users.error.message} onRetry={() => users.refetch()} />;

  const summary = users.data?.summary;
  const rows = users.data?.data ?? [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]} keyboardShouldPersistTaps="handled">
      <View style={styles.stats}>
        <Stat label="Users" value={summary?.total ?? 0} />
        <Stat label="Retailers" value={summary?.retailers ?? 0} />
        <Stat label="Carpenters" value={summary?.contractors ?? 0} />
        <Stat label="Pending" value={summary?.pending ?? 0} />
      </View>
      <Pressable style={styles.create} onPress={() => router.push("/admin/users/new")}>
        <Text style={styles.createText}>Create user</Text>
      </Pressable>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={() => setQ(draft.trim())}
        placeholder="Search name, mobile, email, or city"
        placeholderTextColor={colors.steel}
        autoCapitalize="none"
        returnKeyType="search"
        style={styles.search}
      />
      <View style={styles.chips}>
        {TYPES.map((item) => (
          <Chip key={item.id || "all-types"} label={item.label} active={type === item.id} onPress={() => setType(item.id)} />
        ))}
      </View>
      <View style={styles.chips}>
        {STATUSES.map((item) => (
          <Chip key={item.id || "all-status"} label={item.label} active={status === item.id} onPress={() => setStatus(item.id)} />
        ))}
      </View>
      {rows.length === 0 ? <Text style={styles.empty}>No accounts match this filter.</Text> : null}
      {rows.map((user) => (
        <Pressable key={user.id} style={styles.card} onPress={() => router.push(`/admin/users/${user.id}`)}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.name.trim().charAt(0).toUpperCase() || "?"}</Text>
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.name} numberOfLines={1}>
              {user.name}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {roleLabel(user.userType)} · {user.mobile}
              {user.city ? ` · ${user.city}` : ""}
            </Text>
            {user.businessName ? <Text style={styles.meta} numberOfLines={1}>{user.businessName}</Text> : null}
          </View>
          <Text style={[styles.status, { color: statusColor(user.status) }]}>{user.status}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipOn]}>
      <Text style={[styles.chipText, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12 },
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: colors.white, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 10 },
  statValue: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  statLabel: { color: colors.steel, fontFamily: fonts.regular, fontSize: 11, marginTop: 2 },
  create: { backgroundColor: colors.navy, borderRadius: radius, padding: 14, alignItems: "center" },
  createText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
  search: {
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 7 },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  chipTextOn: { color: colors.white },
  empty: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  cardBody: { flex: 1, gap: 2 },
  name: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
  meta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  status: { fontFamily: fonts.semibold, fontSize: 12, textTransform: "capitalize" },
});
