import { Image } from "expo-image";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { AdminSessionBar } from "@/components/admin-session-bar";
import { GuestOffer } from "@/components/account-benefits";
import { StudioCredit } from "@/components/studio-credit";
import { Message, ScreenLoader } from "@/components/ui";
import { api, type Category } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function CategoriesScreen() {
  const insets = useSafeAreaInsets();
  const { token, adminToken } = useSession();
  const [query, setQuery] = useState("");
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<{ data: Category[] }>("/api/v1/categories") });

  const allCategories = categories.data?.data ?? [];
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return allCategories;
    return allCategories.filter((category) => category.name.toLowerCase().includes(term));
  }, [allCategories, query]);

  if (categories.isLoading) return <ScreenLoader />;
  if (categories.isError) return <Message text={categories.error.message} onRetry={() => categories.refetch()} />;

  const trimmed = query.trim();

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.list, { paddingTop: insets.top + 12 }]}
      data={filtered}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      refreshing={categories.isRefetching}
      onRefresh={() => categories.refetch()}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>Category</Text>
          <AdminSessionBar />
          {token || adminToken ? null : <GuestOffer compact />}
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search categories…"
            placeholderTextColor={colors.steel}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            returnKeyType="search"
            accessibilityLabel="Search categories"
            style={styles.search}
          />
          <Text style={styles.countLabel}>
            {trimmed
              ? filtered.length
                ? `${filtered.length} ${filtered.length === 1 ? "category" : "categories"}`
                : "No categories match"
              : `${allCategories.length} ${allCategories.length === 1 ? "category" : "categories"}`}
          </Text>
        </View>
      }
      ListEmptyComponent={
        trimmed ? (
          <Text style={styles.empty}>No categories match “{trimmed}”. Try another name.</Text>
        ) : undefined
      }
      ListFooterComponent={<StudioCredit />}
      renderItem={({ item }) => {
        const hasChildren = (item.subcategories?.length ?? 0) > 0;
        return (
          <View style={styles.row}>
            <Pressable
              style={styles.main}
              onPress={() =>
                router.navigate({
                  pathname: "/products",
                  params: { category: item.slug, subcategory: "", brand: "", q: "" },
                })
              }
            >
              <Image source={{ uri: item.image }} style={styles.image} contentFit="cover" />
              <View style={styles.copy}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.count}>
                  {item.products} {item.products === 1 ? "product" : "products"}
                </Text>
              </View>
            </Pressable>
            {hasChildren ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Explore ${item.name}`}
                style={styles.explore}
                onPress={() =>
                  router.push({
                    pathname: "/explore",
                    params: { category: item.slug, title: item.name },
                  })
                }
              >
                <Text style={styles.exploreText}>Explore</Text>
                <Text style={styles.exploreArrow}>›</Text>
              </Pressable>
            ) : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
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
  countLabel: { color: colors.steel, fontFamily: fonts.medium, fontSize: 13, marginTop: -4 },
  empty: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14, paddingVertical: 24 },
  row: {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  main: { flexDirection: "row", gap: 12, alignItems: "center", padding: 10 },
  image: { width: 72, height: 72, borderRadius: 12, backgroundColor: colors.muted },
  copy: { flex: 1 },
  name: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 17 },
  count: { marginTop: 2, color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  explore: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.white,
  },
  exploreText: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 14 },
  exploreArrow: { color: colors.navy, fontSize: 22, lineHeight: 22 },
});
