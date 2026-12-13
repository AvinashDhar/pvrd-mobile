import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { AdminSessionBar } from "@/components/admin-session-bar";
import { GuestOffer } from "@/components/account-benefits";
import { StudioCredit } from "@/components/studio-credit";
import { Message, ProductCardView } from "@/components/ui";
import { api, type Brand, type Category, type ProductCard, type ProductList, type Subcategory } from "@/lib/api";
import { useSearchSheet } from "@/components/search-sheet";
import { useSession } from "@/lib/session";

const PAGE_SIZE = 40;

const sorts = [
  { id: "relevance", label: "Relevance" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "name", label: "Name" },
] as const;

type SortId = (typeof sorts)[number]["id"];

function productKey(item: ProductCard, index: number) {
  return item.variantId ? `${item.id}:${item.variantId}` : `${item.id}:${index}`;
}

const ProductCell = memo(function ProductCell({
  product,
  trade,
  showRates,
}: {
  product: ProductCard;
  trade: boolean;
  showRates: boolean;
}) {
  return (
    <View style={styles.cell}>
      <ProductCardView product={product} trade={trade} showRates={showRates} />
    </View>
  );
});

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ q?: string; category?: string; subcategory?: string; brand?: string }>();
  const { token, adminToken } = useSession();
  const listRef = useRef<FlashListRef<ProductCard>>(null);
  const loadingMore = useRef(false);
  const [q, setQ] = useState(params.q ?? "");
  const [category, setCategory] = useState(params.category ?? "");
  const [subcategory, setSubcategory] = useState(params.subcategory ?? "");
  const [brand, setBrand] = useState(params.brand ?? "");
  const [sort, setSort] = useState<SortId>("relevance");
  const [sheet, setSheet] = useState<"sort" | "filter" | null>(null);

  useEffect(() => {
    setQ(params.q ?? "");
    setCategory(params.category ?? "");
    setSubcategory(params.subcategory ?? "");
    setBrand(params.brand ?? "");
  }, [params.q, params.category, params.subcategory, params.brand]);

  useEffect(() => {
    loadingMore.current = false;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [q, category, subcategory, brand, sort]);

  const products = useInfiniteQuery({
    queryKey: ["products", q, category, subcategory, brand, sort, token, adminToken],
    initialPageParam: null as string | null,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) => {
      const search = new URLSearchParams();
      search.set("limit", String(PAGE_SIZE));
      if (q) search.set("q", q);
      if (category) search.set("category", category);
      if (category && subcategory) search.set("subcategory", subcategory);
      if (brand) search.set("brand", brand);
      if (sort !== "relevance") search.set("sort", sort);
      if (pageParam) search.set("cursor", pageParam);
      return api<ProductList>(`/api/v1/products?${search}`, { signal });
    },
    getNextPageParam: (page) => page.nextCursor,
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<{ data: Category[] }>("/api/v1/categories"),
  });
  const brands = useQuery({
    queryKey: ["brands"],
    queryFn: () => api<{ data: Brand[] }>("/api/v1/brands"),
  });

  const items = useMemo(() => products.data?.pages.flatMap((page) => page.data) ?? [], [products.data]);
  const total = products.data?.pages[0]?.total ?? items.length;
  const trade = Boolean(products.data?.pages[0]?.trade);
  const showRates = products.data?.pages[0]?.showRates ?? false;
  const availableSorts = useMemo(
    () => (showRates ? sorts : sorts.filter((item) => item.id !== "price-asc" && item.id !== "price-desc")),
    [showRates],
  );
  const renderProduct = useCallback(
    ({ item }: { item: ProductCard }) => <ProductCell product={item} trade={trade} showRates={showRates} />,
    [showRates, trade],
  );
  const activeCategory = categories.data?.data.find((item) => item.slug === category);
  const activeSubcategory = activeCategory?.subcategories?.find((item) => item.slug === subcategory);
  const activeBrand = brands.data?.data.find(
    (item) => item.id === brand || item.slug === brand || item.name.toLowerCase() === brand.toLowerCase(),
  );
  const title = activeSubcategory?.name ?? activeCategory?.name ?? activeBrand?.name ?? (brand || "Products");
  const categoryLabel = category
    ? activeSubcategory
      ? `${activeCategory?.name ?? category} · ${activeSubcategory.name}`
      : (activeCategory?.name ?? category)
    : null;
  const brandLabel = brand ? (activeBrand?.name ?? brand) : null;
  const subcategoryOptions = activeCategory?.subcategories ?? [];
  const showSubcategoryCards = Boolean(category && subcategoryOptions.length > 0 && !subcategory && !q);
  const filterCount = (category ? 1 : 0) + (subcategory ? 1 : 0) + (brand ? 1 : 0);

  const loadMore = useCallback(() => {
    if (loadingMore.current || products.isPlaceholderData || !products.hasNextPage || products.isFetchingNextPage) return;
    loadingMore.current = true;
    products.fetchNextPage().finally(() => {
      loadingMore.current = false;
    });
  }, [products.isPlaceholderData, products.hasNextPage, products.isFetchingNextPage, products.fetchNextPage]);

  const refresh = useCallback(() => {
    products.refetch();
  }, [products.refetch]);

  const clearCategory = useCallback(() => {
    setCategory("");
    setSubcategory("");
  }, []);
  const clearBrand = useCallback(() => {
    setBrand("");
  }, []);
  const selectCategory = useCallback((slug: string) => {
    setCategory(slug);
    setSubcategory("");
  }, []);
  const selectSubcategory = useCallback((slug: string) => {
    setSubcategory(slug);
  }, []);
  const openSort = useCallback(() => setSheet("sort"), []);
  const openFilter = useCallback(() => setSheet("filter"), []);

  const header = useMemo(
    () => (
      <ProductsHeader
        title={title}
        query={q}
        categoryLabel={categoryLabel}
        brandLabel={brandLabel}
        total={total}
        filterCount={filterCount}
        showGuest={!token && !adminToken}
        updating={products.isPlaceholderData}
        error={products.isError ? products.error.message : null}
        subcategoryOptions={subcategoryOptions}
        showSubcategoryCards={showSubcategoryCards}
        activeSubcategory={subcategory}
        activeCategoryName={activeCategory?.name ?? null}
        onClearCategory={clearCategory}
        onClearBrand={clearBrand}
        onSelectSubcategory={selectSubcategory}
        onRetry={refresh}
        onOpenSort={openSort}
        onOpenFilter={openFilter}
      />
    ),
    [
      title,
      q,
      categoryLabel,
      brandLabel,
      total,
      filterCount,
      token,
      adminToken,
      products.isPlaceholderData,
      products.isError,
      products.error,
      subcategoryOptions,
      showSubcategoryCards,
      subcategory,
      activeCategory?.name,
      clearCategory,
      clearBrand,
      selectSubcategory,
      refresh,
      openSort,
      openFilter,
    ],
  );

  const footer = useMemo(
    () => (
      <View>
        {products.isFetchingNextPage ? <Text style={styles.more}>Loading more…</Text> : null}
        {products.isFetchNextPageError ? (
          <Pressable accessibilityRole="button" onPress={loadMore}>
            <Text style={styles.more}>Couldn't load more. Tap to retry.</Text>
          </Pressable>
        ) : null}
        <StudioCredit />
      </View>
    ),
    [products.isFetchingNextPage, products.isFetchNextPageError, loadMore],
  );

  const empty = useMemo(() => {
    if (products.isLoading || (products.isFetching && items.length === 0)) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.navy} />
        </View>
      );
    }
    if (products.isError) return null;
    return <Text style={styles.empty}>No products match this search. Try a name, SKU, description, finish, or size.</Text>;
  }, [products.isLoading, products.isFetching, products.isError, items.length]);

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding" automaticOffset>
      <FlashList
        ref={listRef}
        style={styles.screen}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }}
        data={items}
        keyExtractor={productKey}
        renderItem={renderProduct}
        numColumns={2}
        drawDistance={600}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={products.isRefetching && !products.isFetchingNextPage && !products.isPlaceholderData}
        onRefresh={refresh}
        onEndReached={loadMore}
        onEndReachedThreshold={0.8}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        ListEmptyComponent={empty}
      />
      <Modal visible={sheet !== null} animationType="slide" transparent onRequestClose={() => setSheet(null)}>
        <View style={styles.modal}>
          <Pressable style={styles.backdrop} onPress={() => setSheet(null)} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>{sheet === "sort" ? "Sort" : "Filter"}</Text>
            <ScrollView style={styles.sheetList}>
              {sheet === "sort"
                ? availableSorts.map((item) => (
                    <Pressable
                      key={item.id}
                      style={[styles.option, sort === item.id && styles.optionOn]}
                      onPress={() => {
                        setSort(item.id);
                        setSheet(null);
                      }}
                    >
                      <Text style={styles.optionLabel}>{item.label}</Text>
                      {sort === item.id ? <Text style={styles.check}>✓</Text> : null}
                    </Pressable>
                  ))
                : [
                    <Text key="cat-heading" style={styles.sheetGroupLabel}>
                      Category
                    </Text>,
                    <Pressable
                      key="all"
                      style={[styles.option, !category && styles.optionOn]}
                      onPress={() => {
                        clearCategory();
                        setSheet(null);
                      }}
                    >
                      <Text style={styles.optionLabel}>All categories</Text>
                      {category ? null : <Text style={styles.check}>✓</Text>}
                    </Pressable>,
                    ...(categories.data?.data ?? []).flatMap((item) => {
                      const selectedCategory = category === item.slug && !subcategory;
                      const children = item.subcategories ?? [];
                      return [
                        <Pressable
                          key={item.id}
                          style={[styles.option, selectedCategory && styles.optionOn]}
                          onPress={() => {
                            selectCategory(item.slug);
                            setSheet(null);
                          }}
                        >
                          <Text style={styles.optionLabel} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <View style={styles.optionTrail}>
                            <Text style={styles.optionMeta}>{item.products}</Text>
                            {selectedCategory ? <Text style={styles.check}>✓</Text> : null}
                          </View>
                        </Pressable>,
                        ...(category === item.slug
                          ? children.map((child) => {
                              const selected = subcategory === child.slug;
                              return (
                                <Pressable
                                  key={child.id}
                                  style={[styles.option, styles.optionChild, selected && styles.optionOn]}
                                  onPress={() => {
                                    setCategory(item.slug);
                                    setSubcategory(child.slug);
                                    setSheet(null);
                                  }}
                                >
                                  <Text style={styles.optionLabel} numberOfLines={1}>
                                    {child.name}
                                  </Text>
                                  <View style={styles.optionTrail}>
                                    <Text style={styles.optionMeta}>{child.products}</Text>
                                    {selected ? <Text style={styles.check}>✓</Text> : null}
                                  </View>
                                </Pressable>
                              );
                            })
                          : []),
                      ];
                    }),
                    ...(brands.data?.data.length
                      ? [
                          <Text key="brand-heading" style={styles.sheetGroupLabel}>
                            Brand
                          </Text>,
                          <Pressable
                            key="all-brands"
                            style={[styles.option, !brand && styles.optionOn]}
                            onPress={() => {
                              clearBrand();
                              setSheet(null);
                            }}
                          >
                            <Text style={styles.optionLabel}>All brands</Text>
                            {brand ? null : <Text style={styles.check}>✓</Text>}
                          </Pressable>,
                          ...brands.data.data.map((item) => {
                            const selected =
                              activeBrand?.id === item.id ||
                              brand === item.id ||
                              brand.toLowerCase() === item.name.toLowerCase();
                            return (
                              <Pressable
                                key={`brand-${item.id}`}
                                style={[styles.option, selected && styles.optionOn]}
                                onPress={() => {
                                  setBrand(item.id);
                                  setSheet(null);
                                }}
                              >
                                <Text style={styles.optionLabel} numberOfLines={1}>
                                  {item.name}
                                </Text>
                                <View style={styles.optionTrail}>
                                  <Text style={styles.optionMeta}>{item.products}</Text>
                                  {selected ? <Text style={styles.check}>✓</Text> : null}
                                </View>
                              </Pressable>
                            );
                          }),
                        ]
                      : []),
                  ]}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const ProductsHeader = memo(function ProductsHeader({
  title,
  query,
  categoryLabel,
  brandLabel,
  total,
  filterCount,
  showGuest,
  updating,
  error,
  subcategoryOptions,
  showSubcategoryCards,
  activeSubcategory,
  activeCategoryName,
  onClearCategory,
  onClearBrand,
  onSelectSubcategory,
  onRetry,
  onOpenSort,
  onOpenFilter,
}: {
  title: string;
  query: string;
  categoryLabel: string | null;
  brandLabel: string | null;
  total: number;
  filterCount: number;
  showGuest: boolean;
  updating: boolean;
  error: string | null;
  subcategoryOptions: Subcategory[];
  showSubcategoryCards: boolean;
  activeSubcategory: string;
  activeCategoryName: string | null;
  onClearCategory: () => void;
  onClearBrand: () => void;
  onSelectSubcategory: (slug: string) => void;
  onRetry: () => void;
  onOpenSort: () => void;
  onOpenFilter: () => void;
}) {
  const { openSearch } = useSearchSheet();
  const [draft, setDraft] = useState(query);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  return (
    <View style={styles.header}>
      <AdminSessionBar />
      <Text style={styles.title}>{title}</Text>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={() => openSearch(draft.trim())}
        accessibilityLabel="Search the catalogue"
        accessibilityHint="Opens matching products over this screen"
        placeholder="Search name, finish, size…"
        placeholderTextColor={colors.steel}
        returnKeyType="search"
        autoCorrect={false}
        style={styles.search}
      />
      {categoryLabel || brandLabel ? (
        <View style={styles.activeFilters}>
          {categoryLabel ? (
            <Pressable accessibilityRole="button" onPress={onClearCategory} style={styles.filterPill}>
              <Text style={styles.filter}>{categoryLabel} · Clear</Text>
            </Pressable>
          ) : null}
          {brandLabel ? (
            <Pressable accessibilityRole="button" onPress={onClearBrand} style={styles.filterPill}>
              <Text style={styles.filter}>Brand: {brandLabel} · Clear</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {updating ? (
        <Text style={styles.count}>Updating results…</Text>
      ) : total > 0 ? (
        <Text style={styles.count}>
          {total} {total === 1 ? "product" : "products"}
        </Text>
      ) : null}
      <View style={styles.bar}>
        <Pressable style={styles.barButton} onPress={onOpenSort}>
          <Text style={styles.barIcon}>⇅</Text>
          <Text style={styles.barLabel}>Sort</Text>
        </Pressable>
        <View style={styles.barDivider} />
        <Pressable style={styles.barButton} onPress={onOpenFilter}>
          <View>
            <Text style={styles.barIcon}>☰</Text>
            {filterCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{filterCount}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.barLabel}>Filter</Text>
        </Pressable>
      </View>
      {activeSubcategory && activeCategoryName ? (
        <Pressable accessibilityRole="button" onPress={() => onSelectSubcategory("")}>
          <Text style={styles.backLink}>← All {activeCategoryName} groups</Text>
        </Pressable>
      ) : null}
      {showSubcategoryCards ? (
        <View style={styles.subGridWrap}>
          <View style={styles.subGridHeader}>
            <Text style={styles.subGridTitle}>Subcategories</Text>
            <Text style={styles.subGridHint}>All products listed below</Text>
          </View>
          <View style={styles.subGrid}>
            {subcategoryOptions.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={styles.subCard}
                onPress={() => onSelectSubcategory(item.slug)}
              >
                <Image source={{ uri: item.image }} style={styles.subImage} contentFit="cover" />
                <View style={styles.subOverlay} />
                <View style={styles.subCopy}>
                  <Text style={styles.subName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.subCount}>
                    {item.products} {item.products === 1 ? "product" : "products"}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
      {showGuest ? <GuestOffer compact /> : null}
      {error ? <Message text={error} onRetry={onRetry} /> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 12, gap: 12, marginBottom: 4 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 28 },
  search: {
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: 16,
    color: colors.navy,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
  activeFilters: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterPill: {
    alignSelf: "flex-start",
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filter: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  count: { color: colors.steel, fontFamily: fonts.medium, fontSize: 13, marginTop: -4 },
  more: { color: colors.steel, fontFamily: fonts.medium, fontSize: 13, textAlign: "center", paddingVertical: 12 },
  loading: { minHeight: 240, alignItems: "center", justifyContent: "center" },
  bar: {
    flexDirection: "row",
    marginHorizontal: -12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#ECECEC",
    backgroundColor: colors.white,
  },
  barButton: { flex: 1, height: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  barIcon: { color: "#222222", fontFamily: fonts.semibold, fontSize: 16 },
  barLabel: { color: "#222222", fontFamily: fonts.semibold, fontSize: 14 },
  barDivider: { width: 1, backgroundColor: "#ECECEC" },
  badge: {
    position: "absolute",
    top: -6,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E11D2E",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: colors.white, fontFamily: fonts.bold, fontSize: 10 },
  backLink: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  subGridWrap: { gap: 10 },
  subGridHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  subGridTitle: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16 },
  subGridHint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  subGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  subCard: {
    width: "48%",
    flexGrow: 1,
    minWidth: 140,
    height: 140,
    borderRadius: radius,
    overflow: "hidden",
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  subImage: { ...StyleSheet.absoluteFill },
  subOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 31, 61, 0.45)",
  },
  subCopy: { position: "absolute", left: 10, right: 10, bottom: 10 },
  subName: { color: colors.white, fontFamily: fonts.semibold, fontSize: 15 },
  subCount: { marginTop: 2, color: "rgba(255,255,255,0.8)", fontFamily: fonts.regular, fontSize: 12 },
  cell: { width: "100%", paddingHorizontal: 6, paddingBottom: 12 },
  empty: { color: colors.steel, fontFamily: fonts.regular, fontSize: 15, paddingHorizontal: 16 },
  modal: { flex: 1, justifyContent: "flex-end" },
  backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(0, 20, 40, 0.35)" },
  sheet: {
    maxHeight: "70%",
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 10,
  },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "#D5E0EA", marginBottom: 8 },
  sheetTitle: { paddingHorizontal: 16, paddingBottom: 8, color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  sheetGroupLabel: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
    color: colors.steel,
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  sheetList: { maxHeight: 360, paddingHorizontal: 12 },
  option: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  optionChild: { marginLeft: 12, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: "#ECECEC" },
  optionOn: { backgroundColor: colors.muted },
  optionLabel: { flex: 1, color: "#222222", fontFamily: fonts.medium, fontSize: 15 },
  optionTrail: { flexDirection: "row", alignItems: "center", gap: 8 },
  optionMeta: { color: "#8A9199", fontFamily: fonts.medium, fontSize: 13 },
  check: { color: colors.navy, fontFamily: fonts.bold, fontSize: 16 },
});
