import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StudioCredit } from "@/components/studio-credit";
import { colors, fonts, radius } from "@/constants/theme";
import type { Company } from "@/lib/api";

type LegalSymbol = Extract<SymbolViewProps["name"], { ios?: string }>;
export type LegalSlug = "privacy" | "terms";

type Highlight = {
  icon: LegalSymbol;
  title: string;
  detail: string;
};

type Section = {
  number: string;
  title: string;
  body: string;
  bullets?: string[];
};

type LegalConfig = {
  kicker: string;
  title: string;
  subtitle: string;
  badgeIcon: LegalSymbol;
  badgeLabel: string;
  highlights: Highlight[];
  sections: Section[];
  footerTitle: string;
  footerBody: string;
  siblingHref: `/menu/${LegalSlug}`;
  siblingLabel: string;
};

const LEGAL_DOCS: Record<LegalSlug, LegalConfig> = {
  privacy: {
    kicker: "Legal & Data Protection",
    title: "Privacy Policy",
    subtitle: "How OM PVRD collects, uses, and protects your account and business information.",
    badgeIcon: { ios: "checkmark.shield.fill", android: "verified_user", web: "verified_user" },
    badgeLabel: "Never sold to third parties",
    highlights: [
      {
        icon: { ios: "person.text.rectangle", android: "badge", web: "badge" },
        title: "Purpose-built account data",
        detail: "Used strictly to unlock catalogue pricing, process quotations, track orders, and manage loyalty.",
      },
      {
        icon: { ios: "lock.shield", android: "lock", web: "lock" },
        title: "No third-party data sales",
        detail: "Your contact and business details are used only for OM PVRD operations and never sold or rented.",
      },
      {
        icon: { ios: "slider.horizontal.3", android: "tune", web: "tune" },
        title: "Direct profile control",
        detail: "Update your name, email, WhatsApp, and delivery address anytime from My Profile.",
      },
    ],
    sections: [
      {
        number: "01",
        title: "Information We Collect",
        body: "When you create or use an OM PVRD account, we store the details needed to serve your trade or consumer profile:",
        bullets: [
          "Identity & contact details: full name, mobile number, WhatsApp number, and optional email address.",
          "Location & delivery details: state, city, PIN code, and street address lines.",
          "Account & activity data: account tier (retailer, contractor, or consumer), saved favourites, quotation requests, messages, order records, and loyalty transactions.",
        ],
      },
      {
        number: "02",
        title: "How We Use Your Information",
        body: "Your information powers core catalogue workflows across the OM PVRD mobile app and website:",
        bullets: [
          "Showing pricing matched to your account type (Consumer, Contractor, or Trade rate).",
          "Preparing and discussing quotation requests with OM PVRD staff.",
          "Tracking sales orders, loyalty point earnings, milestones, and redemptions.",
          "Delivering product launch alerts, live offers, and account notifications.",
        ],
      },
      {
        number: "03",
        title: "Data Sharing & Storage",
        body: "We do not sell, trade, or rent your personal or business information to third parties. Your session credentials are stored securely on your device so you stay signed in across app visits, and account records are used solely by OM PVRD personnel for order and quotation support.",
      },
      {
        number: "04",
        title: "Managing Your Details",
        body: "You can review or update your profile fields and password anytime from the My Profile screen. For account assistance or data requests, reach out to our team using the Contact Us page.",
      },
    ],
    footerTitle: "Privacy questions or updates?",
    footerBody: "Reach the OM PVRD team directly if you need help updating or reviewing your account details.",
    siblingHref: "/menu/terms",
    siblingLabel: "Read Terms & Conditions",
  },
  terms: {
    kicker: "Catalogue & Trade Terms",
    title: "Terms & Conditions",
    subtitle: "Guidelines governing catalogue pricing, quotation requests, orders, and loyalty rewards.",
    badgeIcon: { ios: "doc.text.fill", android: "description", web: "description" },
    badgeLabel: "OM PVRD Account Terms",
    highlights: [
      {
        icon: { ios: "tag.fill", android: "local_offer", web: "local_offer" },
        title: "Tiered catalogue pricing",
        detail: "Trade and contractor rates apply to approved accounts; guests and consumers see Consumer / MRP rates.",
      },
      {
        icon: { ios: "doc.plaintext", android: "assignment", web: "assignment" },
        title: "Quotation confirmation",
        detail: "Quotations and staff-booked orders are subject to stock availability and final confirmation.",
      },
      {
        icon: { ios: "star.circle.fill", android: "stars", web: "stars" },
        title: "Loyalty floor & expiry",
        detail: "100 points equal ₹1. The first 10,000 points remain protected; expiry depends on account tier.",
      },
    ],
    sections: [
      {
        number: "01",
        title: "Catalogue, Stock & Pricing",
        body: "Product specifications, finishes, sizes, stock status, and prices displayed in the catalogue may change without prior notice.",
        bullets: [
          "Discounted trade and contractor prices apply only to approved Retailer and Contractor accounts.",
          "Promotional offers and seasonal schemes apply within their published validity windows and scopes.",
        ],
      },
      {
        number: "02",
        title: "Quotations & Sales Orders",
        body: "Adding items to your cart submits a quotation request rather than an automated checkout.",
        bullets: [
          "Each quotation remains open for discussion with OM PVRD until closed by you or our team.",
          "Availability, lead times, and final rates are confirmed during quotation review.",
          "Sales orders booked by OM PVRD staff on your behalf remain subject to confirmation.",
        ],
      },
      {
        number: "03",
        title: "Loyalty Points Program",
        body: "Loyalty rewards follow OM PVRD's published eligibility, protection, and expiry rules:",
        bullets: [
          "Redemption value: 100 loyalty points equal ₹1 on eligible balances.",
          "Protected balance: the first 10,000 points in your wallet are protected and cannot be redeemed.",
          "Expiry windows: points expire after 90 days for Retailers, 180 days for Contractors, and 365 days for Consumers.",
          "Returns: returning eligible items deducts 1.5× the loyalty points earned on the returned line.",
        ],
      },
      {
        number: "04",
        title: "Account Responsibilities",
        body: "You agree to provide accurate contact and business details when registering. OM PVRD reserves the right to review account tier eligibility, pause inactive or unverified accounts, and update these terms as business operations evolve.",
      },
    ],
    footerTitle: "Need clarification on trade terms?",
    footerBody: "Contact the OM PVRD showroom team for questions about dealer pricing, quotes, or loyalty rules.",
    siblingHref: "/menu/privacy",
    siblingLabel: "Read Privacy Policy",
  },
};

export function LegalDocument({
  slug,
  company,
}: {
  slug: LegalSlug;
  company?: Company;
}) {
  const insets = useSafeAreaInsets();
  const doc = LEGAL_DOCS[slug];
  const companyName = company?.companyName?.trim() || "OM PVRD";
  const website = company?.website?.trim() || "https://ompvrd.com";
  const email = company?.email?.trim();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroCard}>
        <Text style={styles.heroKicker}>{doc.kicker}</Text>
        <Text style={styles.heroTitle}>{doc.title}</Text>
        <Text style={styles.heroSub}>{doc.subtitle}</Text>
        <View style={styles.heroMetaRow}>
          <View style={styles.heroBadge}>
            <SymbolView name={doc.badgeIcon} tintColor={colors.navyDeep} size={13} />
            <Text style={styles.heroBadgeText}>{doc.badgeLabel}</Text>
          </View>
          <View style={styles.heroOrgPill}>
            <Text style={styles.heroOrgText}>{companyName}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardKicker}>At a glance</Text>
        <View style={styles.highlightList}>
          {doc.highlights.map((item) => (
            <View key={item.title} style={styles.highlightRow}>
              <View style={styles.highlightIconWrap}>
                <SymbolView name={item.icon} tintColor={colors.navy} size={16} />
              </View>
              <View style={styles.highlightText}>
                <Text style={styles.highlightTitle}>{item.title}</Text>
                <Text style={styles.highlightDetail}>{item.detail}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>

      {doc.sections.map((section) => (
        <View key={section.number} style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.numBadge}>
              <Text style={styles.numText}>{section.number}</Text>
            </View>
            <Text style={styles.sectionTitle}>{section.title}</Text>
          </View>
          <Text style={styles.sectionBody}>{section.body}</Text>
          {section.bullets?.length ? (
            <View style={styles.bulletList}>
              {section.bullets.map((bullet) => (
                <View key={bullet} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.bulletText}>{bullet}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ))}

      <View style={styles.footerCard}>
        <Text style={styles.footerTitle}>{doc.footerTitle}</Text>
        <Text style={styles.footerBody}>{doc.footerBody}</Text>
        <View style={styles.footerActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/menu/contact")}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          >
            <SymbolView name={{ ios: "phone.fill", android: "call", web: "call" }} tintColor={colors.white} size={14} />
            <Text style={styles.primaryBtnText}>Contact {companyName}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace(doc.siblingHref)}
            style={({ pressed }) => [styles.outlineBtn, pressed && styles.outlineBtnPressed]}
          >
            <Text style={styles.outlineBtnText}>{doc.siblingLabel}</Text>
          </Pressable>
        </View>
        {email || website ? (
          <View style={styles.linkRow}>
            {email ? (
              <Pressable onPress={() => void Linking.openURL(`mailto:${email}`).catch(() => undefined)}>
                <Text style={styles.inlineLink}>{email}</Text>
              </Pressable>
            ) : null}
            {website ? (
              <Pressable
                onPress={() =>
                  void Linking.openURL(website.startsWith("http") ? website : `https://${website}`).catch(() => undefined)
                }
              >
                <Text style={styles.inlineLink}>{website.replace(/^https?:\/\//, "")}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      <StudioCredit />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 14 },
  heroCard: {
    backgroundColor: colors.navy,
    borderRadius: radius + 2,
    padding: 18,
    gap: 8,
  },
  heroKicker: {
    color: "rgba(255,255,255,0.68)",
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  heroTitle: { color: colors.white, fontFamily: fonts.bold, fontSize: 25, lineHeight: 31 },
  heroSub: { color: "rgba(255,255,255,0.8)", fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  heroMetaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 6 },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroBadgeText: { color: colors.navyDeep, fontFamily: fonts.semibold, fontSize: 11.5 },
  heroOrgPill: {
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroOrgText: { color: colors.white, fontFamily: fonts.medium, fontSize: 11.5 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  cardKicker: {
    color: colors.steel,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  highlightList: { gap: 12 },
  highlightRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  highlightIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  highlightText: { flex: 1, minWidth: 0, gap: 2 },
  highlightTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14.5 },
  highlightDetail: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  numBadge: {
    backgroundColor: colors.muted,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  numText: { color: colors.navy, fontFamily: fonts.bold, fontSize: 12 },
  sectionTitle: { flex: 1, color: colors.navy, fontFamily: fonts.semibold, fontSize: 16.5 },
  sectionBody: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, lineHeight: 21 },
  bulletList: { gap: 8, marginTop: 2 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.limePressed,
    marginTop: 7,
  },
  bulletText: { flex: 1, color: colors.navy, fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 20 },
  footerCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 8,
  },
  footerTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  footerBody: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  footerActions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.navy,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  primaryBtnPressed: { backgroundColor: colors.navyDeep },
  primaryBtnText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 13.5 },
  outlineBtn: {
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  outlineBtnPressed: { backgroundColor: colors.muted },
  outlineBtnText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 13.5 },
  linkRow: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 4 },
  inlineLink: { color: colors.steel, fontFamily: fonts.medium, fontSize: 12.5, textDecorationLine: "underline" },
});
