import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import { FormScroll } from "@/components/form-scroll";
import { Button, Field, Message } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/session";

const TYPES = [
  { id: "retailer", label: "Retailer" },
  { id: "contractor", label: "Carpenter" },
  { id: "consumer", label: "Consumer" },
] as const;

export default function NewAdminUserScreen() {
  const { adminToken } = useSession();
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [userType, setUserType] = useState<(typeof TYPES)[number]["id"]>("retailer");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!adminToken) return <Message text="Sign in as an admin to continue." />;

  async function create() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ data: { id: string } }>("/api/v1/admin/users", {
        method: "POST",
        bearer: adminToken,
        body: JSON.stringify({ name, mobile, email, city, userType, password, businessName, gstNumber }),
      });
      await client.invalidateQueries({ queryKey: ["admin-users"] });
      router.replace(`/admin/users/${result.data.id}`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The account could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormScroll style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.lead}>Admin-created accounts are active immediately. The mobile number has to be unique.</Text>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
      <Field label="Email (optional)" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Field label="City" value={city} onChangeText={setCity} />
      <Text style={styles.label}>Account type</Text>
      <View style={styles.chips}>
        {TYPES.map((item) => (
          <Pressable key={item.id} onPress={() => setUserType(item.id)} style={[styles.chip, userType === item.id && styles.chipOn]}>
            <Text style={[styles.chipText, userType === item.id && styles.chipTextOn]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Temporary password" value={password} onChangeText={setPassword} secureTextEntry />
      <Field label="Business name" value={businessName} onChangeText={setBusinessName} placeholder="Required for retailers" />
      <Field label="GST number (optional)" value={gstNumber} onChangeText={setGstNumber} autoCapitalize="characters" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Create account" onPress={create} busy={busy} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  lead: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  chipTextOn: { color: colors.white },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14 },
});
