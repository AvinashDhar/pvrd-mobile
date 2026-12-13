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
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devCode, setDevCode] = useState("");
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

  async function requestOtp() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ data: { mobileHint: string; devCode?: string } }>("/api/v1/auth/admin-otp/request", {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });
      setOtpSent(true);
      setDevCode(result.data.devCode ?? "");
      if (result.data.devCode) setOtp(result.data.devCode);
    } catch (caught) {
      const failure = caught instanceof ApiError ? caught : new ApiError("OTP request failed.", 0);
      setError(failure.message);
      setField(failure.field ?? "");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ data: { token: string; admin: { name: string } } }>("/api/v1/auth/admin-otp/verify", {
        method: "POST",
        body: JSON.stringify({ identifier, code: otp }),
      });
      await setAdminSession(result.data.token);
      router.replace("/admin");
    } catch (caught) {
      const failure = caught instanceof ApiError ? caught : new ApiError("OTP verification failed.", 0);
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
        <Text style={styles.notice}>
          Daily OTP verification (24-hour session). SMS delivery needs a third-party gateway; local builds show a
          development code when SMS is not configured.
        </Text>
        <Field
          label="Admin email or mobile"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          error={field === "identifier" ? error : undefined}
        />
        {otpSent ? (
          <Field label="6-digit OTP" value={otp} onChangeText={setOtp} keyboardType="number-pad" error={field === "code" ? error : undefined} />
        ) : null}
        {devCode ? <Text style={styles.dev}>Dev OTP: {devCode}</Text> : null}
        {error && field !== "identifier" && field !== "code" ? <Text style={styles.error}>{error}</Text> : null}
        {!otpSent ? (
          <Button label="Send OTP" onPress={requestOtp} busy={busy} />
        ) : (
          <Button label="Verify & continue" onPress={verifyOtp} busy={busy} />
        )}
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
  dev: { color: colors.steel, fontFamily: fonts.medium, fontSize: 14 },
});
