import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Message, ScreenLoader } from "@/components/ui";
import { FeedPostCard } from "@/components/feed-post-card";
import { colors, fonts, radius } from "@/constants/theme";
import { api, type FeedPost, type FeedPosts, type Notification, type Offer } from "@/lib/api";
import { formatDate } from "@/lib/money";
import { useSession } from "@/lib/session";

type FilterTab = "all" | "offers" | "notifications";
type FeedSymbol = Extract<SymbolViewProps["name"], { ios?: string }>;

function notificationTypeMeta(type?: string): { label: string; icon: FeedSymbol } {
  if (type === "product_launch") {
    return {
      label: "New launch",
      icon: { ios: "sparkles", android: "new_releases", web: "new_releases" },
    };
  }
  if (type === "offer") {
    return {
      label: "Offer",
      icon: { ios: "tag.fill", android: "local_offer", web: "local_offer" },
    };
  }
  return {
    label: "Update",
    icon: { ios: "megaphone.fill", android: "campaign", web: "campaign" },
  };
}

function offerDateRange(offer: Offer) {
  const start = formatDate(offer.startAt);
  const end = formatDate(offer.endAt);
  if (start && end) return `${start} – ${end}`;
  if (end) return `Valid until ${end}`;
  if (start) return `From ${start}`;
  return "";
}

export default function NewsFeedScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ filter?: string }>();
  const { token, adminToken } = useSession();
  const client = useQueryClient();
  const [filter, setFilter] = useState<FilterTab>(() =>
    params.filter === "offers" || params.filter === "notifications" ? params.filter : "all",
  );
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    if (params.filter === "all" || params.filter === "offers" || params.filter === "notifications") {
      setFilter(params.filter);
    }
  }, [params.filter]);

  const offers = useQuery({
    queryKey: ["offers"],
    queryFn: () => api<{ data: Offer[] }>("/api/v1/offers"),
  });

  const posts = useQuery({
    queryKey: ["feed-posts", token],
    queryFn: () => api<FeedPosts>("/api/v1/posts"),
  });

  const feed = useQuery({
    queryKey: ["notifications-feed", token],
    enabled: Boolean(token),
    queryFn: () => api<{ unread?: number; data: Notification[] }>("/api/v1/notifications"),
  });

  const markRead = useMutation({
    mutationFn: (payload: { id?: string; all?: boolean }) =>
      api<{ unread?: number; data: Notification[] }>("/api/v1/notifications", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (result) => {
      client.setQueryData(["notifications-feed", token], result);
    },
  });

  const liveOffers = offers.data?.data ?? [];
  const feedPosts = posts.data?.data ?? [];
  const companyName = posts.data?.companyName?.trim() || "OM PVRD";
  const notifications = feed.data?.data ?? [];
  const unreadCount = useMemo(
    () => feed.data?.unread ?? notifications.filter((item) => item.read === false).length,
    [feed.data?.unread, notifications],
  );
  const effectiveUnreadOnly = unreadOnly && unreadCount > 0;
  const visibleNotifications = useMemo(
    () => (effectiveUnreadOnly ? notifications.filter((item) => item.read === false) : notifications),
    [notifications, effectiveUnreadOnly],
  );

  const isLoading = (offers.isLoading || posts.isLoading) && (!token || feed.isLoading);
  const isRefreshing = offers.isRefetching || posts.isRefetching || feed.isRefetching;

  function refreshAll() {
    void offers.refetch();
    void posts.refetch();
    if (token) void feed.refetch();
  }

  function openPost(post: FeedPost) {
    const cta = post.cta;
    if (!cta) return;
    if (cta.kind === "product" && cta.productId) {
      router.push(`/product/${cta.productId}`);
      return;
    }
    if (cta.kind === "offer") {
      router.navigate("/(tabs)/products");
      return;
    }
    if (cta.href) {
      const joiner = cta.href.includes("?") ? "&" : "?";
      void WebBrowser.openBrowserAsync(`${cta.href}${joiner}t=${Date.now()}`).catch(() => undefined);
    }
  }

  function handleOpenNotification(item: Notification) {
    if (token && item.read === false) {
      markRead.mutate({ id: item.id });
    }
    if (item.productId) {
      router.push(`/product/${item.productId}`);
      return;
    }
    if (item.redirectUrl) {
      if (item.redirectUrl.startsWith("/")) {
        router.push(item.redirectUrl as never);
      } else {
        void Linking.openURL(item.redirectUrl).catch(() => undefined);
      }
    }
  }

  if (isLoading) return <ScreenLoader />;

  const showOffers = filter === "all" || filter === "offers";
  const showNotifications = filter === "all" || filter === "notifications";

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refreshAll} tintColor={colors.navy} />}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.kicker}>Updates</Text>
          <Text style={styles.title}>News Feed</Text>
          <Text style={styles.sub}>Posts, offers, and announcements from {companyName}.</Text>
        </View>
        {token && unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            disabled={markRead.isPending}
            onPress={() => markRead.mutate({ all: true })}
            style={({ pressed }) => [styles.markReadBtn, pressed && styles.markReadPressed]}
          >
            <SymbolView
              name={{ ios: "checkmark.circle", android: "done_all", web: "done_all" }}
              tintColor={colors.navy}
              size={14}
            />
            <Text style={styles.markReadText}>Mark read ({unreadCount})</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {(
          [
            { id: "all", label: "All", dot: false },
            { id: "offers", label: `Offers (${liveOffers.length})`, dot: false },
            {
              id: "notifications",
              label: token ? `Notifications (${notifications.length})` : "Notifications",
              dot: Boolean(token && unreadCount > 0),
            },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="button"
              onPress={() => setFilter(tab.id)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              {tab.dot ? <View style={[styles.filterDot, active && styles.filterDotActive]} /> : null}
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filter === "all" ? (
        <View style={styles.postList}>
          {posts.isError ? (
            <Message text={posts.error.message} onRetry={() => posts.refetch()} />
          ) : feedPosts.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No posts yet</Text>
              <Text style={styles.emptyBody}>Company updates will show up here.</Text>
            </View>
          ) : (
            feedPosts.map((post) => (
              <FeedPostCard
                key={post.id}
                post={post}
                companyName={companyName}
                logoUrl={posts.data?.logoUrl ?? null}
                onOpen={openPost}
              />
            ))
          )}
        </View>
      ) : null}

      {showOffers ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Live offers</Text>
            {liveOffers.length > 0 ? (
              <Pressable onPress={() => router.navigate("/(tabs)/products")}>
                <Text style={styles.sectionLink}>Shop all ›</Text>
              </Pressable>
            ) : null}
          </View>

          {offers.isError ? (
            <Message text={offers.error.message} onRetry={() => offers.refetch()} />
          ) : liveOffers.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBadge}>
                <SymbolView
                  name={{ ios: "tag", android: "local_offer", web: "local_offer" }}
                  tintColor={colors.navy}
                  size={22}
                />
              </View>
              <Text style={styles.emptyTitle}>No live offers right now</Text>
              <Text style={styles.emptyBody}>Check back soon for seasonal schemes and category promotions.</Text>
            </View>
          ) : (
            <View style={styles.cardList}>
              {liveOffers.map((offer) => {
                const dates = offerDateRange(offer);
                return (
                  <Pressable
                    key={offer.id}
                    accessibilityRole="button"
                    onPress={() => router.navigate("/(tabs)/products")}
                    style={({ pressed }) => [styles.offerCard, pressed && styles.cardPressed]}
                  >
                    <View style={styles.offerAccent} />
                    <View style={styles.offerBody}>
                      <View style={styles.offerTop}>
                        <View style={styles.offerBadge}>
                          <SymbolView
                            name={{ ios: "tag.fill", android: "local_offer", web: "local_offer" }}
                            tintColor={colors.navyDeep}
                            size={11}
                          />
                          <Text style={styles.offerBadgeText}>{offer.type || "Offer"}</Text>
                        </View>
                        {dates ? <Text style={styles.dateText}>{dates}</Text> : null}
                      </View>
                      <Text style={styles.offerTitle}>{offer.name}</Text>
                      {offer.scope ? <Text style={styles.offerScope}>{offer.scope}</Text> : null}
                    </View>
                    <SymbolView
                      name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
                      tintColor={colors.steel}
                      size={14}
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {showNotifications ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Notifications & announcements</Text>
            <View style={styles.sectionBadges}>
              {token && unreadCount > 0 && unreadCount < notifications.length ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setUnreadOnly((prev) => !prev)}
                  style={[styles.unreadToggle, unreadOnly && styles.unreadToggleActive]}
                >
                  <Text style={[styles.unreadToggleText, unreadOnly && styles.unreadToggleTextActive]}>
                    Unread only
                  </Text>
                </Pressable>
              ) : null}
              {token && unreadCount > 0 ? (
                <View style={styles.unreadPill}>
                  <Text style={styles.unreadPillText}>{unreadCount} new</Text>
                </View>
              ) : null}
            </View>
          </View>

          {!token && !adminToken ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBadge}>
                <SymbolView
                  name={{ ios: "bell.fill", android: "notifications", web: "notifications" }}
                  tintColor={colors.navy}
                  size={24}
                />
              </View>
              <Text style={styles.emptyTitle}>Sign in for personalised notifications</Text>
              <Text style={styles.emptyBody}>
                Receive updates on new product launches, quotation replies, and account announcements.
              </Text>
              <View style={styles.emptyBtnWrap}>
                <Button label="Sign in" onPress={() => router.push("/login")} />
              </View>
            </View>
          ) : !token && adminToken ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Admin session</Text>
              <Text style={styles.emptyBody}>
                Personal notifications belong to a customer account. Catalogue prices stay visible while this admin session is on.
              </Text>
            </View>
          ) : feed.isError ? (
            <Message text={feed.error.message} onRetry={() => feed.refetch()} />
          ) : notifications.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBadge}>
                <SymbolView
                  name={{ ios: "bell", android: "notifications", web: "notifications" }}
                  tintColor={colors.navy}
                  size={24}
                />
              </View>
              <Text style={styles.emptyTitle}>You’re all caught up</Text>
              <Text style={styles.emptyBody}>New product launches and announcements from OM PVRD will appear here.</Text>
            </View>
          ) : visibleNotifications.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No unread notifications</Text>
              <Text style={styles.emptyBody}>Switch off “Unread only” to see earlier notifications.</Text>
              <View style={styles.emptyBtnWrap}>
                <Button label="Show all notifications" variant="outline" onPress={() => setUnreadOnly(false)} />
              </View>
            </View>
          ) : (
            <View style={styles.cardList}>
              {visibleNotifications.map((item) => {
                const unread = item.read === false;
                const meta = notificationTypeMeta(item.type);
                const dateLabel = formatDate(item.createdAt);
                const actionable = Boolean(item.productId || item.redirectUrl || unread);

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole={actionable ? "button" : "text"}
                    onPress={() => handleOpenNotification(item)}
                    style={({ pressed }) => [
                      styles.notifCard,
                      unread && styles.notifCardUnread,
                      pressed && actionable && styles.cardPressed,
                    ]}
                  >
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.notifImage} contentFit="cover" />
                    ) : (
                      <View style={[styles.notifIconWrap, unread && styles.notifIconWrapUnread]}>
                        <SymbolView name={meta.icon} tintColor={colors.navy} size={18} />
                      </View>
                    )}

                    <View style={styles.notifBody}>
                      <View style={styles.notifMetaRow}>
                        <View style={styles.notifTypePill}>
                          {unread ? <View style={styles.unreadDot} /> : null}
                          <Text style={styles.notifTypeText}>{meta.label}</Text>
                        </View>
                        {dateLabel ? <Text style={styles.dateText}>{dateLabel}</Text> : null}
                      </View>

                      <Text style={styles.notifTitle}>{item.title}</Text>
                      {item.message ? <Text style={styles.notifMessage}>{item.message}</Text> : null}

                      {item.productId ? (
                        <Text style={styles.notifLink}>View product ›</Text>
                      ) : item.redirectUrl ? (
                        <Text style={styles.notifLink}>Open link ›</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F0F2F5" },
  content: { paddingBottom: 28, gap: 16 },
  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
  },
  headerText: { flex: 1, minWidth: 0 },
  kicker: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.steel,
  },
  title: { fontFamily: fonts.bold, fontSize: 26, color: colors.navy, marginTop: 2 },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.steel, marginTop: 2 },
  markReadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  markReadPressed: { backgroundColor: colors.muted },
  markReadText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.navy },
  filterRow: { flexDirection: "row", gap: 8, paddingVertical: 1, paddingHorizontal: 16 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.limePressed },
  filterDotActive: { backgroundColor: colors.lime },
  filterChipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  filterChipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.steel },
  filterChipTextActive: { color: colors.white },
  section: { gap: 10, paddingHorizontal: 16 },
  postList: { gap: 8 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionBadges: { flexDirection: "row", alignItems: "center", gap: 6 },
  unreadToggle: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  unreadToggleActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  unreadToggleText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.navy },
  unreadToggleTextActive: { color: colors.white },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.navy },
  sectionLink: { fontFamily: fonts.semibold, fontSize: 13, color: colors.navy },
  unreadPill: {
    backgroundColor: "#E7F3D0",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  unreadPillText: { fontFamily: fonts.semibold, fontSize: 11, color: "#3B5C12" },
  cardList: { gap: 10 },
  offerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingRight: 14,
    paddingLeft: 0,
    overflow: "hidden",
  },
  offerAccent: {
    width: 4,
    alignSelf: "stretch",
    backgroundColor: colors.lime,
  },
  offerBody: { flex: 1, minWidth: 0, gap: 4 },
  offerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  offerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#E7F3D0",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  offerBadgeText: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    color: colors.navyDeep,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  offerTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.navy },
  offerScope: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: colors.steel },
  dateText: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.steel },
  notifCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  notifCardUnread: {
    borderColor: colors.navy,
    backgroundColor: "#FAFBFD",
  },
  cardPressed: { backgroundColor: colors.muted },
  notifImage: {
    width: 54,
    height: 54,
    borderRadius: 10,
    backgroundColor: colors.muted,
  },
  notifIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  notifIconWrapUnread: {
    backgroundColor: "#E7F3D0",
  },
  notifBody: { flex: 1, minWidth: 0, gap: 4 },
  notifMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  notifTypePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.limePressed,
  },
  notifTypeText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.steel,
  },
  notifTitle: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 21, color: colors.navy },
  notifMessage: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19, color: colors.steel },
  notifLink: { fontFamily: fonts.semibold, fontSize: 13, color: colors.navy, marginTop: 2 },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius + 2,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    alignItems: "center",
  },
  emptyIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.navy, textAlign: "center" },
  emptyBody: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.steel,
    textAlign: "center",
    marginTop: 5,
  },
  emptyBtnWrap: { width: "100%", marginTop: 16 },
});
