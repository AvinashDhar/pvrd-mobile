import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/constants/theme";
import type { FeedPost } from "@/lib/api";

function relativeTime(value: string) {
  const then = new Date(value).getTime();
  if (!Number.isFinite(then)) return "";
  const delta = Date.now() - then;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (delta < minute) return "Just now";
  if (delta < hour) {
    const count = Math.floor(delta / minute);
    return `${count} ${count === 1 ? "minute" : "minutes"} ago`;
  }
  if (delta < day) {
    const count = Math.floor(delta / hour);
    return `${count} ${count === 1 ? "hour" : "hours"} ago`;
  }
  if (delta < 7 * day) {
    const count = Math.floor(delta / day);
    return `${count} ${count === 1 ? "day" : "days"} ago`;
  }
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(then);
}

function Photos({ images }: { images: string[] }) {
  const shown = images.slice(0, 4);
  const extra = images.length - shown.length;

  if (shown.length === 1) {
    return <Image source={{ uri: shown[0] }} style={styles.single} contentFit="cover" />;
  }

  if (shown.length === 3) {
    return (
      <View style={styles.trio}>
        <Image source={{ uri: shown[0] }} style={styles.trioMain} contentFit="cover" />
        <View style={styles.trioSide}>
          <Image source={{ uri: shown[1] }} style={styles.trioSideImage} contentFit="cover" />
          <View style={styles.trioSideImage}>
            <Image source={{ uri: shown[2] }} style={styles.fill} contentFit="cover" />
            {extra > 0 ? (
              <View style={styles.more}>
                <Text style={styles.moreText}>+{extra}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  const rows = shown.length === 2 ? [shown] : [shown.slice(0, 2), shown.slice(2)];
  return (
    <View style={styles.grid}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.gridRow}>
          {row.map((uri, index) => {
            const last = rowIndex === rows.length - 1 && index === row.length - 1;
            return (
              <View key={uri} style={styles.gridCell}>
                <Image source={{ uri }} style={styles.fill} contentFit="cover" />
                {last && extra > 0 ? (
                  <View style={styles.more}>
                    <Text style={styles.moreText}>+{extra}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function FeedPostCard({
  post,
  companyName,
  logoUrl,
  onOpen,
}: {
  post: FeedPost;
  companyName: string;
  logoUrl: string | null;
  onOpen: (post: FeedPost) => void;
}) {
  return (
    <View style={styles.card}>
      {post.pinned ? (
        <View style={styles.pinnedRow}>
          <SymbolView name={{ ios: "pin.fill", android: "push_pin", web: "push_pin" }} tintColor="#65676B" size={13} />
          <Text style={styles.pinnedText}>Pinned post</Text>
        </View>
      ) : null}
      <View style={[styles.header, post.pinned ? styles.headerPinned : null]}>
        <View style={styles.avatar}>
          <Image
            source={logoUrl ? { uri: logoUrl } : require("@/assets/images/icon.png")}
            style={styles.avatarImage}
            contentFit="contain"
          />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={1}>
            {companyName}
          </Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>{relativeTime(post.publishedAt)}</Text>
            <Text style={styles.metaText}>·</Text>
            <SymbolView name={{ ios: "globe", android: "public", web: "public" }} tintColor="#65676B" size={12} />
          </View>
        </View>
      </View>
      <View style={styles.copy}>
        {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
        <Text style={styles.body}>{post.body}</Text>
      </View>
      {post.images.length > 0 ? <Photos images={post.images} /> : null}
      {post.cta ? (
        <Pressable accessibilityRole="button" onPress={() => onOpen(post)} style={({ pressed }) => [styles.link, pressed && styles.linkPressed]}>
          <Text style={styles.linkKicker}>OM PVRD</Text>
          <Text style={styles.linkLabel}>{post.cta.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  pinnedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  pinnedText: { fontFamily: fonts.semibold, fontSize: 13, color: "#65676B" },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 12 },
  headerPinned: { paddingTop: 8 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: 28, height: 28 },
  headerText: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: "#050505" },
  meta: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 16, color: "#65676B" },
  copy: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 4 },
  title: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, color: "#050505" },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: "#050505" },
  single: { width: "100%", aspectRatio: 3 / 2, backgroundColor: "#E4E6EB" },
  trio: { flexDirection: "row", height: 304, gap: 2, backgroundColor: "#F0F2F5" },
  trioMain: { flex: 1, height: "100%", backgroundColor: "#E4E6EB" },
  trioSide: { flex: 1, gap: 2 },
  trioSideImage: { flex: 1, backgroundColor: "#E4E6EB" },
  grid: { gap: 2, backgroundColor: "#F0F2F5" },
  gridRow: { flexDirection: "row", gap: 2 },
  gridCell: { flex: 1, aspectRatio: 1, backgroundColor: "#E4E6EB" },
  fill: { width: "100%", height: "100%" },
  more: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  moreText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 28 },
  link: { backgroundColor: "#F0F2F5", paddingHorizontal: 16, paddingVertical: 12 },
  linkPressed: { backgroundColor: "#E4E6EB" },
  linkKicker: {
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: "#65676B",
  },
  linkLabel: { marginTop: 2, fontFamily: fonts.semibold, fontSize: 15, color: "#050505" },
});
