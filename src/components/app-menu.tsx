import { Image } from "expo-image";
import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { api, type Account } from "@/lib/api";
import { useSession } from "@/lib/session";

type MenuSymbol = Extract<SymbolViewProps["name"], { ios?: string }>;

type MenuItem = {
  label: string;
  href: string;
  icon: MenuSymbol;
  auth?: boolean;
};

type MenuSection = {
  title: string;
  items: MenuItem[];
};

const SECTIONS: MenuSection[] = [
  {
    title: "Account",
    items: [
      { label: "My Profile", href: "/account", icon: { ios: "person.crop.circle", android: "account_circle", web: "account_circle" }, auth: true },
      { label: "My Quotations", href: "/quotes", icon: { ios: "doc.text", android: "description", web: "description" }, auth: true },
      { label: "My Loyalty Points", href: "/menu/loyalty", icon: { ios: "star.circle", android: "stars", web: "stars" }, auth: true },
      { label: "Favourites", href: "/favourites", icon: { ios: "heart", android: "favorite", web: "favorite" }, auth: true },
      { label: "Notifications", href: "/(tabs)/news?filter=notifications", icon: { ios: "bell", android: "notifications", web: "notifications" }, auth: true },
    ],
  },
  {
    title: "Explore & Support",
    items: [
      { label: "Download Catalogue", href: "/catalogues", icon: { ios: "book", android: "menu_book", web: "menu_book" } },
      { label: "Contact Us", href: "/menu/contact", icon: { ios: "phone", android: "call", web: "call" } },
    ],
  },
  {
    title: "Legal",
    items: [
      { label: "Privacy Policy", href: "/menu/privacy", icon: { ios: "shield", android: "shield", web: "shield" } },
      { label: "Terms & Conditions", href: "/menu/terms", icon: { ios: "doc.plaintext", android: "article", web: "article" } },
    ],
  },
];

const OPEN_MS = 300;
const CLOSE_MS = 240;

export function AppMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const drawerWidth = Math.min(windowWidth * 0.84, 328);
  const { token, adminToken, adminName, accountName, signOut, setAdminSession } = useSession();
  const client = useQueryClient();
  const [mounted, setMounted] = useState(open);
  const [signingOut, setSigningOut] = useState(false);

  const account = useQuery({
    queryKey: ["account", token],
    enabled: Boolean(token) && (open || mounted),
    queryFn: () => api<{ data: Account }>("/api/v1/account"),
    staleTime: 60_000,
  });

  const profile = account.data?.data;
  const displayName = profile?.name || accountName;
  const subtitle = profile?.email || profile?.mobile || (token ? "View profile" : null);
  const initial = (displayName?.trim().charAt(0) || "?").toUpperCase();

  const translateX = useSharedValue(-drawerWidth);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (open) {
      setMounted(true);
      translateX.value = -drawerWidth;
      backdropOpacity.value = 0;
      translateX.value = withTiming(0, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) });
      backdropOpacity.value = withTiming(1, { duration: OPEN_MS, easing: Easing.out(Easing.cubic) });
      return;
    }
    translateX.value = withTiming(-drawerWidth, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(setMounted)(false);
    });
    backdropOpacity.value = withTiming(0, { duration: CLOSE_MS, easing: Easing.in(Easing.cubic) });
  }, [open, drawerWidth, translateX, backdropOpacity]);

  const drawerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  function navigateTo(href: string, auth?: boolean) {
    onClose();
    if (!token && !adminToken && auth) {
      router.push("/login");
      return;
    }
    router.push(href as never);
  }

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await api("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
      await signOut();
      await client.invalidateQueries();
      onClose();
      router.push("/login");
    } finally {
      setSigningOut(false);
    }
  }

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <Animated.View style={[styles.backdrop, backdropStyle]} />
        </Pressable>

        <Animated.View
          style={[
            styles.sheet,
            drawerStyle,
            {
              width: drawerWidth,
            },
          ]}
        >
          <View style={[styles.profileHeader, { paddingTop: insets.top + 16 }]}>
            <View style={styles.profileRow}>
              {token ? (
                <Pressable style={styles.profilePress} onPress={() => navigateTo("/account", true)}>
                  {profile?.photoUrl ? (
                    <Image source={{ uri: profile.photoUrl }} style={styles.avatar} contentFit="cover" />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <Text style={styles.avatarInitial}>{initial}</Text>
                    </View>
                  )}
                  <View style={styles.profileText}>
                    <Text style={styles.profileName} numberOfLines={1}>
                      {displayName || "Your account"}
                    </Text>
                    {subtitle ? (
                      <Text style={styles.profileSub} numberOfLines={1}>
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              ) : adminToken ? (
                <Pressable style={styles.profilePress} onPress={() => navigateTo("/admin")}>
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarInitial}>{(adminName?.trim().charAt(0) || "A").toUpperCase()}</Text>
                  </View>
                  <View style={styles.profileText}>
                    <Text style={styles.profileName} numberOfLines={1}>
                      {adminName?.trim() || "Admin"}
                    </Text>
                    <Text style={styles.profileSub} numberOfLines={1}>
                      Admin session · prices visible
                    </Text>
                  </View>
                </Pressable>
              ) : (
                <View style={styles.profilePress}>
                  <Image source={require("@/assets/images/logo.png")} style={styles.guestLogo} contentFit="contain" />
                  <View style={styles.profileText}>
                    <Text style={styles.profileName}>Welcome</Text>
                    <Text style={styles.profileSub}>Sign in to sync favourites & quotations</Text>
                  </View>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close menu"
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.headerBtnPressed]}
              >
                <SymbolView
                  name={{ ios: "xmark", android: "close", web: "close" }}
                  tintColor={colors.white}
                  size={15}
                />
              </Pressable>
            </View>
          </View>

          <ScrollView style={styles.navScroll} contentContainerStyle={styles.nav} showsVerticalScrollIndicator={false}>
            {(adminToken
              ? [
                  {
                    title: "Admin",
                    items: [
                      {
                        label: "Admin tools",
                        href: "/admin",
                        icon: { ios: "wrench.and.screwdriver", android: "build", web: "build" } as MenuSymbol,
                      },
                    ],
                  },
                  ...SECTIONS,
                ]
              : SECTIONS
            ).map((section, sectionIndex) => (
              <View key={section.title} style={[styles.section, sectionIndex > 0 && styles.sectionGap]}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                <View style={styles.sectionCard}>
                  {section.items.map((item, itemIndex) => (
                    <Pressable
                      key={item.href}
                      accessibilityRole="button"
                      onPress={() => navigateTo(item.href, item.auth)}
                      style={({ pressed }) => [
                        styles.row,
                        itemIndex > 0 && styles.rowBorder,
                        pressed && styles.rowPressed,
                      ]}
                    >
                      <View style={styles.rowIconWrap}>
                        <SymbolView name={item.icon} tintColor={colors.navy} size={17} />
                      </View>
                      <Text style={styles.rowText} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <SymbolView
                        name={{ ios: "chevron.right", android: "chevron_right", web: "chevron_right" }}
                        tintColor={colors.steel}
                        size={13}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + 12, 16) }]}>
            {token ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Logout"
                disabled={signingOut}
                onPress={() => void handleLogout()}
                style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed, signingOut && styles.btnDisabled]}
              >
                {signingOut ? (
                  <ActivityIndicator color={colors.danger} size="small" />
                ) : (
                  <>
                    <SymbolView
                      name={{ ios: "rectangle.portrait.and.arrow.right", android: "logout", web: "logout" }}
                      tintColor={colors.danger}
                      size={17}
                    />
                    <Text style={styles.logoutText}>Logout</Text>
                  </>
                )}
              </Pressable>
            ) : adminToken ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="End admin session"
                onPress={() => {
                  Alert.alert("End admin session?", "Catalogue prices hide again until you sign in.", [
                    { text: "Keep session", style: "cancel" },
                    {
                      text: "End session",
                      style: "destructive",
                      onPress: () => {
                        void (async () => {
                          await setAdminSession(null);
                          await client.invalidateQueries();
                          onClose();
                          router.replace("/");
                        })();
                      },
                    },
                  ]);
                }}
                style={({ pressed }) => [styles.logoutBtn, pressed && styles.logoutBtnPressed]}
              >
                <Text style={styles.logoutText}>End admin session</Text>
              </Pressable>
            ) : (
              <View style={styles.authActions}>
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.signInBtn, pressed && styles.rowPressed]}
                  onPress={() => {
                    onClose();
                    router.push("/login");
                  }}
                >
                  <Text style={styles.signInText}>Sign in</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.signUpBtn, pressed && styles.signUpPressed]}
                  onPress={() => {
                    onClose();
                    router.push("/signup");
                  }}
                >
                  <Text style={styles.signUpText}>Sign up</Text>
                </Pressable>
              </View>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0, 0, 0, 0.45)" },
  sheet: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.background,
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 4, height: 0 },
    elevation: 16,
  },
  profileHeader: {
    backgroundColor: colors.navyDeep,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  profilePress: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.lime,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.28)",
  },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarInitial: { color: colors.navyDeep, fontFamily: fonts.bold, fontSize: 21 },
  guestLogo: { width: 44, height: 44 },
  profileText: { flex: 1, minWidth: 0 },
  profileName: { color: colors.white, fontFamily: fonts.semibold, fontSize: 17 },
  profileSub: { color: "rgba(255,255,255,0.72)", fontFamily: fonts.medium, fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  headerBtnPressed: { backgroundColor: "rgba(255,255,255,0.24)" },
  navScroll: { flex: 1 },
  nav: { paddingHorizontal: 14, paddingTop: 16, paddingBottom: 16 },
  section: { gap: 8 },
  sectionGap: { marginTop: 16 },
  sectionTitle: {
    paddingHorizontal: 4,
    color: colors.steel,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.muted },
  rowIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, color: colors.navy, fontFamily: fonts.medium, fontSize: 15 },
  footer: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  logoutBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F2C6C6",
    backgroundColor: "#FDF2F2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutBtnPressed: { backgroundColor: "#FBE4E4" },
  logoutText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 15 },
  btnDisabled: { opacity: 0.65 },
  authActions: { flexDirection: "row", gap: 10 },
  signInBtn: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  signInText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 15 },
  signUpBtn: {
    flex: 1,
    height: 44,
    backgroundColor: colors.navy,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  signUpPressed: { backgroundColor: colors.navyDeep },
  signUpText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
});
