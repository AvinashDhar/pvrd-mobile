import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { Message, ScreenLoader } from "@/components/ui";
import { api, type Category, type Subcategory } from "@/lib/api";

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ category?: string; subcategory?: string; title?: string }>();
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<{ data: Category[] }>("/api/v1/categories") });

  const category = useMemo(
    () => (categories.data?.data ?? []).find((item) => item.slug === params.category),
    [categories.data?.data, params.category],
  );

  const nodes: Subcategory[] = useMemo(() => {
    if (!category) return [];
    if (!params.subcategory) return category.subcategories ?? [];
    const stack = [...(category.subcategories ?? [])];
    while (stack.length) {
      const node = stack.shift()!;
      if (node.slug === params.subcategory) return node.children ?? [];
      stack.push(...(node.children ?? []));
    }
    return (category.allSubcategories ?? []).filter((item) => {
      const parent = (category.allSubcategories ?? []).find((row) => row.slug === params.subcategory);
      return parent ? item.parentId === parent.id : false;
    });
  }, [category, params.subcategory]);

  const headerTitle = params.title || category?.name || "Explore";

  if (categories.isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: headerTitle }} />
        <ScreenLoader />
      </>
    );
  }
  if (categories.isError) {
    return (
      <>
        <Stack.Screen options={{ title: headerTitle }} />
        <Message text={categories.error.message} onRetry={() => categories.refetch()} />
      </>
    );
  }
  if (!category) {
    return (
      <>
        <Stack.Screen options={{ title: headerTitle }} />
        <Message text="Category was not found." onRetry={() => categories.refetch()} />
      </>
    );
  }

  const gap = 12;
  const tile = Math.floor((width - 32 - gap) / 2);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: headerTitle }} />
      <View style={styles.header}>
        <Text style={styles.title}>{params.title || category.name}</Text>
        <Text style={styles.sub}>Explore groups in a grid.</Text>
      </View>
      <FlatList
        data={nodes}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ gap }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap }}
        ListEmptyComponent={<Text style={styles.empty}>No subcategories in this group.</Text>}
        renderItem={({ item }) => {
          const hasChildren = (item.children?.length ?? 0) > 0;
          return (
            <Pressable
              style={[styles.tile, { width: tile }]}
              onPress={() => {
                if (hasChildren) {
                  router.push({
                    pathname: "/explore",
                    params: { category: category.slug, subcategory: item.slug, title: item.name },
                  });
                  return;
                }
                router.navigate({
                  pathname: "/products",
                  params: { category: category.slug, subcategory: item.slug, brand: "", q: "" },
                });
              }}
            >
              <Image source={{ uri: item.image }} style={styles.tileImage} contentFit="cover" />
              <Text style={styles.tileName} numberOfLines={2}>
                {item.name}
              </Text>
              {hasChildren ? (
                <Text style={styles.tileMeta}>Explore ›</Text>
              ) : (
                <Text style={styles.tileMeta}>
                  {item.products} {item.products === 1 ? "product" : "products"}
                </Text>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingTop: 12, marginBottom: 12, gap: 4 },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  empty: { textAlign: "center", marginTop: 40, color: colors.steel, fontFamily: fonts.regular },
  tile: {
    backgroundColor: colors.card,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    paddingBottom: 10,
  },
  tileImage: { width: "100%", aspectRatio: 1, backgroundColor: colors.muted },
  tileName: { marginTop: 8, paddingHorizontal: 8, color: colors.navy, fontFamily: fonts.semibold, fontSize: 14 },
  tileMeta: { marginTop: 2, paddingHorizontal: 8, color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
});
