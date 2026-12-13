import { Image } from "expo-image";
import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AdminSessionBar } from "@/components/admin-session-bar";
import { GuestOffer } from "@/components/account-benefits";
import { AppMenu } from "@/components/app-menu";
import { FormScroll } from "@/components/form-scroll";
import { colors, fonts, radius } from "@/constants/theme";
import { StudioCredit } from "@/components/studio-credit";
import { Message, ProductGrid, ScreenLoader, SectionTitle } from "@/components/ui";
import { api, type Banner, type Brand, type Category, type Offer, type ProductCard, type ProductList } from "@/lib/api";
import { useSearchSheet } from "@/components/search-sheet";
import { useSession } from "@/lib/session";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { token, adminToken, adminName, accountName } = useSession();
  const firstName = (token ? accountName : adminName)?.trim().split(/\s+/)[0];
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState(false);
  const { openSearch } = useSearchSheet();
  const banners = useQuery({ queryKey: ["banners"], queryFn: () => api<{ data: Banner[] }>("/api/v1/banners") });
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<{ data: Category[] }>("/api/v1/categories") });
  const products = useQuery({
    queryKey: ["featured-products", token, adminToken],
    queryFn: () => api<ProductList>("/api/v1/products?limit=8"),
  });
  const offers = useQuery({ queryKey: ["offers"], queryFn: () => api<{ data: Offer[] }>("/api/v1/offers") });
  const brands = useQuery({ queryKey: ["brands"], queryFn: () => api<{ data: Brand[] }>("/api/v1/brands") });
  const mostLiked = useQuery({
    queryKey: ["most-liked", token, adminToken],
    queryFn: () => api<{ data: ProductCard[]; showRates?: boolean; trade?: boolean }>("/api/v1/products/most-liked?limit=8"),
  });

  if (products.isLoading && categories.isLoading) return <ScreenLoader />;

  const slides = (banners.data?.data ?? []).filter((banner) => banner.image);
  const submitSearch = () => openSearch(query.trim());
  return (
    <View style={styles.screen}>
      <StatusBar style={focused ? "light" : "dark"} />
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open menu" onPress={() => setMenuOpen(true)} style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>☰</Text>
        </Pressable>
        {headerSearch ? (
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submitSearch}
            placeholder="Search…"
            placeholderTextColor="rgba(255,255,255,0.65)"
            style={styles.headerSearch}
            returnKeyType="search"
          />
        ) : (
          <>
            <Image source={require("@/assets/images/logo.png")} style={styles.headerLogo} contentFit="contain" />
            <Text style={styles.greeting} numberOfLines={1}>
              {token || adminToken ? `Hi, ${firstName || "there"}` : "OM PVRD"}
            </Text>
          </>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={headerSearch ? "Close search" : "Search"}
          onPress={() => {
            if (headerSearch) {
              setHeaderSearch(false);
              return;
            }
            setHeaderSearch(true);
          }}
          style={styles.iconBtn}
        >
          <Text style={styles.iconBtnText}>{headerSearch ? "✕" : "⌕"}</Text>
        </Pressable>
      </View>
      <AppMenu open={menuOpen} onClose={() => setMenuOpen(false)} />

      <FormScroll style={styles.screen} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>

      <View style={styles.hero}>
        {slides.length > 0 ? <BannerCarousel banners={slides} /> : <Image source={require("@/assets/images/logo.png")} style={styles.logo} contentFit="contain" />}
      </View>

      {categories.isError ? <Message text={categories.error.message} onRetry={() => categories.refetch()} /> : null}
      <View style={styles.pad}>
        <AdminSessionBar />
        {token || adminToken ? null : (
          <View style={styles.offerWrap}>
            <GuestOffer />
          </View>
        )}
        <View style={styles.sectionHead}>
          <SectionTitle kicker="Collections" title="Shop by category" />
          <Pressable accessibilityRole="button" onPress={() => router.navigate("/categories")} style={styles.exploreLink}>
            <Text style={styles.exploreLinkText}>Explore ›</Text>
          </Pressable>
        </View>
        <View style={styles.grid}>
          {(categories.data?.data ?? []).slice(0, 8).map((category) => (
            <Pressable
              key={category.id}
              style={styles.category}
              onPress={() =>
                router.navigate({
                  pathname: "/products",
                  params: { category: category.slug, subcategory: "", brand: "", q: "" },
                })
              }
            >
              <Image source={{ uri: category.image }} style={styles.categoryImage} contentFit="cover" />
              <Text style={styles.categoryName} numberOfLines={2}>
                {category.name}
              </Text>
              <Text style={styles.categoryCount}>
                {category.products} {category.products === 1 ? "product" : "products"}
              </Text>
            </Pressable>
          ))}
        </View>

        {brands.data?.data.length ? (
          <>
            <SectionTitle kicker="Brands" title="Search by Brands" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.brandRow}>
              {brands.data.data.map((brand) => (
                <Pressable
                  key={brand.id}
                  style={styles.brand}
                  onPress={() =>
                    router.navigate({
                      pathname: "/products",
                      params: { brand: brand.id || brand.name, category: "", subcategory: "", q: "" },
                    })
                  }
                >
                  <Image source={{ uri: brand.image }} style={styles.brandImage} contentFit="contain" />
                  <Text style={styles.brandName} numberOfLines={1}>
                    {brand.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <SectionTitle kicker="New" title="Recently Added Products" />
        {products.isError ? <Message text={products.error.message} onRetry={() => products.refetch()} /> : null}
        <ProductGrid
          products={products.data?.data ?? []}
          trade={Boolean(products.data?.trade)}
          showRates={products.data?.showRates ?? false}
        />

        {mostLiked.data?.data?.length ? (
          <>
            <SectionTitle kicker="Favourites" title="Most Liked" />
            <ProductGrid
              products={mostLiked.data.data}
              trade={Boolean(mostLiked.data.trade)}
              showRates={mostLiked.data.showRates ?? products.data?.showRates ?? false}
            />
          </>
        ) : null}

        {offers.data?.data.length ? (
          <>
            <SectionTitle kicker="This month" title="Public offers" />
            {offers.data.data.map((offer) => (
              <Pressable key={offer.id} style={styles.offer} onPress={() => router.navigate("/products")}>
                <Text style={styles.kicker}>{offer.type}</Text>
                <Text style={styles.offerName}>{offer.name}</Text>
                <Text style={styles.offerScope}>{offer.scope}</Text>
              </Pressable>
            ))}
          </>
        ) : null}
      </View>
      <View style={styles.credit}>
        <StudioCredit />
      </View>
      </FormScroll>
    </View>
  );
}

function BannerCarousel({ banners }: { banners: Banner[] }) {
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.max(windowWidth - 32, 0);
  const height = Math.round(width * (9 / 16));
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = useRef(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (banners.length < 2) return;
    const timer = setInterval(() => {
      const next = (index.current + 1) % banners.length;
      index.current = next;
      setActive(next);
      scroller.current?.scrollTo({ x: next * width, animated: true });
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length, width]);

  return (
    <View style={[styles.carousel, { height }]}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        style={{ height }}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          index.current = next;
          setActive(next);
        }}
      >
        {banners.map((banner) => (
          <Pressable
            key={banner.id}
            accessibilityRole="link"
            accessibilityLabel={banner.title}
            style={{ width, height }}
            onPress={() => router.navigate("/products")}
          >
            <Image source={{ uri: banner.image ?? undefined }} style={{ width, height }} contentFit="cover" accessibilityLabel={banner.title} />
          </Pressable>
        ))}
      </ScrollView>
      {banners.length > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {banners.map((banner, dot) => (
            <View key={banner.id} style={[styles.dot, dot === active && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: {
    backgroundColor: colors.navyDeep,
    paddingHorizontal: 12,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  iconBtnText: { color: colors.white, fontSize: 18, fontFamily: fonts.semibold },
  headerLogo: { width: 72, height: 28 },
  greeting: { flex: 1, color: colors.white, fontFamily: fonts.semibold, fontSize: 16 },
  headerSearch: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    paddingHorizontal: 12,
    color: colors.white,
    backgroundColor: "rgba(255,255,255,0.12)",
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  hero: { backgroundColor: colors.navyDeep, paddingHorizontal: 16, paddingBottom: 16 },
  logo: { width: 148, height: 48, marginBottom: 8 },
  carousel: { borderRadius: 18, overflow: "hidden", backgroundColor: colors.muted },
  dots: { position: "absolute", left: 0, right: 0, bottom: 10, flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.75)" },
  dotActive: { width: 22, backgroundColor: colors.lime },
  pad: { paddingHorizontal: 16 },
  sectionHead: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 },
  exploreLink: { paddingBottom: 4 },
  exploreLinkText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14 },
  offerWrap: { marginTop: 16 },
  credit: { paddingHorizontal: 16, paddingBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  category: { width: "47%", backgroundColor: colors.card, borderRadius: radius, overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  categoryImage: { height: 96, backgroundColor: colors.muted },
  categoryName: { paddingHorizontal: 10, paddingTop: 10, color: colors.navy, fontFamily: fonts.semibold, fontSize: 15 },
  categoryCount: { paddingHorizontal: 10, paddingBottom: 12, paddingTop: 2, color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  offer: { backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 12 },
  kicker: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase" },
  offerName: { marginTop: 6, color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  offerScope: { marginTop: 4, color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  brandRow: { gap: 12, paddingRight: 16 },
  brand: {
    width: 112,
    aspectRatio: 3 / 4,
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    alignItems: "center",
  },
  brandImage: { width: "100%", aspectRatio: 1, backgroundColor: colors.white, borderRadius: 8 },
  brandName: { marginTop: 8, color: colors.navy, fontFamily: fonts.medium, fontSize: 13, textAlign: "center" },
});
