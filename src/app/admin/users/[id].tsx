import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import { FormScroll } from "@/components/form-scroll";
import { Button, Field, Message, ScreenLoader } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { roleLabel, statusColor } from "@/lib/admin-labels";

type CatalogueUser = {
  id: string;
  name: string;
  email: string | null;
  mobile: string;
  whatsapp: string | null;
  userType: "retailer" | "contractor" | "consumer";
  status: string;
  state: string | null;
  city: string | null;
  pinCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  businessName: string | null;
  gstNumber: string | null;
  visitingCardUrl: string | null;
  carpenterCode: string | null;
  referralCode: string | null;
  blockReason: string | null;
  createdByName: string | null;
  quotations: number;
  loyaltyAvailable: number | null;
  lastLoginAt: string | null;
  createdAt: string;
};

const TYPES = [
  { id: "retailer", label: "Retailer" },
  { id: "contractor", label: "Carpenter" },
  { id: "consumer", label: "Consumer" },
] as const;

export default function AdminUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adminToken } = useSession();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    email: "",
    whatsapp: "",
    city: "",
    state: "",
    pinCode: "",
    addressLine1: "",
    addressLine2: "",
    businessName: "",
    gstNumber: "",
    userType: "consumer" as CatalogueUser["userType"],
    password: "",
  });

  const user = useQuery({
    queryKey: ["admin-user", id, adminToken],
    enabled: Boolean(adminToken && id),
    queryFn: () => api<{ data: CatalogueUser }>(`/api/v1/admin/users/${id}`, { bearer: adminToken }),
  });

  useEffect(() => {
    const row = user.data?.data;
    if (!row) return;
    setForm({
      name: row.name,
      mobile: row.mobile,
      email: row.email ?? "",
      whatsapp: row.whatsapp ?? "",
      city: row.city ?? "",
      state: row.state ?? "",
      pinCode: row.pinCode ?? "",
      addressLine1: row.addressLine1 ?? "",
      addressLine2: row.addressLine2 ?? "",
      businessName: row.businessName ?? "",
      gstNumber: row.gstNumber ?? "",
      userType: row.userType,
      password: "",
    });
  }, [user.data?.data]);

  if (!adminToken) return <Message text="Sign in as an admin to continue." />;
  if (user.isLoading) return <ScreenLoader />;
  if (user.isError) return <Message text={user.error.message} onRetry={() => user.refetch()} />;
  const row = user.data?.data;
  if (!row) return <Message text="That user is no longer available." />;
  const account = row;

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveProfile() {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: CatalogueUser; message?: string }>(`/api/v1/admin/users/${account.id}`, {
        method: "PATCH",
        bearer: adminToken,
        body: JSON.stringify(form),
      });
      client.setQueryData(["admin-user", id, adminToken], { data: result.data });
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      setEditing(false);
      setNotice(result.message || "Profile saved.");
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "The profile could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: string, blockReason?: string) {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: CatalogueUser; message?: string }>(`/api/v1/admin/users/${account.id}`, {
        method: "PATCH",
        bearer: adminToken,
        body: JSON.stringify({ status, reason: blockReason ?? "" }),
      });
      client.setQueryData(["admin-user", id, adminToken], { data: result.data });
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      setBlocking(false);
      setReason("");
      setNotice(result.message || "Account updated.");
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "The account could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    Alert.alert("Delete this user?", "Their sessions and account record are removed. This cannot be undone.", [
      { text: "Keep user", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setBusy(true);
            try {
              await api(`/api/v1/admin/users/${account.id}`, { method: "DELETE", bearer: adminToken });
              await client.invalidateQueries({ queryKey: ["admin-users"] });
              router.replace("/admin/users");
            } catch (caught) {
              setNotice(caught instanceof ApiError ? caught.message : "The user could not be deleted.");
              setBusy(false);
            }
          })();
        },
      },
    ]);
  }

  const address = [row.addressLine1, row.addressLine2, row.city, row.state, row.pinCode].filter(Boolean).join(", ");

  return (
    <FormScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{row.name.trim().charAt(0).toUpperCase() || "?"}</Text>
        </View>
        <View style={styles.heroText}>
          <Text style={styles.name}>{row.name}</Text>
          <Text style={styles.meta}>{roleLabel(row.userType)}</Text>
          <Text style={[styles.status, { color: statusColor(row.status) }]}>{row.status}</Text>
        </View>
      </View>
      {row.blockReason ? <Text style={styles.blocked}>Blocked: {row.blockReason}</Text> : null}

      {editing ? (
        <View style={styles.card}>
          <Field label="Full name" value={form.name} onChangeText={(value) => set("name", value)} />
          <Field label="Mobile" value={form.mobile} onChangeText={(value) => set("mobile", value)} keyboardType="phone-pad" />
          <Field label="Email" value={form.email} onChangeText={(value) => set("email", value)} autoCapitalize="none" />
          <Field label="WhatsApp" value={form.whatsapp} onChangeText={(value) => set("whatsapp", value)} keyboardType="phone-pad" />
          <Field label="Business name" value={form.businessName} onChangeText={(value) => set("businessName", value)} />
          <Field label="GST number" value={form.gstNumber} onChangeText={(value) => set("gstNumber", value)} autoCapitalize="characters" />
          <Text style={styles.label}>Account type</Text>
          <View style={styles.chips}>
            {TYPES.map((item) => (
              <Pressable key={item.id} onPress={() => set("userType", item.id)} style={[styles.chip, form.userType === item.id && styles.chipOn]}>
                <Text style={[styles.chipText, form.userType === item.id && styles.chipTextOn]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <Field label="City" value={form.city} onChangeText={(value) => set("city", value)} />
          <Field label="State" value={form.state} onChangeText={(value) => set("state", value)} />
          <Field label="PIN code" value={form.pinCode} onChangeText={(value) => set("pinCode", value)} />
          <Field label="Address line 1" value={form.addressLine1} onChangeText={(value) => set("addressLine1", value)} />
          <Field label="Address line 2" value={form.addressLine2} onChangeText={(value) => set("addressLine2", value)} />
          <Field label="New password (optional)" value={form.password} onChangeText={(value) => set("password", value)} secureTextEntry />
          <Button label="Save profile" onPress={saveProfile} busy={busy} />
          <Button label="Cancel" variant="outline" onPress={() => setEditing(false)} />
        </View>
      ) : (
        <View style={styles.card}>
          <Fact label="Mobile" value={row.mobile} />
          <Fact label="Email" value={row.email || "No email"} />
          <Fact label="WhatsApp" value={row.whatsapp || "Not set"} />
          <Fact label="Business" value={row.businessName || "Not set"} />
          <Fact label="GST" value={row.gstNumber || "Not set"} />
          <Fact label="Address" value={address || "Not set"} />
          <Fact label="Carpenter code" value={row.carpenterCode || "Not issued"} />
          <Fact label="Referral code" value={row.referralCode || "Not issued"} />
          <Fact label="Created by" value={row.createdByName || "Self sign-up"} />
          <Fact label="Quotations" value={String(row.quotations)} />
          <Fact label="Loyalty points" value={row.loyaltyAvailable == null ? "No wallet yet" : `${row.loyaltyAvailable} available`} />
          {row.visitingCardUrl ? (
            <Button label="Open visiting card" variant="outline" onPress={() => void WebBrowser.openBrowserAsync(row.visitingCardUrl!)} />
          ) : null}
          <Button label="Edit profile" variant="outline" onPress={() => setEditing(true)} />
          <Button
            label="Book order"
            onPress={() =>
              router.push({
                pathname: "/admin/orders/new",
                params: { name: row.name, mobile: row.mobile, address },
              })
            }
          />
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.section}>Account access</Text>
        <Text style={styles.hint}>
          {row.status === "active"
            ? "This person can sign in, request quotations, and use their account."
            : row.status === "pending"
              ? "This person cannot sign in until you approve the account."
              : row.status === "blocked"
                ? "Sign-in stays closed until you unblock them."
                : "This person is signed out and cannot sign in until you activate the account."}
        </Text>
        {row.status === "pending" ? <Button label="Approve account" onPress={() => void changeStatus("active")} busy={busy} /> : null}
        {row.status === "inactive" || row.status === "blocked" ? (
          <Button label={row.status === "blocked" ? "Unblock account" : "Activate account"} onPress={() => void changeStatus("active")} busy={busy} />
        ) : null}
        {row.status === "active" ? <Button label="Deactivate" variant="outline" onPress={() => void changeStatus("inactive")} busy={busy} /> : null}
        {row.status !== "blocked" ? (
          blocking ? (
            <>
              <Field label="Block reason" value={reason} onChangeText={setReason} />
              <Button label="Block account" onPress={() => void changeStatus("blocked", reason)} busy={busy} />
              <Button label="Cancel" variant="outline" onPress={() => setBlocking(false)} />
            </>
          ) : (
            <Button label="Block account" variant="outline" onPress={() => setBlocking(true)} />
          )
        ) : null}
        <Pressable onPress={remove} style={styles.delete}>
          <Text style={styles.deleteText}>Delete user</Text>
        </Pressable>
      </View>
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </FormScroll>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  hero: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.navy, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 20 },
  heroText: { flex: 1, gap: 2 },
  name: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 22 },
  meta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  status: { fontFamily: fonts.semibold, fontSize: 13, textTransform: "capitalize" },
  blocked: { color: colors.danger, fontFamily: fonts.medium, fontSize: 14 },
  card: { backgroundColor: colors.white, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 12 },
  section: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  hint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  chipTextOn: { color: colors.white },
  fact: { gap: 2 },
  factLabel: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  factValue: { color: colors.navy, fontFamily: fonts.medium, fontSize: 15 },
  delete: { alignItems: "center", paddingVertical: 8 },
  deleteText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 15 },
  notice: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
});
