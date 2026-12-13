import { useQuery } from "@tanstack/react-query";
import { Stack, useLocalSearchParams } from "expo-router";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LegalDocument } from "@/components/legal-document";
import { LoyaltyView } from "@/components/loyalty-view";
import { Message, ScreenLoader } from "@/components/ui";
import { colors, fonts, radius } from "@/constants/theme";
import { api, type Company, type LoyaltySummary } from "@/lib/api";
import { useSession } from "@/lib/session";

const FALLBACK_COMPANY = {
  companyName: "OM PVRD",
  tagline: "Premium Hardware Fittings",
  phone: "070047 27925",
  address: "K D N SINGH GALI, Bye Pass Rd, Chas, Bokaro Steel City, Jharkhand 827013",
  email: "",
  website: "https://ompvrd.com",
} as const;

const SCREEN_TITLES: Record<string, string> = {
  contact: "Contact Us",
  orders: "My Orders",
  loyalty: "My Loyalty Points",
  privacy: "Privacy Policy",
  terms: "Terms & Conditions",
};

function dialablePhone(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

export default function MenuStaticScreen() {
  const insets = useSafeAreaInsets();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { token, adminToken, userType } = useSession();
  const screenTitle = SCREEN_TITLES[slug ?? ""] ?? "OM PVRD";

  const orders = useQuery({
    queryKey: ["account-orders", token],
    enabled: slug === "orders" && Boolean(token),
    queryFn: () =>
      api<{ data: { id: string; reference: string; status: string; isEdited: boolean; createdAt: string }[] }>(
        "/api/v1/account/orders",
      ),
  });

  const loyalty = useQuery({
    queryKey: ["account-loyalty", token],
    enabled: slug === "loyalty" && Boolean(token),
    queryFn: () => api<{ data: LoyaltySummary }>("/api/v1/account/loyalty"),
  });

  const company = useQuery({
    queryKey: ["company"],
    enabled: slug === "contact" || slug === "privacy" || slug === "terms",
    queryFn: () => api<{ data: Company }>("/api/v1/company"),
    staleTime: 5 * 60_000,
  });

  if (slug === "privacy" || slug === "terms") {
    return (
      <>
        <Stack.Screen options={{ title: screenTitle }} />
        <LegalDocument slug={slug} company={company.data?.data} />
      </>
    );
  }

  if (slug === "loyalty") {
    return (
      <>
        <Stack.Screen options={{ title: screenTitle }} />
        <LoyaltyView
          signedIn={Boolean(token)}
          adminSession={Boolean(adminToken) && !token}
          userType={userType}
          data={loyalty.data?.data}
          isLoading={loyalty.isLoading}
          isError={loyalty.isError}
          errorMessage={loyalty.error?.message}
          isRefetching={loyalty.isRefetching}
          onRefresh={() => void loyalty.refetch()}
        />
      </>
    );
  }

  if (slug === "contact") {
    const info = company.data?.data;
    const phone = info?.phone?.trim() || FALLBACK_COMPANY.phone;
    const address = info?.address?.trim() || FALLBACK_COMPANY.address;
    const email = info?.email?.trim() || FALLBACK_COMPANY.email;
    const website = info?.website?.trim() || FALLBACK_COMPANY.website;
    const name = info?.companyName?.trim() || FALLBACK_COMPANY.companyName;
    const tagline = info?.tagline?.trim() || FALLBACK_COMPANY.tagline;

    return (
      <>
        <Stack.Screen options={{ title: screenTitle }} />
        <ScrollView
          style={styles.screen}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 28, gap: 14 }}
        >
          <View>
            <Text style={styles.title}>Contact Us</Text>
            <Text style={styles.body}>Reach the OM PVRD team for catalogue support, trade pricing, and orders.</Text>
          </View>

          <View style={styles.heroCard}>
            <Text style={styles.heroKicker}>Showroom</Text>
            <Text style={styles.heroName}>{name}</Text>
            {tagline ? <Text style={styles.heroTagline}>{tagline}</Text> : null}
          </View>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Call ${phone}`}
            style={styles.contactCard}
            onPress={() => void Linking.openURL(`tel:${dialablePhone(phone)}`)}
          >
            <Text style={styles.contactLabel}>Phone</Text>
            <Text style={styles.contactValue}>{phone}</Text>
            <Text style={styles.contactHint}>Tap to call</Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Open address in maps"
            style={styles.contactCard}
            onPress={() =>
              void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`)
            }
          >
            <Text style={styles.contactLabel}>Address</Text>
            <Text style={styles.contactValue}>{address}</Text>
            <Text style={styles.contactHint}>Open in Maps</Text>
          </Pressable>

          {email ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Email ${email}`}
              style={styles.contactCard}
              onPress={() => void Linking.openURL(`mailto:${email}`)}
            >
              <Text style={styles.contactLabel}>Email</Text>
              <Text style={styles.contactValue}>{email}</Text>
              <Text style={styles.contactHint}>Send email</Text>
            </Pressable>
          ) : null}

          {website ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Visit ${website}`}
              style={styles.contactCard}
              onPress={() => void Linking.openURL(website.startsWith("http") ? website : `https://${website}`)}
            >
              <Text style={styles.contactLabel}>Website</Text>
              <Text style={styles.contactValue}>{website.replace(/^https?:\/\//, "")}</Text>
              <Text style={styles.contactHint}>Visit site</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </>
    );
  }

  if (slug === "orders") {
    if (!token) {
      return (
        <>
          <Stack.Screen options={{ title: screenTitle }} />
          <Message text={adminToken ? "Customer orders stay on a customer account. Sales orders booked in the app are under Admin tools." : "Sign in to view orders."} />
        </>
      );
    }
    if (orders.isLoading) {
      return (
        <>
          <Stack.Screen options={{ title: screenTitle }} />
          <ScreenLoader />
        </>
      );
    }
    if (orders.isError) {
      return (
        <>
          <Stack.Screen options={{ title: screenTitle }} />
          <Message text={orders.error.message} onRetry={() => orders.refetch()} />
        </>
      );
    }
    const rows = orders.data?.data ?? [];
    return (
      <>
        <Stack.Screen options={{ title: screenTitle }} />
        <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 10 }}>
          <Text style={styles.title}>My Orders</Text>
          {rows.length === 0 ? <Text style={styles.body}>No orders yet.</Text> : null}
          {rows.map((order) => (
            <View key={order.id} style={styles.card}>
              <Text style={styles.cardTitle}>
                {order.reference}
                {order.isEdited ? " · EDITED" : ""}
              </Text>
              <Text style={styles.cardMeta}>
                {order.status} · {new Date(order.createdAt).toLocaleString()}
              </Text>
            </View>
          ))}
        </ScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: screenTitle }} />
      <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24 }}>
        <Text style={styles.title}>OM PVRD</Text>
        <Text style={styles.body}>Content coming soon.</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24, marginBottom: 8 },
  body: { color: colors.steel, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  heroCard: {
    backgroundColor: colors.navy,
    borderRadius: radius,
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  heroKicker: {
    color: "rgba(255,255,255,0.65)",
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  heroName: { color: colors.white, fontFamily: fonts.semibold, fontSize: 20 },
  heroTagline: { color: "rgba(255,255,255,0.72)", fontFamily: fonts.regular, fontSize: 14, marginTop: 4 },
  contactCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  contactLabel: {
    color: colors.steel,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    marginBottom: 6,
  },
  contactValue: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16, lineHeight: 23 },
  contactHint: { color: colors.limePressed, fontFamily: fonts.medium, fontSize: 12, marginTop: 8 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  cardTitle: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
  cardMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12, marginTop: 4 },
});
