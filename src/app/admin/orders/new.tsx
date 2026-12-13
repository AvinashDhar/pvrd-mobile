import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { FormScroll } from "@/components/form-scroll";
import { OrderProductSearch, type OrderProductPick } from "@/components/order-product-picker";
import { Button, Field, Message } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { useSession } from "@/lib/session";

const UNITS = ["Pkt", "Pcs", "Dzn", "Bnd", "Set", "C.S."] as const;

type Line = {
  key: string;
  productId?: string;
  variantId?: string | null;
  image?: string | null;
  particular: string;
  quantity: string;
  unit: (typeof UNITS)[number];
  quotedRate: string;
  isManual: boolean;
};

function lineKey() {
  return `line-${Math.random().toString(36).slice(2, 9)}`;
}

function lineAmount(line: Line) {
  const qty = Number(line.quantity);
  const rate = Number(line.quotedRate);
  if (!Number.isFinite(qty) || !Number.isFinite(rate)) return 0;
  return qty * rate;
}

export default function AdminNewOrderScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ name?: string; mobile?: string; address?: string }>();
  const { adminToken } = useSession();
  const [customerName, setCustomerName] = useState(params.name ?? "");
  const [customerMobile, setCustomerMobile] = useState(params.mobile ?? "");
  const [customerAddress, setCustomerAddress] = useState(params.address ?? "");
  const [remarks, setRemarks] = useState("");
  const [manualParticular, setManualParticular] = useState("");
  const [manualQty, setManualQty] = useState("1");
  const [manualUnit, setManualUnit] = useState<(typeof UNITS)[number]>("Pcs");
  const [manualRate, setManualRate] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const total = useMemo(() => lines.reduce((sum, line) => sum + lineAmount(line), 0), [lines]);

  if (!adminToken) return <Message text="Sign in as an admin to continue." />;

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  async function lookupCustomer() {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: { name: string; address?: string } | null }>(
        `/api/v1/admin/customers?mobile=${encodeURIComponent(customerMobile)}`,
        { bearer: adminToken },
      );
      if (result.data) {
        setCustomerName(result.data.name);
        if (result.data.address) setCustomerAddress(result.data.address);
        setNotice("Customer details loaded.");
      } else {
        setNotice("No account for that mobile. Enter a name and the order will create one.");
      }
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Lookup failed.");
    } finally {
      setBusy(false);
    }
  }

  function addProduct(pick: OrderProductPick) {
    setLines((prev) => [
      ...prev,
      {
        key: lineKey(),
        productId: pick.productId,
        variantId: pick.variantId,
        image: pick.image,
        particular: pick.particular,
        quantity: pick.quantity || "1",
        unit: pick.unit,
        quotedRate: pick.quotedRate,
        isManual: false,
      },
    ]);
    setNotice("Added to this order. Check the photo on the line before you save.");
  }

  function addManual() {
    if (!manualParticular.trim()) return;
    setLines((prev) => [
      ...prev,
      {
        key: lineKey(),
        particular: manualParticular.trim(),
        quantity: manualQty || "1",
        unit: manualUnit,
        quotedRate: manualRate,
        isManual: true,
      },
    ]);
    setManualParticular("");
    setManualQty("1");
    setManualRate("");
  }

  async function saveOrder() {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: { id: string; reference: string } }>("/api/v1/admin/sales-orders", {
        method: "POST",
        bearer: adminToken,
        body: JSON.stringify({
          customerName,
          customerMobile,
          customerAddress,
          remarks,
          lines: lines.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            image: line.image,
            particular: line.particular,
            quantity: line.quantity,
            unit: line.unit,
            quotedRate: line.quotedRate || null,
            isManual: line.isManual,
          })),
        }),
      });
      router.replace(`/admin/orders/${result.data.id}`);
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Order could not be saved.");
      setBusy(false);
    }
  }

  return (
    <FormScroll style={styles.screen} contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 28, gap: 12, paddingHorizontal: 16 }}>
      <Text style={styles.title}>Book order</Text>
      <Text style={styles.sub}>
        {lines.length} {lines.length === 1 ? "line" : "lines"}
        {total > 0 ? ` · ${formatINR(total)}` : ""}
      </Text>
      <Field label="Customer mobile" value={customerMobile} onChangeText={setCustomerMobile} keyboardType="phone-pad" />
      <Button label="Fetch customer" variant="outline" onPress={lookupCustomer} busy={busy} />
      <Field label="Customer name" value={customerName} onChangeText={setCustomerName} />
      <Field label="Address" value={customerAddress} onChangeText={setCustomerAddress} />
      <Field label="Remarks" value={remarks} onChangeText={setRemarks} />

      <OrderProductSearch onAdd={addProduct} />

      <Text style={styles.section}>Or a manual line</Text>
      <Field label="Particular" value={manualParticular} onChangeText={setManualParticular} placeholder="Unlisted item" />
      <View style={styles.pair}>
        <View style={styles.pairItem}>
          <Field label="Qty" value={manualQty} onChangeText={setManualQty} keyboardType="decimal-pad" />
        </View>
        <View style={styles.pairItem}>
          <Field label="Rate" value={manualRate} onChangeText={setManualRate} keyboardType="decimal-pad" placeholder="Optional" />
        </View>
      </View>
      <View style={styles.units}>
        {UNITS.map((item) => (
          <Pressable key={item} style={[styles.unit, manualUnit === item && styles.unitOn]} onPress={() => setManualUnit(item)}>
            <Text style={[styles.unitText, manualUnit === item && styles.unitTextOn]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Button label="Add manual line" variant="outline" onPress={addManual} />

      {lines.length > 0 ? <Text style={styles.section}>On this order</Text> : null}
      {lines.map((line, index) => (
        <View key={line.key} style={styles.card}>
          <View style={styles.lineHead}>
            {line.image ? (
              <Image source={{ uri: line.image }} style={styles.lineImage} contentFit="cover" />
            ) : (
              <View style={[styles.lineImage, styles.lineImageEmpty]}>
                <Text style={styles.lineImageEmptyText}>{line.isManual ? "Manual" : "No photo"}</Text>
              </View>
            )}
            <View style={styles.lineCopy}>
              <Text style={styles.cardTitle}>{line.particular}</Text>
              <Text style={styles.cardMeta}>{line.isManual ? "Manual line" : "Catalogue"}</Text>
            </View>
          </View>
          <View style={styles.pair}>
            <View style={styles.pairItem}>
              <Field label="Qty" value={line.quantity} onChangeText={(value) => updateLine(index, { quantity: value })} keyboardType="decimal-pad" />
            </View>
            <View style={styles.pairItem}>
              <Field label="Rate" value={line.quotedRate} onChangeText={(value) => updateLine(index, { quotedRate: value })} keyboardType="decimal-pad" />
            </View>
          </View>
          <View style={styles.units}>
            {UNITS.map((item) => (
              <Pressable key={item} style={[styles.unit, line.unit === item && styles.unitOn]} onPress={() => updateLine(index, { unit: item })}>
                <Text style={[styles.unitText, line.unit === item && styles.unitTextOn]}>{item}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.cardMeta}>{lineAmount(line) > 0 ? formatINR(lineAmount(line)) : "No amount yet"}</Text>
          <Pressable onPress={() => setLines((prev) => prev.filter((_, i) => i !== index))}>
            <Text style={styles.remove}>Remove</Text>
          </Pressable>
        </View>
      ))}

      <Button label={total > 0 ? `Save order · ${formatINR(total)}` : "Save order"} onPress={saveOrder} busy={busy} />
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  section: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16, marginTop: 8 },
  pair: { flexDirection: "row", gap: 10 },
  pairItem: { flex: 1 },
  units: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  unit: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.white },
  unitOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  unitText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  unitTextOn: { color: colors.white },
  card: { backgroundColor: colors.white, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 8 },
  lineHead: { flexDirection: "row", gap: 10, alignItems: "center" },
  lineCopy: { flex: 1, minWidth: 0, gap: 2 },
  lineImage: { width: 64, height: 64, borderRadius: 10, backgroundColor: colors.muted },
  lineImageEmpty: { alignItems: "center", justifyContent: "center", padding: 4 },
  lineImageEmptyText: { color: colors.steel, fontFamily: fonts.medium, fontSize: 10, textAlign: "center" },
  cardTitle: { color: colors.navy, fontFamily: fonts.medium, fontSize: 15 },
  cardMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13 },
  remove: { color: colors.danger, fontFamily: fonts.medium, fontSize: 13 },
  notice: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
});
