import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Message, ScreenLoader } from "@/components/ui";
import { colors, fonts, radius } from "@/constants/theme";
import type { LoyaltySummary, LoyaltyTransaction } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/money";
import type { AccountUserType } from "@/lib/session";

const PROTECTED_FLOOR = 10_000;
const POINTS_PER_RUPEE = 100;

type LoyaltySymbol = Extract<SymbolViewProps["name"], { ios?: string }>;
type TxFilter = "all" | "earned" | "redeemed" | "other";

const EXPIRY_DAYS: Record<AccountUserType, number> = {
  retailer: 90,
  contractor: 180,
  consumer: 365,
};

type TxPresentation = {
  label: string;
  category: Exclude<TxFilter, "all">;
  icon: LoyaltySymbol;
  badgeBg: string;
  iconColor: string;
  amountColor: string;
};

const TX_META: Record<string, TxPresentation> = {
  earn: {
    label: "Points Earned",
    category: "earned",
    icon: { ios: "arrow.down.left", android: "south_west", web: "south_west" },
    badgeBg: "#E7F3D0",
    iconColor: "#3B5C12",
    amountColor: "#078A4C",
  },
  bonus: {
    label: "Milestone Bonus",
    category: "earned",
    icon: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
    badgeBg: "#E7F3D0",
    iconColor: "#3B5C12",
    amountColor: "#078A4C",
  },
  redeem: {
    label: "Points Redeemed",
    category: "redeemed",
    icon: { ios: "arrow.up.right", android: "north_east", web: "north_east" },
    badgeBg: colors.muted,
    iconColor: colors.navy,
    amountColor: colors.navy,
  },
  expire: {
    label: "Points Expired",
    category: "other",
    icon: { ios: "clock.badge.exclamationmark", android: "schedule", web: "schedule" },
    badgeBg: "#FDECEC",
    iconColor: colors.danger,
    amountColor: colors.danger,
  },
  return_deduct: {
    label: "Return Deduction",
    category: "other",
    icon: { ios: "arrow.uturn.backward", android: "undo", web: "undo" },
    badgeBg: "#FDECEC",
    iconColor: colors.danger,
    amountColor: colors.danger,
  },
  referral_clawback: {
    label: "Referral Adjustment",
    category: "other",
    icon: { ios: "arrow.uturn.backward", android: "undo", web: "undo" },
    badgeBg: "#FDECEC",
    iconColor: colors.danger,
    amountColor: colors.danger,
  },
};

function presentTransaction(row: LoyaltyTransaction): TxPresentation {
  const mapped = TX_META[row.type];
  if (mapped) return mapped;
  const positive = row.points >= 0;
  return {
    label: row.type.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()) || "Loyalty Update",
    category: positive ? "earned" : "other",
    icon: positive
      ? { ios: "plus.circle", android: "add_circle_outline", web: "add_circle_outline" }
      : { ios: "minus.circle", android: "remove_circle_outline", web: "remove_circle_outline" },
    badgeBg: positive ? "#E7F3D0" : colors.muted,
    iconColor: positive ? "#3B5C12" : colors.navy,
    amountColor: positive ? "#078A4C" : colors.danger,
  };
}

function formatPoints(value: number) {
  return value.toLocaleString("en-IN");
}

function rupeeValueLabel(points: number) {
  const rupees = Math.floor(Math.abs(points) / POINTS_PER_RUPEE);
  return formatINR(rupees);
}

const RULES = [
  {
    title: "Conversion rate",
    detail: "Every 100 loyalty points equal ₹1 on eligible catalogue purchases.",
  },
  {
    title: "10,000 protected floor",
    detail: "The first 10,000 points remain protected in your wallet; points above that floor are redeemable.",
  },
  {
    title: "Account expiry windows",
    detail: "Points expire after 90 days for Retailers, 180 days for Contractors, and 365 days for Consumers.",
  },
  {
    title: "Milestones & returns",
    detail: "Retaining 1,00,000+ points unlocks milestone bonuses. Returns deduct 1.5× points earned on returned items.",
  },
] as const;

export function LoyaltyView({
  signedIn,
  adminSession = false,
  userType,
  data,
  isLoading,
  isError,
  errorMessage,
  isRefetching,
  onRefresh,
}: {
  signedIn: boolean;
  adminSession?: boolean;
  userType: AccountUserType | null;
  data: LoyaltySummary | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  isRefetching: boolean;
  onRefresh: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<TxFilter>("all");
  const [rulesOpen, setRulesOpen] = useState(false);

  const transactions = data?.transactions ?? [];
  const filteredTransactions = useMemo(() => {
    if (filter === "all") return transactions;
    return transactions.filter((row) => presentTransaction(row).category === filter);
  }, [filter, transactions]);

  if (!signedIn) {
    return (
      <View style={[styles.authWrap, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBadge}>
            <SymbolView name={{ ios: "star.circle.fill", android: "stars", web: "stars" }} tintColor={colors.navy} size={28} />
          </View>
          <Text style={styles.emptyTitle}>{adminSession ? "Loyalty stays on a customer account" : "Sign in to view loyalty points"}</Text>
          <Text style={styles.emptyBody}>
            {adminSession
              ? "This admin session shows catalogue prices and can book sales orders."
              : "Track points earned from eligible purchases, see your redeemable balance, and review your full history."}
          </Text>
          <View style={styles.emptyAction}>
            <Button
              label={adminSession ? "Admin tools" : "Sign in"}
              onPress={() => router.push(adminSession ? "/admin" : "/login")}
            />
          </View>
        </View>
      </View>
    );
  }

  if (isLoading) return <ScreenLoader />;
  if (isError) return <Message text={errorMessage || "Could not load loyalty points."} onRetry={onRefresh} />;

  const available = data?.available ?? 0;
  const redeemable = data?.redeemable ?? Math.max(0, available - PROTECTED_FLOOR);
  const protectedPts = data?.protected ?? Math.min(available, PROTECTED_FLOOR);
  const redeemed = data?.redeemed ?? 0;
  const expired = data?.expired ?? 0;
  const unlocked = available >= PROTECTED_FLOOR;
  const floorProgress = Math.min(1, Math.max(0, available / PROTECTED_FLOOR));
  const remainingToUnlock = Math.max(0, PROTECTED_FLOOR - available);
  const expiryDays = userType ? EXPIRY_DAYS[userType] : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor={colors.navy} />}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroKicker}>OM PVRD Loyalty Wallet</Text>
          {expiryDays ? (
            <View style={styles.tierPill}>
              <Text style={styles.tierPillText}>
                {userType?.toUpperCase()} · {expiryDays}d expiry
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.balanceRow}>
          <Text style={styles.balanceNum}>{formatPoints(available)}</Text>
          <Text style={styles.balanceUnit}>pts</Text>
        </View>

        <View style={styles.valueRow}>
          <View style={styles.valueBadge}>
            <Text style={styles.valueBadgeText}>Worth ≈ {rupeeValueLabel(available)}</Text>
          </View>
          <Text style={styles.rateHint}>100 pts = ₹1</Text>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>
              {unlocked ? "Redemption unlocked" : `${formatPoints(remainingToUnlock)} pts to unlock redemption`}
            </Text>
            <Text style={styles.progressPct}>{Math.round(floorProgress * 100)}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(floorProgress * 100)}%` }]} />
          </View>
          <Text style={styles.progressHint}>
            {unlocked
              ? `${formatPoints(redeemable)} pts ready to redeem (≈ ${rupeeValueLabel(redeemable)}) above the 10,000 protected floor.`
              : `First ${formatPoints(PROTECTED_FLOOR)} points stay protected in your wallet.`}
          </Text>
        </View>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricCell}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Redeemable</Text>
            <Text style={[styles.metricValue, redeemable > 0 && styles.metricHighlight]}>
              {formatPoints(redeemable)}
            </Text>
            <Text style={styles.metricSub}>≈ {rupeeValueLabel(redeemable)}</Text>
          </View>
        </View>
        <View style={styles.metricCell}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Protected floor</Text>
            <Text style={styles.metricValue}>{formatPoints(protectedPts)}</Text>
            <Text style={styles.metricSub}>of {formatPoints(PROTECTED_FLOOR)} min</Text>
          </View>
        </View>
        <View style={styles.metricCell}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Redeemed</Text>
            <Text style={styles.metricValue}>{formatPoints(redeemed)}</Text>
            <Text style={styles.metricSub}>≈ {rupeeValueLabel(redeemed)}</Text>
          </View>
        </View>
        <View style={styles.metricCell}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Expired</Text>
            <Text style={styles.metricValue}>{formatPoints(expired)}</Text>
            <Text style={styles.metricSub}>Lifetime expired</Text>
          </View>
        </View>
      </View>

      <View style={styles.rulesCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: rulesOpen }}
          onPress={() => setRulesOpen((prev) => !prev)}
          style={styles.rulesToggle}
        >
          <View style={styles.rulesToggleLeft}>
            <View style={styles.rulesIconWrap}>
              <SymbolView name={{ ios: "info.circle.fill", android: "info", web: "info" }} tintColor={colors.navy} size={17} />
            </View>
            <View>
              <Text style={styles.rulesTitle}>How loyalty points work</Text>
              <Text style={styles.rulesSub}>Conversion, protected floor & expiry rules</Text>
            </View>
          </View>
          <SymbolView
            name={
              rulesOpen
                ? { ios: "chevron.up", android: "expand_less", web: "expand_less" }
                : { ios: "chevron.down", android: "expand_more", web: "expand_more" }
            }
            tintColor={colors.steel}
            size={15}
          />
        </Pressable>

        {rulesOpen ? (
          <View style={styles.rulesList}>
            {RULES.map((rule) => (
              <View key={rule.title} style={styles.ruleItem}>
                <View style={styles.ruleDot} />
                <View style={styles.ruleBody}>
                  <Text style={styles.ruleItemTitle}>{rule.title}</Text>
                  <Text style={styles.ruleItemDetail}>{rule.detail}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.historySection}>
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Activity</Text>
          {transactions.length > 0 ? (
            <Text style={styles.historyCount}>
              {transactions.length} {transactions.length === 1 ? "entry" : "entries"}
            </Text>
          ) : null}
        </View>

        {transactions.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(
              [
                { id: "all", label: "All" },
                { id: "earned", label: "Earned" },
                { id: "redeemed", label: "Redeemed" },
                { id: "other", label: "Expired & Adjustments" },
              ] as const
            ).map((item) => {
              const active = filter === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => setFilter(item.id)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBadge}>
              <SymbolView name={{ ios: "star", android: "star_outline", web: "star_outline" }} tintColor={colors.navy} size={24} />
            </View>
            <Text style={styles.emptyTitle}>No loyalty activity yet</Text>
            <Text style={styles.emptyBody}>
              Eligible orders and referrals automatically credit loyalty points here.
            </Text>
            <View style={styles.emptyAction}>
              <Button label="Browse products" variant="outline" onPress={() => router.navigate("/(tabs)/products")} />
            </View>
          </View>
        ) : filteredTransactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No matching transactions</Text>
            <Text style={styles.emptyBody}>Try selecting another activity filter above.</Text>
          </View>
        ) : (
          <View style={styles.txList}>
            {filteredTransactions.map((row) => {
              const meta = presentTransaction(row);
              const signed = `${row.points >= 0 ? "+" : "-"}${formatPoints(Math.abs(row.points))}`;
              const dateLabel = formatDate(row.createdAt);
              const expiryLabel = row.expiresAt && row.points > 0 ? formatDate(row.expiresAt) : "";

              return (
                <View key={row.id} style={styles.txCard}>
                  <View style={[styles.txIconWrap, { backgroundColor: meta.badgeBg }]}>
                    <SymbolView name={meta.icon} tintColor={meta.iconColor} size={16} />
                  </View>
                  <View style={styles.txBody}>
                    <Text style={styles.txTitle}>{meta.label}</Text>
                    <Text style={styles.txNote} numberOfLines={2}>
                      {row.note?.trim() || "Loyalty wallet transaction"}
                    </Text>
                    <View style={styles.txMetaRow}>
                      {dateLabel ? <Text style={styles.txMeta}>{dateLabel}</Text> : null}
                      {expiryLabel ? <Text style={styles.txExpiry}>· Expires {expiryLabel}</Text> : null}
                    </View>
                  </View>
                  <View style={styles.txAmountCol}>
                    <Text style={[styles.txPoints, { color: meta.amountColor }]}>{signed}</Text>
                    <Text style={styles.txPtsLabel}>pts</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, gap: 16 },
  authWrap: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16, paddingTop: 16 },
  heroCard: {
    backgroundColor: colors.navyDeep,
    borderRadius: radius + 4,
    padding: 18,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heroKicker: {
    color: "rgba(255,255,255,0.7)",
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  tierPill: {
    backgroundColor: "rgba(255,255,255,0.14)",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  tierPillText: {
    color: colors.white,
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    letterSpacing: 0.4,
  },
  balanceRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  balanceNum: { color: colors.white, fontFamily: fonts.bold, fontSize: 36, lineHeight: 42 },
  balanceUnit: { color: colors.lime, fontFamily: fonts.semibold, fontSize: 16 },
  valueRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  valueBadge: {
    backgroundColor: colors.lime,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  valueBadgeText: { color: colors.navyDeep, fontFamily: fonts.semibold, fontSize: 12 },
  rateHint: { color: "rgba(255,255,255,0.72)", fontFamily: fonts.medium, fontSize: 12.5 },
  progressSection: {
    marginTop: 4,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  progressHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  progressLabel: { flex: 1, color: colors.white, fontFamily: fonts.semibold, fontSize: 12.5 },
  progressPct: { color: colors.lime, fontFamily: fonts.bold, fontSize: 12.5 },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.lime,
  },
  progressHint: { color: "rgba(255,255,255,0.72)", fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  metricsGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -5 },
  metricCell: { width: "50%", paddingHorizontal: 5, marginBottom: 10 },
  metricCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 4,
  },
  metricLabel: {
    color: colors.steel,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  metricValue: { color: colors.navy, fontFamily: fonts.bold, fontSize: 20 },
  metricHighlight: { color: "#078A4C" },
  metricSub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  rulesCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  rulesToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: 14,
  },
  rulesToggleLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  rulesIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  rulesTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14.5 },
  rulesSub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12.5, marginTop: 1 },
  rulesList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    padding: 14,
    gap: 12,
    backgroundColor: "#FAFBFD",
  },
  ruleItem: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  ruleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.limePressed,
    marginTop: 7,
  },
  ruleBody: { flex: 1, gap: 2 },
  ruleItemTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 13.5 },
  ruleItemDetail: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19 },
  historySection: { gap: 10 },
  historyHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  historyTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  historyCount: { color: colors.steel, fontFamily: fonts.medium, fontSize: 13 },
  filterRow: { gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.steel, fontFamily: fonts.semibold, fontSize: 12.5 },
  filterTextActive: { color: colors.white },
  txList: { gap: 10 },
  txCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  txIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  txBody: { flex: 1, minWidth: 0, gap: 3 },
  txTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14.5 },
  txNote: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  txMetaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 },
  txMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 11.5 },
  txExpiry: { color: colors.steel, fontFamily: fonts.medium, fontSize: 11.5 },
  txAmountCol: { alignItems: "flex-end", minWidth: 56 },
  txPoints: { fontFamily: fonts.bold, fontSize: 16 },
  txPtsLabel: { color: colors.steel, fontFamily: fonts.medium, fontSize: 11 },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius + 2,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
  },
  emptyIconBadge: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18, textAlign: "center" },
  emptyBody: {
    color: colors.steel,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 6,
  },
  emptyAction: { width: "100%", marginTop: 18 },
});
