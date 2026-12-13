import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import { AccountBenefits } from "@/components/account-benefits";
import { FormScroll } from "@/components/form-scroll";
import { Button, Field } from "@/components/ui";
import { ApiError, api, type SessionPayload } from "@/lib/api";
import { useReturnFromAuth } from "@/lib/return-from-auth";
import { useSession } from "@/lib/session";

export default function LoginScreen() {
  const params = useLocalSearchParams<{ notice?: string; mode?: string }>();
  const adminMode = params.mode === "admin";
  const { signIn, setAdminSession } = useSession();
  const returnFromAuth = useReturnFromAuth();
  const client = useQueryClient();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [field, setField] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitCustomer() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ data: SessionPayload }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      await signIn(result.data.token, result.data.account?.name, result.data.account?.userType);
      await client.invalidateQueries();
      returnFromAuth();
    } catch (caught) {
      const failure = caught instanceof ApiError ? caught : new ApiError("Sign-in failed.", 0);
      setError(failure.message);
      setField(failure.field ?? "");
    } finally {
      setBusy(false);
    }
  }

  async function submitAdmin() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ data: { token: string; expiresAt: string; admin: { name: string } } }>("/api/v1/auth/admin/login", {
        method: "POST",
        body: JSON.stringify({ email: identifier, password }),
      });
      await setAdminSession(result.data.token, {
        name: result.data.admin.name,
        expiresAt: result.data.expiresAt,
      });
      await client.invalidateQueries();
      router.replace("/");
    } catch (caught) {
      const failure = caught instanceof ApiError ? caught : new ApiError("Admin sign-in failed.", 0);
      setError(failure.message);
      setField(failure.field ?? "");
    } finally {
      setBusy(false);
    }
  }

  if (adminMode) {
    return (
      <FormScroll style={styles.screen} contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Admin Login</Text>
        <Text style={styles.notice}>Use the same email and password as the website admin panel. The session lasts 24 hours.</Text>
        <Field
          label="Email"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoComplete="username"
          keyboardType="email-address"
          error={field === "email" ? error : undefined}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          error={field === "password" ? error : undefined}
        />
        {error && field !== "email" && field !== "password" ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Sign in" onPress={submitAdmin} busy={busy} />
        <Button label="Customer login" variant="outline" onPress={() => router.replace("/login")} />
      </FormScroll>
    );
  }

  return (
    <FormScroll style={styles.screen} contentContainerStyle={styles.content}>
      {params.notice === "pending" ? (
        <Text style={styles.notice}>This account is waiting for an administrator to approve it.</Text>
      ) : params.notice === "quotation" ? (
        <Text style={styles.notice}>Sign in to add products, request a quotation, and discuss it with OM PVRD.</Text>
      ) : (
        <AccountBenefits />
      )}
      <Field
        label="Mobile or email"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        error={field === "identifier" ? error : undefined}
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        error={field === "password" ? error : undefined}
      />
      {error && field !== "identifier" && field !== "password" ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Sign in" onPress={submitCustomer} busy={busy} />
      <Button label="Create an account" variant="outline" onPress={() => router.push("/signup")} />
      <View style={{ height: 8 }} />
      <Button label="Admin Login" variant="outline" onPress={() => router.push({ pathname: "/login", params: { mode: "admin" } })} />
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  heading: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  notice: { color: colors.navy, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  error: { color: colors.danger, fontFamily: fonts.regular, fontSize: 14 },
});
