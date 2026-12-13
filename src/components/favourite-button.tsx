import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { colors } from "@/constants/theme";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/session";

export function FavouriteButton({
  productId,
  variantId = null,
  initial = false,
  compact = false,
  onToggled,
}: {
  productId: string;
  variantId?: string | null;
  initial?: boolean;
  compact?: boolean;
  onToggled?: (favourited: boolean) => void;
}) {
  const { token, adminToken } = useSession();
  const client = useQueryClient();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  const heartScale = useSharedValue(1);
  const pulseScale = useSharedValue(0.8);
  const pulseOpacity = useSharedValue(0);

  useEffect(() => {
    setOn(initial);
  }, [initial, productId, variantId]);

  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
    transform: [{ scale: pulseScale.value }],
  }));

  function playAnimation(next: boolean) {
    if (next) {
      heartScale.value = withSequence(
        withTiming(0.72, { duration: 70 }),
        withSpring(1.28, { damping: 9, stiffness: 280 }),
        withSpring(1, { damping: 14, stiffness: 220 }),
      );
      pulseScale.value = 0.75;
      pulseOpacity.value = 0.55;
      pulseScale.value = withTiming(1.65, { duration: 340 });
      pulseOpacity.value = withTiming(0, { duration: 340 });
      return;
    }
    heartScale.value = withSequence(
      withTiming(0.8, { duration: 80 }),
      withSpring(1, { damping: 14, stiffness: 240 }),
    );
  }

  async function toggle() {
    if (!token) {
      if (adminToken) {
        Alert.alert("Customer account", "Favourites are saved on a customer account. This admin session is for prices and orders.");
        return;
      }
      router.push({ pathname: "/login", params: { notice: "favourites" } });
      return;
    }
    if (busy) return;
    const previous = on;
    const optimistic = !previous;
    setOn(optimistic);
    playAnimation(optimistic);
    setBusy(true);
    try {
      const body = await api<{ favourited: boolean }>("/api/v1/favourites", {
        method: "POST",
        body: JSON.stringify({ productId, variantId: variantId ?? null }),
      });
      const resolved = Boolean(body.favourited);
      setOn(resolved);
      if (onToggled) {
        onToggled(resolved);
      } else {
        await client.invalidateQueries({ queryKey: ["favourites"] });
      }
      void Promise.all([
        client.invalidateQueries({ queryKey: ["product", productId] }),
        client.invalidateQueries({ queryKey: ["products"] }),
        client.invalidateQueries({ queryKey: ["featured-products"] }),
        client.invalidateQueries({ queryKey: ["most-liked"] }),
      ]);
    } catch (caught) {
      setOn(previous);
      if (caught instanceof ApiError && caught.status === 401) {
        router.push({ pathname: "/login", params: { notice: "favourites" } });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? "Remove from favourites" : "Add to favourites"}
      accessibilityState={{ selected: on, busy }}
      hitSlop={8}
      onPress={(event) => {
        event.stopPropagation?.();
        void toggle();
      }}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compact,
        on && styles.on,
        pressed && styles.pressed,
      ]}
    >
      <Animated.View pointerEvents="none" style={[styles.pulse, compact && styles.pulseCompact, pulseStyle]} />
      <Animated.View style={heartStyle}>
        <SymbolView
          name={
            on
              ? { ios: "heart.fill", android: "favorite", web: "favorite" }
              : { ios: "heart", android: "favorite_border", web: "favorite_border" }
          }
          tintColor={on ? "#E11D48" : colors.navy}
          size={compact ? 15 : 18}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: "rgba(0,60,108,0.12)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#001F3D",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  compact: {
    width: 30,
    height: 30,
    borderRadius: 15,
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  on: {
    borderColor: "#FECDD3",
    backgroundColor: "#FFF1F2",
  },
  pressed: {
    opacity: 0.85,
  },
  pulse: {
    position: "absolute",
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: "#E11D48",
  },
  pulseCompact: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
});
