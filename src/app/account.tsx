import { Image } from "expo-image";
import type { ImagePickerAsset } from "expo-image-picker";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { FormScroll } from "@/components/form-scroll";
import { StudioCredit } from "@/components/studio-credit";
import { AccountBenefits } from "@/components/account-benefits";
import { Button, Field, Message, ScreenLoader } from "@/components/ui";
import { ApiError, api, type Account, type Company } from "@/lib/api";
import { formatDate } from "@/lib/money";
import { useSession } from "@/lib/session";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

type Notice = { tone: "progress" | "success" | "error"; text: string };

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { token, adminToken, ready, signOut } = useSession();
  const client = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const company = useQuery({ queryKey: ["company"], queryFn: () => api<{ data: Company }>("/api/v1/company") });
  const account = useQuery({
    queryKey: ["account", token],
    enabled: ready && Boolean(token),
    queryFn: () => api<{ data: Account }>("/api/v1/account"),
  });

  useEffect(() => {
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  function showNotice(next: Notice, dismissMs?: number) {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(next);
    if (dismissMs) {
      noticeTimer.current = setTimeout(() => setNotice((current) => (current?.text === next.text ? null : current)), dismissMs);
    }
  }

  async function signOutAccount() {
    if (signingOut) return;
    setSigningOut(true);
    showNotice({ tone: "progress", text: "Signing you out…" });
    try {
      await api("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
      await signOut();
      await client.invalidateQueries();
      setNotice(null);
    } catch {
      setSigningOut(false);
      showNotice({ tone: "error", text: "Sign out did not finish. Try again." }, 4000);
    }
  }

  function confirmSignOut() {
    Alert.alert("Sign out", "You can sign back in with the same mobile number.", [
      { text: "Stay signed in", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOutAccount() },
    ]);
  }

  if (!ready || (token && account.isLoading)) return <ScreenLoader />;

  return (
    <View style={styles.screen}>
      <FormScroll style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: 12, paddingBottom: insets.bottom + 96 }]}>
        <Text style={styles.title}>My profile</Text>
        {token && account.data ? (
          <>
            <View style={styles.card}>
              <Text style={styles.kicker}>Your benefits</Text>
              <Text style={styles.lead}>
                Add sizes and quantities to your cart, request a quotation to see your applicable rates, then discuss it with OM PVRD.
              </Text>
              <Button label="Request quotation" onPress={() => router.push("/quote")} />
              <Button label="Discuss with OM PVRD" variant="outline" onPress={() => router.push("/quotes")} />
            </View>
            <Profile
              account={account.data.data}
              onNotice={showNotice}
              onSignOut={confirmSignOut}
              signingOut={signingOut}
            />
          </>
        ) : adminToken ? (
          <View style={styles.card}>
            <Text style={styles.kicker}>Admin session</Text>
            <Text style={styles.lead}>
              Catalogue prices are visible. Book a sales order, add a customer, or open a price list from admin tools.
            </Text>
            <Button label="Admin tools" onPress={() => router.push("/admin")} />
            <Button label="Book order" variant="outline" onPress={() => router.push("/admin/orders/new")} />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.kicker}>Why sign in</Text>
            <AccountBenefits />
            <Button label="Sign in" onPress={() => router.push("/login")} />
            <Button label="Create account" variant="outline" onPress={() => router.push("/signup")} />
            {account.isError ? <Message text={account.error.message} /> : null}
          </View>
        )}
        {company.data ? (
          <View style={styles.card}>
            <Text style={styles.kicker}>Contact us</Text>
            <Text style={styles.company}>{company.data.data.companyName}</Text>
            {company.data.data.address ? <Text style={styles.meta}>{company.data.data.address}</Text> : null}
            {company.data.data.phone ? <Text style={styles.meta}>{company.data.data.phone}</Text> : null}
          </View>
        ) : null}
        <StudioCredit />
      </FormScroll>
      {notice ? (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: insets.bottom + 16 }]}>
          <View
            accessibilityRole="alert"
            style={[
              styles.toast,
              notice.tone === "success" && styles.toastSuccess,
              notice.tone === "error" && styles.toastError,
            ]}
          >
            {notice.tone === "progress" ? <ActivityIndicator color={colors.navy} /> : null}
            <Text style={styles.toastText}>{notice.text}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part.charAt(0).toUpperCase()).join("");
  return letters || "?";
}

function statusLabel(status: string) {
  if (status === "active") return "Active";
  if (status === "pending") return "Pending approval";
  if (status === "blocked") return "Blocked";
  if (status === "inactive") return "Inactive";
  return status;
}

function Profile({
  account,
  onNotice,
  onSignOut,
  signingOut,
}: {
  account: Account;
  onNotice: (notice: Notice, dismissMs?: number) => void;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const { token, setAccountName } = useSession();
  const client = useQueryClient();
  const [name, setName] = useState(account.name);
  const [email, setEmail] = useState(account.email ?? "");
  const [whatsapp, setWhatsapp] = useState(account.whatsapp ?? "");
  const [stateName, setStateName] = useState(account.state ?? "");
  const [city, setCity] = useState(account.city ?? "");
  const [pinCode, setPinCode] = useState(account.pinCode ?? "");
  const [addressLine1, setAddressLine1] = useState(account.addressLine1 ?? "");
  const [addressLine2, setAddressLine2] = useState(account.addressLine2 ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");

  const textDirty =
    name.trim() !== account.name ||
    email.trim() !== (account.email ?? "") ||
    whatsapp.trim() !== (account.whatsapp ?? "") ||
    stateName.trim() !== (account.state ?? "") ||
    city.trim() !== (account.city ?? "") ||
    pinCode.trim() !== (account.pinCode ?? "") ||
    addressLine1.trim() !== (account.addressLine1 ?? "") ||
    addressLine2.trim() !== (account.addressLine2 ?? "");
  const passwordDirty = Boolean(password || confirm);
  const dirty = textDirty || passwordDirty || Boolean(photo);
  const shownPhoto = photo?.uri || (!imageFailed ? account.photoUrl : null);

  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setSaved("");
      setError("");
      setField("");
    };
  }

  function validate() {
    if (name.trim().length < 2) return { field: "name", error: "Enter your full name." };
    if (name.trim().length > 160) return { field: "name", error: "Name must be 160 characters or fewer." };
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return { field: "email", error: "Enter a valid email, or leave it blank." };
    }
    if (city.trim().length < 2) return { field: "city", error: "Enter your city." };
    if (password || confirm) {
      if (password.length < 8 || password.length > 128) return { field: "password", error: "Use a password of 8 to 128 characters." };
      if (password !== confirm) return { field: "confirm", error: "The passwords do not match." };
    }
    if (photo) {
      const size = photo.fileSize ?? photo.file?.size ?? 0;
      if (size > MAX_PHOTO_BYTES) return { field: "photo", error: "Each image must be 5 MB or smaller." };
      const mime = (photo.mimeType || photo.file?.type || "").toLowerCase();
      if (mime && !PHOTO_TYPES.has(mime)) return { field: "photo", error: "Upload a JPG, PNG, or WEBP image." };
    }
    return null;
  }

  async function pick(source: "camera" | "library") {
    const ImagePicker = await import("expo-image-picker").catch(() => null);
    if (!ImagePicker) {
      const text = "Photo updates need a fresh app build. Your current picture still shows here.";
      setField("photo");
      setError(text);
      onNotice({ tone: "error", text }, 4500);
      return;
    }
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      const text =
        source === "camera"
          ? "Allow camera access to take a profile photo."
          : "Allow photo library access to choose a profile photo.";
      setField("photo");
      setError(text);
      onNotice({ tone: "error", text }, 4000);
      return;
    }

    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.85, mediaTypes: "images" })
        : await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.85, mediaTypes: "images" });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPhoto(asset);
    setImageFailed(false);
    setSaved("");
    setError("");
    setField("");
    onNotice({ tone: "success", text: "Photo selected. Save to keep it on your profile." }, 2800);
  }

  function choosePhoto() {
    if (busy) return;
    const library = { text: "Choose from library", onPress: () => void pick("library").catch(() => onNotice({ tone: "error", text: "The photo could not be opened." }, 4000)) };
    const cancel = { text: "Cancel", style: "cancel" as const };
    if (Platform.OS === "web") {
      void pick("library").catch(() => onNotice({ tone: "error", text: "The photo could not be opened." }, 4000));
      return;
    }
    Alert.alert("Profile photo", "This picture appears on your profile and in the menu.", [
      { text: "Take photo", onPress: () => void pick("camera").catch(() => onNotice({ tone: "error", text: "The camera could not be opened." }, 4000)) },
      library,
      cancel,
    ]);
  }

  async function save() {
    const problem = validate();
    if (problem) {
      setError(problem.error);
      setField(problem.field);
      setSaved("");
      onNotice({ tone: "error", text: problem.error }, 4000);
      return;
    }

    const updatingPhoto = Boolean(photo);
    const updatingPassword = passwordDirty;
    setBusy(true);
    setError("");
    setSaved("");
    onNotice({
      tone: "progress",
      text: updatingPhoto ? "Updating your profile photo…" : updatingPassword && !textDirty ? "Updating your password…" : "Saving your profile…",
    });
    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        whatsapp: whatsapp.trim(),
        state: stateName.trim(),
        city: city.trim(),
        pinCode: pinCode.trim(),
        addressLine1: addressLine1.trim(),
        addressLine2: addressLine2.trim(),
        password,
        confirm,
      };
      const body = photo ? profileForm(payload, photo) : JSON.stringify(payload);
      const result = await api<{ data: Account }>("/api/v1/account", { method: "PATCH", body });
      client.setQueryData(["account", token], result);
      if (result.data.name) await setAccountName(result.data.name);
      setName(result.data.name);
      setEmail(result.data.email ?? "");
      setWhatsapp(result.data.whatsapp ?? "");
      setStateName(result.data.state ?? "");
      setCity(result.data.city ?? "");
      setPinCode(result.data.pinCode ?? "");
      setAddressLine1(result.data.addressLine1 ?? "");
      setAddressLine2(result.data.addressLine2 ?? "");
      setPassword("");
      setConfirm("");
      setPhoto(null);
      setImageFailed(false);
      const message = updatingPhoto
        ? "Your profile photo is updated."
        : updatingPassword
          ? "Your password is updated."
          : "Your profile is updated.";
      setSaved(message);
      onNotice({ tone: "success", text: message }, 3200);
    } catch (caught) {
      const failure = caught instanceof ApiError ? caught : new ApiError("The profile could not be saved.", 0);
      setError(failure.message);
      setField(failure.field ?? "");
      onNotice({ tone: "error", text: failure.message }, 4200);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <View style={styles.card}>
        <View style={styles.hero}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shownPhoto ? "Change profile photo" : "Add profile photo"}
            onPress={choosePhoto}
            style={styles.avatarPress}
          >
            {shownPhoto ? (
              <Image
                source={{ uri: shownPhoto }}
                style={styles.photo}
                contentFit="cover"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <View style={[styles.photo, styles.photoFallback]}>
                <Text style={styles.initials}>{initials(name || account.name)}</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <SymbolView name={{ ios: "camera.fill", android: "photo_camera", web: "photo_camera" }} tintColor={colors.white} size={14} />
            </View>
          </Pressable>
          <View style={styles.heroText}>
            <Text style={styles.heroName} numberOfLines={2}>
              {name.trim() || account.name}
            </Text>
            <Text style={styles.role}>
              {account.role} · Member since {formatDate(account.createdAt)}
            </Text>
            <View style={styles.chips}>
              <View style={[styles.chip, account.status !== "active" && styles.chipMuted]}>
                <Text style={styles.chipText}>{statusLabel(account.status)}</Text>
              </View>
              {photo ? (
                <View style={styles.chip}>
                  <Text style={styles.chipText}>New photo</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
        <Pressable onPress={choosePhoto} accessibilityRole="button">
          <Text style={styles.photoAction}>{shownPhoto ? "Change photo" : "Add a profile photo"}</Text>
        </Pressable>
        <Text style={styles.hint}>JPG, PNG, or WEBP, up to 5 MB. It shows here and in the menu.</Text>
        {field === "photo" ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>Personal details</Text>
        <Field label="Full name" value={name} onChangeText={edit(setName)} error={field === "name" ? error : undefined} />
        <Field label="Email" value={email} onChangeText={edit(setEmail)} autoCapitalize="none" keyboardType="email-address" error={field === "email" ? error : undefined} />
        <Field label="WhatsApp number" value={whatsapp} onChangeText={edit(setWhatsapp)} keyboardType="phone-pad" />
        <ReadOnly label="Mobile" value={account.mobile} hint="Mobile is used to sign in and cannot be changed here." />
        <ReadOnly label="Account type" value={account.role} />

        <Text style={styles.sectionLabel}>Address</Text>
        <Field label="State" value={stateName} onChangeText={edit(setStateName)} />
        <Field label="City" value={city} onChangeText={edit(setCity)} error={field === "city" ? error : undefined} />
        <Field label="PIN code" value={pinCode} onChangeText={edit(setPinCode)} keyboardType="number-pad" />
        <Field label="Address line 1" value={addressLine1} onChangeText={edit(setAddressLine1)} />
        <Field label="Address line 2" value={addressLine2} onChangeText={edit(setAddressLine2)} />

        <Text style={styles.sectionLabel}>Password</Text>
        <Text style={styles.hint}>Leave both fields blank to keep your current password.</Text>
        <Field label="New password" value={password} onChangeText={edit(setPassword)} secureTextEntry error={field === "password" ? error : undefined} />
        <Field label="Confirm new password" value={confirm} onChangeText={edit(setConfirm)} secureTextEntry error={field === "confirm" ? error : undefined} />

        {error && !field ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? (
          <Text accessibilityRole="alert" style={styles.saved}>
            {saved}
          </Text>
        ) : null}
        <Button
          label={photo && !textDirty && !passwordDirty ? "Save photo" : passwordDirty && !textDirty && !photo ? "Update password" : "Save changes"}
          onPress={() => void save()}
          busy={busy}
          disabled={!dirty || signingOut}
        />
        <Button label="Sign out" variant="outline" onPress={onSignOut} busy={signingOut} />
      </View>
    </>
  );
}

function profileForm(fields: Record<string, string>, photo: ImagePickerAsset) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  if (photo.file) {
    body.append("photo", photo.file);
    return body;
  }
  const mime = photo.mimeType || "image/jpeg";
  const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  body.append("photo", {
    uri: photo.uri,
    name: photo.fileName || `profile.${extension}`,
    type: mime,
  } as unknown as Blob);
  return body;
}

function ReadOnly({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.readOnly}>
        <Text style={styles.readOnlyText}>{value}</Text>
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 16 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 28 },
  card: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12 },
  lead: { color: colors.steel, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  kicker: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase" },
  sectionLabel: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16, marginTop: 4 },
  company: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  meta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  hero: { flexDirection: "row", alignItems: "center", gap: 14 },
  heroText: { flex: 1, minWidth: 0, gap: 4 },
  heroName: { color: colors.navy, fontFamily: fonts.bold, fontSize: 20, lineHeight: 26 },
  avatarPress: { width: 96, height: 96 },
  photo: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.muted, borderWidth: 3, borderColor: colors.lime },
  photoFallback: { alignItems: "center", justifyContent: "center" },
  initials: { color: colors.navy, fontFamily: fonts.bold, fontSize: 32 },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.white,
  },
  photoAction: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 15 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: { borderRadius: 999, backgroundColor: colors.lime, paddingHorizontal: 10, paddingVertical: 4 },
  chipMuted: { backgroundColor: colors.muted },
  chipText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 11 },
  role: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  hint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  field: { gap: 6 },
  fieldLabel: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  readOnly: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.muted,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  readOnlyText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14 },
  saved: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  toastWrap: { position: "absolute", left: 16, right: 16 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: colors.navyDeep,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  toastSuccess: { backgroundColor: "#F4F8E8", borderColor: colors.lime },
  toastError: { backgroundColor: "#FDF2F2", borderColor: "#E7B4B4" },
  toastText: { flex: 1, color: colors.navy, fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
});
