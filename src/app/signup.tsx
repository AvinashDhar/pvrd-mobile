import type { ImagePickerAsset } from "expo-image-picker";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import { AccountBenefits } from "@/components/account-benefits";
import { FormScroll } from "@/components/form-scroll";
import { Button, Field } from "@/components/ui";
import { ApiError, api, type SessionPayload } from "@/lib/api";
import { useReturnFromAuth } from "@/lib/return-from-auth";
import { useSession } from "@/lib/session";

const roles = [
  { value: "retailer", label: "Retailer" },
  { value: "contractor", label: "Carpenter / Contractor" },
  { value: "consumer", label: "Consumer" },
] as const;

export default function SignupScreen() {
  const { signIn } = useSession();
  const returnFromAuth = useReturnFromAuth();
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [userType, setUserType] = useState<(typeof roles)[number]["value"]>("retailer");
  const [businessName, setBusinessName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [visitingCard, setVisitingCard] = useState<ImagePickerAsset | null>(null);
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [busy, setBusy] = useState(false);
  const retailer = userType === "retailer";

  async function chooseCard() {
    const ImagePicker = await import("expo-image-picker").catch(() => null);
    if (!ImagePicker) {
      setField("visitingCard");
      setError("A fresh app build is needed before a visiting card can be attached.");
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setField("visitingCard");
      setError("Allow photo library access to upload the visiting card.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.85 });
    if (result.canceled || !result.assets[0]) return;
    setVisitingCard(result.assets[0]);
    setError("");
    setField("");
  }

  async function submit() {
    setBusy(true);
    setError("");
    setField("");
    if (retailer && businessName.trim().length < 2) {
      setField("businessName");
      setError("Enter the business name.");
      setBusy(false);
      return;
    }
    if (retailer && !visitingCard) {
      setField("visitingCard");
      setError("Upload a photo of the visiting card.");
      setBusy(false);
      return;
    }
    try {
      const payload = { name, mobile, email, city, password, confirm, userType, businessName, gstNumber };
      const body = retailer ? retailerSignupBody(payload, visitingCard) : JSON.stringify(payload);
      const result = await api<{ data: SessionPayload | { status: "pending"; message: string } }>("/api/v1/auth/signup", {
        method: "POST",
        body,
      });
      if ("token" in result.data) {
        await signIn(result.data.token, result.data.account?.name, result.data.account?.userType);
        await client.invalidateQueries();
        returnFromAuth();
        return;
      }
      router.dismissTo({ pathname: "/login", params: { notice: "pending" } });
    } catch (caught) {
      const failure = caught instanceof ApiError ? caught : new ApiError("The account could not be created.", 0);
      setError(failure.message);
      setField(failure.field ?? "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormScroll style={styles.screen} contentContainerStyle={styles.content}>
      <AccountBenefits />
      <Text style={styles.hint}>
        Retailer, carpenter, and contractor accounts wait for approval. Consumers can sign in immediately. Signed-in accounts can add products to the cart, request a quotation, and discuss it with OM PVRD.
      </Text>
      <Field label="Full name" value={name} onChangeText={setName} error={field === "name" ? error : undefined} />
      <Field label="Mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" error={field === "mobile" ? error : undefined} />
      <Field label="Email (optional)" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={field === "email" ? error : undefined} />
      <Field label="City" value={city} onChangeText={setCity} error={field === "city" ? error : undefined} />
      <Text style={styles.label}>Account type</Text>
      {roles.map((role) => (
        <Pressable key={role.value} onPress={() => setUserType(role.value)} style={[styles.role, userType === role.value && styles.roleOn]}>
          <Text style={styles.roleText}>{role.label}</Text>
        </Pressable>
      ))}
      {field === "userType" ? <Text style={styles.error}>{error}</Text> : null}
      {retailer ? (
        <View style={styles.retailer}>
          <Text style={styles.label}>Retailer details</Text>
          <Text style={styles.hint}>OM PVRD reviews the business name, GST number, and visiting card before approving the account.</Text>
          <Field label="Business name" value={businessName} onChangeText={setBusinessName} error={field === "businessName" ? error : undefined} />
          <Field label="GST number (if available)" value={gstNumber} onChangeText={setGstNumber} autoCapitalize="characters" error={field === "gstNumber" ? error : undefined} />
          <Button label={visitingCard ? "Change visiting card" : "Upload visiting card"} variant="outline" onPress={() => void chooseCard()} />
          {visitingCard ? <Image source={{ uri: visitingCard.uri }} style={styles.card} contentFit="contain" /> : null}
          {field === "visitingCard" ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      ) : null}
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry error={field === "password" ? error : undefined} />
      <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry error={field === "confirm" ? error : undefined} />
      {error && !field ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Create account" onPress={submit} busy={busy} />
    </FormScroll>
  );
}

function retailerSignupBody(
  fields: Record<string, string>,
  card: ImagePickerAsset | null,
) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  if (!card) return body;
  if (card.file) {
    body.append("visitingCard", card.file);
    return body;
  }
  const mime = card.mimeType || "image/jpeg";
  const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  body.append("visitingCard", {
    uri: card.uri,
    name: card.fileName || `visiting-card.${extension}`,
    type: mime,
  } as unknown as Blob);
  return body;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  hint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  label: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  role: { borderRadius: radius, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, padding: 14 },
  roleOn: { borderColor: colors.lime, backgroundColor: colors.muted },
  roleText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 15 },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14 },
  retailer: { gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radius, backgroundColor: colors.white, padding: 14 },
  card: { width: "100%", height: 160, borderRadius: 12, backgroundColor: colors.muted },
});
