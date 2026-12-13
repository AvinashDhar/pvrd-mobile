import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, radius } from "@/constants/theme";
import { FormScroll } from "@/components/form-scroll";
import { Button, Field, Message, ScreenLoader } from "@/components/ui";
import { ApiError, api, type ProductList } from "@/lib/api";
import { useSession } from "@/lib/session";

const UNITS = ["Pkt", "Pcs", "Dzn", "Bnd", "Set", "C.S."] as const;

type Line = {
  productId?: string;
  particular: string;
  quantity: string;
  unit: (typeof UNITS)[number];
  quotedRate: string;
  isManual: boolean;
};

export default function AdminNewOrderScreen() {
  const insets = useSafeAreaInsets();
  const { adminToken } = useSession();
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [remarks, setRemarks] = useState("");
  const [manualParticular, setManualParticular] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [unit, setUnit] = useState<(typeof UNITS)[number]>("Pcs");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const products = useQuery({
    queryKey: ["admin-order-products", query],
    enabled: Boolean(adminToken),
    queryFn: () => api<ProductList>(`/api/v1/products?limit=12${query ? `&q=${encodeURIComponent(query)}` : ""}`),
  });

  const summary = useMemo(() => `${lines.length} line(s)`, [lines.length]);

  if (!adminToken) return <Message text="Admin OTP session required." />;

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
        setNotice("No registered customer — enter name to create with the order.");
      }
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Lookup failed.");
    } finally {
      setBusy(false);
    }
  }

  function addProduct(product: { id: string; name: string; brand?: string; price?: number | null; mrp: number | null }) {
    setLines((prev) => [
      ...prev,
      {
        productId: product.id,
        particular: product.brand ? `${product.brand} ${product.name}` : product.name,
        quantity: qty || "1",
        unit,
        quotedRate: rate || String(product.price ?? product.mrp ?? ""),
        isManual: false,
      },
    ]);
  }

  function addManual() {
    if (!manualParticular.trim()) return;
    setLines((prev) => [
      ...prev,
      {
        particular: manualParticular.trim(),
        quantity: qty || "1",
        unit,
        quotedRate: rate,
        isManual: true,
      },
    ]);
    setManualParticular("");
  }

  async function saveOrder() {
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ data: { reference: string; whatsappUrl: string } }>("/api/v1/admin/sales-orders", {
        method: "POST",
        bearer: adminToken,
        body: JSON.stringify({
          customerName,
          customerMobile,
          customerAddress,
          remarks,
          lines: lines.map((line) => ({
            productId: line.productId,
            particular: line.particular,
            quantity: line.quantity,
            unit: line.unit,
            quotedRate: line.quotedRate || null,
            isManual: line.isManual,
          })),
        }),
      });
      setNotice(`Saved ${result.data.reference}`);
      if (result.data.whatsappUrl) {
        await Linking.openURL(result.data.whatsappUrl);
      }
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "Order could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormScroll style={styles.screen} contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 28, gap: 12, paddingHorizontal: 16 }}>
      <Text style={styles.title}>Book order</Text>
      <Text style={styles.sub}>{summary}</Text>
      <Field label="Customer mobile" value={customerMobile} onChangeText={setCustomerMobile} keyboardType="phone-pad" />
      <Button label="Fetch customer" variant="outline" onPress={lookupCustomer} busy={busy} />
      <Field label="Customer name" value={customerName} onChangeText={setCustomerName} />
      <Field label="Address" value={customerAddress} onChangeText={setCustomerAddress} />
      <Field label="Remarks" value={remarks} onChangeText={setRemarks} />

      <Text style={styles.section}>Line defaults</Text>
      <Field label="Qty" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
      <Field label="Quoted rate (optional)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
      <View style={styles.units}>
        {UNITS.map((item) => (
          <Pressable key={item} style={[styles.unit, unit === item && styles.unitOn]} onPress={() => setUnit(item)}>
            <Text style={[styles.unitText, unit === item && styles.unitTextOn]}>{item}</Text>
          </Pressable>
        ))}
      </View>

      <Field label="Search products" value={query} onChangeText={setQuery} />
      {products.isLoading ? <ScreenLoader /> : null}
      {(products.data?.data ?? []).slice(0, 8).map((product) => (
        <Pressable key={product.id} style={styles.card} onPress={() => addProduct(product)}>
          <Text style={styles.cardTitle}>{product.name}</Text>
          <Text style={styles.cardMeta}>Tap to add · {product.brand}</Text>
        </Pressable>
      ))}

      <Field label="Manual particular" value={manualParticular} onChangeText={setManualParticular} />
      <Button label="Add manual line" variant="outline" onPress={addManual} />

      {lines.map((line, index) => (
        <View key={`${line.particular}-${index}`} style={styles.card}>
          <Text style={styles.cardTitle}>{line.particular}</Text>
          <Text style={styles.cardMeta}>
            {line.quantity} {line.unit}
            {line.quotedRate ? ` @ ₹${line.quotedRate}` : ""}
          </Text>
          <Pressable onPress={() => setLines((prev) => prev.filter((_, i) => i !== index))}>
            <Text style={styles.remove}>Remove</Text>
          </Pressable>
        </View>
      ))}

      <Button label="Save order" onPress={saveOrder} busy={busy} />
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 24 },
  sub: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  section: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 16, marginTop: 8 },
  units: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  unit: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.white,
  },
  unitOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  unitText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 13 },
  unitTextOn: { color: colors.white },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  cardTitle: { color: colors.navy, fontFamily: fonts.medium, fontSize: 15 },
  cardMeta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 12 },
  remove: { color: colors.danger, fontFamily: fonts.medium, fontSize: 13, marginTop: 4 },
  notice: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
});
