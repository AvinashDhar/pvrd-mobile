import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Message, ProductGrid, ScreenLoader } from "@/components/ui";
import { colors, fonts, radius } from "@/constants/theme";
import { api, type PriceLabel, type ProductCard } from "@/lib/api";
import { useSession } from "@/lib/session";

type FavRow = {
  id?: string;
  productId: string;
  variantId?: string | null;
  name: string;
  categoryName: string;
  categorySlug: string;
  image?: string | null;
  mrp?: string | number;
  price?: string | number | null;
  priceLabel?: PriceLabel;
  brandName?: string;
  sku?: string | null;
  outOfStock?: boolean;
};

type RemovedNotice = {
  row: FavRow;
  label: string;
};

const SORTS = [
  { id: "recent", label: "Recent" },
  { id: "price-asc", label: "Price ↑" },
  { id: "price-desc", label: "Price ↓" },
  { id: "name", label: "Name A–Z" },
] as const;

type SortId = (typeof SORTS)[number]["id"];

function effectivePrice(card: ProductCard) {
  return typeof card.mrp === "number" ? card.mrp : 0;
}

export default function FavouritesScreen() {
  const insets = useSafeAreaInsets();
  const { token, adminToken } = useSession();
  const client = useQueryClient();
  const [view, setView] = useState<"category" | "all">("category");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState<SortId>("recent");
  const [removed, setRemoved] = useState<RemovedNotice | null>(null);
  const [undoing, setUndoing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const query = useQuery({
    queryKey: ["favourites", token, adminToken],
    enabled: Boolean(token),
    queryFn: () => api<{ data: FavRow[]; showRates?: boolean }>("/api/v1/favourites"),
  });
  const showRates = query.data?.showRates ?? false;
  const availableSorts = useMemo(
    () => (showRates ? SORTS : SORTS.filter((item) => item.id !== "price-asc" && item.id !== "price-desc")),
    [showRates],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const cards: ProductCard[] = useMemo(
    () =>
      (query.data?.data ?? []).map((row) => ({
        id: row.productId,
        variantId: row.variantId ?? null,
        name: row.name,
        brand: row.brandName || "",
        category: row.categoryName,
        categorySlug: row.categorySlug,
        mrp: row.mrp != null ? Number(row.mrp) : null,
        price: row.price != null ? Number(row.price) : null,
        priceLabel: row.priceLabel ?? null,
        showRates: query.data?.showRates,
        image: row.image || "",
        sku: row.sku || "",
        favourited: true,
        outOfStock: Boolean(row.outOfStock),
      })),
    [query.data],
  );

  const categories = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; count: number }>();
    for (const card of cards) {
      const current = map.get(card.categorySlug);
      if (current) {
        current.count += 1;
      } else {
        map.set(card.categorySlug, { slug: card.categorySlug, name: card.category, count: 1 });
      }
    }
    return [...map.values()];
  }, [cards]);

  useEffect(() => {
    if (selectedCategory !== "all" && !categories.some((item) => item.slug === selectedCategory)) {
      setSelectedCategory("all");
    }
  }, [categories, selectedCategory]);

  const outOfStockCount = useMemo(() => cards.filter((card) => card.outOfStock).length, [cards]);

  const filteredCards = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = cards.filter((card) => {
      if (selectedCategory !== "all" && card.categorySlug !== selectedCategory) return false;
      if (inStockOnly && card.outOfStock) return false;
      if (!term) return true;
      return (
        card.name.toLowerCase().includes(term) ||
        card.brand.toLowerCase().includes(term) ||
        card.sku.toLowerCase().includes(term) ||
        card.category.toLowerCase().includes(term)
      );
    });

    if (sort === "recent") return list;
    const copy = [...list];
    if (sort === "price-asc") {
      copy.sort((a, b) => effectivePrice(a) - effectivePrice(b));
    } else if (sort === "price-desc") {
      copy.sort((a, b) => effectivePrice(b) - effectivePrice(a));
    } else if (sort === "name") {
      copy.sort((a, b) => a.name.localeCompare(b.name));
    }
    return copy;
  }, [cards, inStockOnly, search, selectedCategory, sort]);

  const byCategory = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; items: ProductCard[] }>();
    for (const card of filteredCards) {
      const existing = map.get(card.categorySlug);
      if (existing) {
        existing.items.push(card);
      } else {
        map.set(card.categorySlug, { slug: card.categorySlug, name: card.category, items: [card] });
      }
    }
    return [...map.values()];
  }, [filteredCards]);

  const hasActiveFilters = Boolean(search.trim()) || selectedCategory !== "all" || inStockOnly || sort !== "recent";
  const currentSort = availableSorts.find((item) => item.id === sort) ?? availableSorts[0];

  function cycleSort() {
    const idx = availableSorts.findIndex((item) => item.id === sort);
    setSort(availableSorts[(idx + 1) % availableSorts.length].id);
  }

  function resetFilters() {
    setSearch("");
    setSelectedCategory("all");
    setInStockOnly(false);
    setSort("recent");
  }

  function showRemovedBanner(row: FavRow) {
    if (timerRef.current) clearTimeout(timerRef.current);
    setRemoved({ row, label: row.name });
    timerRef.current = setTimeout(() => {
      setRemoved(null);
    }, 3500);
  }

  function handleFavouriteToggled(product: ProductCard, nextFavourited: boolean) {
    if (nextFavourited) return;
    const rows = query.data?.data ?? [];
    const targetVariant = product.variantId ?? null;
    const removedRow = rows.find(
      (row) => row.productId === product.id && (row.variantId ?? null) === targetVariant,
    );
    client.setQueryData<{ data: FavRow[] }>(["favourites", token], (current) => {
      if (!current) return current;
      return {
        ...current,
        data: current.data.filter(
          (row) => !(row.productId === product.id && (row.variantId ?? null) === targetVariant),
        ),
      };
    });
    if (removedRow) showRemovedBanner(removedRow);
  }

  async function handleUndo() {
    if (!removed || undoing) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    setUndoing(true);
    const target = removed.row;
    try {
      const body = await api<{ favourited: boolean }>("/api/v1/favourites", {
        method: "POST",
        body: JSON.stringify({
          productId: target.productId,
          variantId: target.variantId ?? null,
        }),
      });
      if (body.favourited) {
        client.setQueryData<{ data: FavRow[] }>(["favourites", token], (current) => {
          if (!current) return { data: [target] };
          const exists = current.data.some(
            (row) =>
              row.productId === target.productId &&
              (row.variantId ?? null) === (target.variantId ?? null),
          );
          if (exists) return current;
          return { ...current, data: [target, ...current.data] };
        });
        void Promise.all([
          client.invalidateQueries({ queryKey: ["product", target.productId] }),
          client.invalidateQueries({ queryKey: ["products"] }),
          client.invalidateQueries({ queryKey: ["featured-products"] }),
          client.invalidateQueries({ queryKey: ["most-liked"] }),
        ]);
      }
      setRemoved(null);
    } finally {
      setUndoing(false);
    }
  }

  if (!token && adminToken) {
    return (
      <View style={[styles.pad, { paddingTop: 16 }]}>
        <Text style={styles.title}>Favourites</Text>
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Favourites are saved on a customer account</Text>
          <Text style={styles.emptyBody}>This admin session shows catalogue prices and can book sales orders.</Text>
          <View style={styles.emptyAction}>
            <Button label="Admin tools" onPress={() => router.push("/admin")} />
          </View>
        </View>
      </View>
    );
  }

  if (!token) {
    return (
      <View style={[styles.pad, { paddingTop: 16 }]}>
        <Text style={styles.title}>Favourites</Text>
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBadge}>
            <SymbolView
              name={{ ios: "heart", android: "favorite_border", web: "favorite_border" }}
              tintColor={colors.navy}
              size={26}
            />
          </View>
          <Text style={styles.emptyTitle}>Sign in to view saved products</Text>
          <Text style={styles.emptyBody}>Keep your favourite hardware fittings handy across devices.</Text>
          <View style={styles.emptyAction}>
            <Button label="Sign in" onPress={() => router.push({ pathname: "/login", params: { notice: "favourites" } })} />
          </View>
        </View>
      </View>
    );
  }
  if (query.isLoading) return <ScreenLoader />;
  if (query.isError) return <Message text={query.error.message} onRetry={() => query.refetch()} />;

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ paddingBottom: insets.bottom + 88, paddingTop: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.navy}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Favourites</Text>
            {cards.length > 0 ? (
              <View style={styles.summaryPill}>
                <Text style={styles.summaryPillText}>
                  {cards.length} {cards.length === 1 ? "item" : "items"} · {categories.length}{" "}
                  {categories.length === 1 ? "category" : "categories"}
                </Text>
              </View>
            ) : null}
          </View>
          {cards.length > 0 ? (
            <Text style={styles.sub}>
              Quick access to saved hardware fittings{outOfStockCount > 0 ? ` · ${outOfStockCount} out of stock` : ""}.
            </Text>
          ) : null}
        </View>

        {cards.length > 0 ? (
          <View style={styles.controls}>
            <View style={styles.searchWrap}>
              <SymbolView
                name={{ ios: "magnifyingglass", android: "search", web: "search" }}
                tintColor={colors.steel}
                size={16}
              />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search saved name, brand, or SKU…"
                placeholderTextColor={colors.steel}
                style={styles.searchInput}
                returnKeyType="search"
              />
              {search ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  hitSlop={8}
                  onPress={() => setSearch("")}
                  style={styles.clearBtn}
                >
                  <SymbolView
                    name={{ ios: "xmark.circle.fill", android: "cancel", web: "cancel" }}
                    tintColor={colors.steel}
                    size={16}
                  />
                </Pressable>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pressable
                accessibilityRole="button"
                style={[styles.chip, view === "category" && styles.chipActive]}
                onPress={() => setView("category")}
              >
                <Text style={[styles.chipText, view === "category" && styles.chipTextActive]}>Category-wise</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={[styles.chip, view === "all" && styles.chipActive]}
                onPress={() => setView("all")}
              >
                <Text style={[styles.chipText, view === "all" && styles.chipTextActive]}>View All</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={[styles.chip, sort !== "recent" && styles.chipSoftActive]}
                onPress={cycleSort}
              >
                <SymbolView
                  name={{ ios: "arrow.up.arrow.down", android: "swap_vert", web: "swap_vert" }}
                  tintColor={sort !== "recent" ? colors.navyDeep : colors.navy}
                  size={12}
                />
                <Text style={[styles.chipText, sort !== "recent" && styles.chipSoftActiveText]}>{currentSort.label}</Text>
              </Pressable>
              {outOfStockCount > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  style={[styles.chip, inStockOnly && styles.chipSoftActive]}
                  onPress={() => setInStockOnly((prev) => !prev)}
                >
                  <Text style={[styles.chipText, inStockOnly && styles.chipSoftActiveText]}>In stock only</Text>
                </Pressable>
              ) : null}
            </ScrollView>

            {categories.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <Pressable
                  accessibilityRole="button"
                  style={[styles.catChip, selectedCategory === "all" && styles.catChipActive]}
                  onPress={() => setSelectedCategory("all")}
                >
                  <Text style={[styles.catChipText, selectedCategory === "all" && styles.catChipTextActive]}>
                    All ({cards.length})
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const active = selectedCategory === cat.slug;
                  return (
                    <Pressable
                      key={cat.slug}
                      accessibilityRole="button"
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setSelectedCategory(active ? "all" : cat.slug)}
                    >
                      <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                        {cat.name} ({cat.count})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        {!cards.length ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBadge}>
              <SymbolView
                name={{ ios: "heart", android: "favorite_border", web: "favorite_border" }}
                tintColor={colors.navy}
                size={26}
              />
            </View>
            <Text style={styles.emptyTitle}>No favourites yet</Text>
            <Text style={styles.emptyBody}>Tap the heart icon on any product to save it here for quick access.</Text>
            <View style={styles.emptyAction}>
              <Button label="Browse products" onPress={() => router.navigate("/(tabs)/products")} />
            </View>
          </View>
        ) : !filteredCards.length ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBadge}>
              <SymbolView
                name={{ ios: "line.3.horizontal.decrease.circle", android: "filter_list", web: "filter_list" }}
                tintColor={colors.navy}
                size={26}
              />
            </View>
            <Text style={styles.emptyTitle}>No matching favourites</Text>
            <Text style={styles.emptyBody}>No saved products match your current search or filters.</Text>
            {hasActiveFilters ? (
              <View style={styles.emptyAction}>
                <Button label="Reset filters" variant="outline" onPress={resetFilters} />
              </View>
            ) : null}
          </View>
        ) : view === "all" ? (
          <ProductGrid
            products={filteredCards}
            showRates={showRates}
            animateRemoval
            onFavouriteToggled={handleFavouriteToggled}
          />
        ) : (
          byCategory.map((group) => (
            <Animated.View
              key={group.slug}
              layout={LinearTransition.springify().damping(18)}
              style={styles.section}
            >
              <View style={styles.sectionHeader}>
                <View style={styles.sectionTitleWrap}>
                  <Text style={styles.sectionTitle}>{group.name}</Text>
                  <View style={styles.sectionCountBadge}>
                    <Text style={styles.sectionCountText}>{group.items.length}</Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.navigate({
                      pathname: "/(tabs)/products",
                      params: { category: group.slug, subcategory: "", brand: "", q: "" },
                    })
                  }
                >
                  <Text style={styles.sectionLink}>Shop category ›</Text>
                </Pressable>
              </View>
              <ProductGrid
                products={group.items}
                showRates={showRates}
                animateRemoval
                onFavouriteToggled={handleFavouriteToggled}
              />
            </Animated.View>
          ))
        )}
      </ScrollView>

      {removed ? (
        <Animated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOutDown.duration(180)}
          style={[styles.toast, { bottom: Math.max(insets.bottom + 12, 16) }]}
        >
          <SymbolView
            name={{ ios: "heart.slash", android: "favorite_border", web: "favorite_border" }}
            tintColor={colors.white}
            size={16}
          />
          <Text style={styles.toastText} numberOfLines={1}>
            Removed {removed.label}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={undoing}
            onPress={() => void handleUndo()}
            style={styles.undoBtn}
          >
            <Text style={styles.undoText}>{undoing ? "Restoring…" : "Undo"}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16 },
  pad: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 16 },
  header: { marginBottom: 14, gap: 4 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { color: colors.navy, fontFamily: fonts.bold, fontSize: 25 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  summaryPill: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  summaryPillText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 12 },
  controls: { gap: 10, marginBottom: 16 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: colors.navy,
    fontFamily: fonts.regular,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  clearBtn: { padding: 2 },
  chipRow: { gap: 8, paddingVertical: 1 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipSoftActive: { backgroundColor: "#E7F3D0", borderColor: colors.limePressed },
  chipText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 12.5 },
  chipTextActive: { color: colors.white },
  chipSoftActiveText: { color: colors.navyDeep },
  catChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.muted,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  catChipActive: { backgroundColor: colors.navyDeep, borderColor: colors.navyDeep },
  catChipText: { color: colors.steel, fontFamily: fonts.semibold, fontSize: 12 },
  catChipTextActive: { color: colors.white },
  section: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 10,
  },
  sectionTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1, minWidth: 0 },
  sectionTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 17.5 },
  sectionCountBadge: {
    backgroundColor: colors.muted,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  sectionCountText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 12 },
  sectionLink: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 12.5 },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: radius + 2,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: "center",
    marginTop: 8,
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
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    backgroundColor: colors.navyDeep,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  toastText: { flex: 1, color: colors.white, fontFamily: fonts.medium, fontSize: 13.5 },
  undoBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.14)" },
  undoText: { color: colors.lime, fontFamily: fonts.semibold, fontSize: 13 },
});
