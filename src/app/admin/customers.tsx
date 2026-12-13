import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "@/constants/theme";
import { Button, Field, Message } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function AdminCustomersScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken } = useSession();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  if (!adminToken) return <Message text="Admin OTP session required." />;

  async function lookup() {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: { id: string; name: string; mobile: string } | null }>(
        `/api/v1/admin/customers?mobile=${encodeURIComponent(mobile)}`,
        { bearer: adminToken },
      );
      if (result.data) {
        setName(result.data.name);
        setNotice("Existing customer loaded.");
      } else {
        setNotice("No customer yet — enter a name and create.");
      }
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Lookup failed.");
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: { id: string; name: string; mobile: string; existing: boolean } }>(
        "/api/v1/admin/customers",
        {
          method: "POST",
          bearer: adminToken,
          body: JSON.stringify({ name, mobile }),
        },
      );
      setNotice(result.data.existing ? "Existing customer reused." : "Customer created.");
      setName(result.data.name);
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Could not create customer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: 16, paddingBottom: insets.bottom + 24 }]}>
      <Text style={styles.title}>Create customer</Text>
      <Text style={styles.sub}>Name + mobile only. Existing mobile numbers are reused.</Text>
      <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
      <Button label="Look up" variant="outline" onPress={lookup} busy={busy} />
      <Field label="Name" value={name} onChangeText={setName} />
      <Button label="Save customer" onPress={create} busy={busy} />
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16, gap: 12 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  notice: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
});
