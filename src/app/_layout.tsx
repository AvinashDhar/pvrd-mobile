import { useEffect } from "react";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { colors, fonts } from "@/constants/theme";
import { SearchProvider } from "@/components/search-sheet";
import { SessionProvider } from "@/lib/session";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

export default function RootLayout() {
  const [loaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <SearchProvider>
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.navy,
                headerTitleStyle: { fontFamily: fonts.semibold },
                headerShadowVisible: false,
                headerBackButtonDisplayMode: "minimal",
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="explore" options={{ title: "Explore" }} />
              <Stack.Screen name="product/[id]" options={{ title: "Product" }} />
              <Stack.Screen name="products/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="favourites" options={{ title: "Favourites" }} />
              <Stack.Screen name="menu/[slug]" options={{ title: "Menu" }} />
              <Stack.Screen name="account" options={{ title: "My Profile" }} />
              <Stack.Screen name="catalogues" options={{ title: "Catalogues" }} />
              <Stack.Screen name="quote" options={{ title: "Quotation bucket" }} />
              <Stack.Screen name="quotes/index" options={{ title: "My quotations" }} />
              <Stack.Screen name="quotes/[id]" options={{ title: "Quotation" }} />
              <Stack.Screen name="login" options={{ title: "Sign in" }} />
              <Stack.Screen name="signup" options={{ title: "Sign up" }} />
              <Stack.Screen name="admin/index" options={{ title: "Admin" }} />
              <Stack.Screen name="admin/users/index" options={{ title: "Users" }} />
              <Stack.Screen name="admin/users/new" options={{ title: "New user" }} />
              <Stack.Screen name="admin/users/[id]" options={{ title: "User" }} />
              <Stack.Screen name="admin/orders/index" options={{ title: "Sales Orders" }} />
              <Stack.Screen name="admin/orders/new" options={{ title: "Book Order" }} />
              <Stack.Screen name="admin/orders/[id]" options={{ title: "Order" }} />
            </Stack>
          </SearchProvider>
        </SessionProvider>
      </QueryClientProvider>
    </KeyboardProvider>
  );
}
