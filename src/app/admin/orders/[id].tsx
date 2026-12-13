import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "@/constants/theme";
import { FormScroll } from "@/components/form-scroll";
import { OrderProductSearch, type OrderProductPick } from "@/components/order-product-picker";
import { Button, Field, Message, ScreenLoader } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatINR } from "@/lib/money";
import { useSession } from "@/lib/session";

const UNITS = ["Pkt", "Pcs", "Dzn", "Bnd", "Set", "C.S."] as const;

type Line = {
  productId?: string | null;
  variantId?: string | null;
  image?: string | null;
  particular: string;
  quantity: string;
  unit: string;
  quotedRate: string;
  isManual?: boolean;
};

type SalesOrder = {
  id: string;
  reference: string;
  customerName: string;
  customerMobile: string;
  customerAddress: string | null;
  remarks: string | null;
  status: string;
  isEdited: boolean;
  createdAt: string;
  whatsappUrl?: string;
  versions: { versionNumber: number; snapshot: { lines?: Line[]; remarks?: string | null } | null }[];
};

function amount(line: Line) {
  const qty = Number(line.quantity);
  const rate = Number(line.quotedRate);
  if (!Number.isFinite(qty) || !Number.isFinite(rate)) return 0;
  return qty * rate;
}

export default function AdminOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { adminToken } = useSession();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [remarks, setRemarks] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const order = useQuery({
    queryKey: ["admin-sales-order", id, adminToken],
    enabled: Boolean(adminToken && id),
    queryFn: () => api<{ data: SalesOrder }>(`/api/v1/admin/sales-orders/${id}`, { bearer: adminToken }),
  });

  const latestLines = useMemo(() => {
    const row = order.data?.data;
    if (!row) return [];
    const version = row.isEdited ? 2 : 1;
    const snap = row.versions.find((item) => item.versionNumber === version)?.snapshot;
    return snap?.lines ?? [];
  }, [order.data?.data]);

  useEffect(() => {
    const row = order.data?.data;
    if (!row) return;
    setCustomerName(row.customerName);
    setCustomerMobile(row.customerMobile);
    setCustomerAddress(row.customerAddress ?? "");
    setRemarks(row.remarks ?? "");
    setLines(latestLines.map((line) => ({ ...line, quotedRate: line.quotedRate ?? "" })));
  }, [order.data?.data, latestLines]);

  if (!adminToken) return <Message text="Sign in as an admin to continue." />;
  if (order.isLoading) return <ScreenLoader />;
  if (order.isError) return <Message text={order.error.message} onRetry={() => order.refetch()} />;
  const row = order.data?.data;
  if (!row) return <Message text="Order not found." />;
  const current = row;

  const shown = editing ? lines : latestLines;
  const total = shown.reduce((sum, line) => sum + amount(line), 0);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function askDelete() {
    Alert.alert(
      `Delete ${current.reference}?`,
      `${current.customerName} will be removed from the sales book. This cannot be undone.`,
      [
        { text: "Keep order", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void removeOrder(),
        },
      ],
    );
  }

  async function removeOrder() {
    setBusy(true);
    setNotice("");
    try {
      await api(`/api/v1/admin/sales-orders/${current.id}`, { method: "DELETE", bearer: adminToken });
      await client.invalidateQueries({ queryKey: ["admin-sales-orders"] });
      await client.removeQueries({ queryKey: ["admin-sales-order", id] });
      router.replace("/admin/orders");
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "The order could not be deleted.");
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setNotice("");
    try {
      await api(`/api/v1/admin/sales-orders/${current.id}`, {
        method: "PATCH",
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
      await client.invalidateQueries({ queryKey: ["admin-sales-order", id] });
      await client.invalidateQueries({ queryKey: ["admin-sales-orders"] });
      setEditing(false);
      setNotice("Saved as version 2. The original booking stays on record.");
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "The order could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormScroll style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.head}>
        <Text style={styles.reference}>
          {row.reference}
          {row.isEdited ? " · EDITED" : ""}
        </Text>
        <Text style={styles.status}>{row.status}</Text>
      </View>
      <Text style={styles.hint}>
        {row.isEdited
          ? "You are looking at version 2. Further edits replace that version only."
          : "The first save is the original. The first edit becomes version 2."}
      </Text>

      {editing ? (
        <View style={styles.card}>
          <Field label="Customer name" value={customerName} onChangeText={setCustomerName} />
          <Field label="Mobile" value={customerMobile} onChangeText={setCustomerMobile} keyboardType="phone-pad" />
          <Field label="Address" value={customerAddress} onChangeText={setCustomerAddress} />
          <Field label="Remarks" value={remarks} onChangeText={setRemarks} />
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.name}>{row.customerName}</Text>
          <Text style={styles.meta}>{row.customerMobile}</Text>
          {row.customerAddress ? <Text style={styles.meta}>{row.customerAddress}</Text> : null}
          {row.remarks ? <Text style={styles.meta}>Remarks: {row.remarks}</Text> : null}
        </View>
      )}

      {editing ? (
        <OrderProductSearch
          onAdd={(pick: OrderProductPick) =>
            setLines((prev) => [
              ...prev,
              {
                productId: pick.productId,
                variantId: pick.variantId,
                image: pick.image,
                particular: pick.particular,
                quantity: pick.quantity || "1",
                unit: pick.unit,
                quotedRate: pick.quotedRate,
                isManual: false,
              },
            ])
          }
        />
      ) : null}

      {shown.map((line, index) => (
        <View key={`${line.particular}-${index}`} style={styles.card}>
          <View style={styles.lineHead}>
            {line.image ? <Image source={{ uri: line.image }} style={styles.lineImage} contentFit="cover" /> : null}
            <Text style={[styles.name, styles.lineName]}>{line.particular}</Text>
          </View>
          {editing ? (
            <>
              <View style={styles.pair}>
                <View style={styles.pairItem}>
                  <Field label="Qty" value={lines[index]?.quantity ?? line.quantity} onChangeText={(value) => updateLine(index, { quantity: value })} keyboardType="decimal-pad" />
                </View>
                <View style={styles.pairItem}>
                  <Field label="Rate" value={lines[index]?.quotedRate ?? ""} onChangeText={(value) => updateLine(index, { quotedRate: value })} keyboardType="decimal-pad" />
                </View>
              </View>
              <View style={styles.units}>
                {UNITS.map((item) => (
                  <Pressable key={item} style={[styles.unit, (lines[index]?.unit ?? line.unit) === item && styles.unitOn]} onPress={() => updateLine(index, { unit: item })}>
                    <Text style={[styles.unitText, (lines[index]?.unit ?? line.unit) === item && styles.unitTextOn]}>{item}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable disabled={lines.length === 1} onPress={() => setLines((prev) => prev.filter((_, i) => i !== index))}>
                <Text style={[styles.remove, lines.length === 1 && styles.removeOff]}>Remove</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.meta}>
              {line.quantity} {line.unit}
              {line.quotedRate ? ` @ ${formatINR(Number(line.quotedRate))}` : ""}
            </Text>
          )}
          {amount(editing ? lines[index] ?? line : line) > 0 ? (
            <Text style={styles.meta}>{formatINR(amount(editing ? lines[index] ?? line : line))}</Text>
          ) : null}
        </View>
      ))}

      {total > 0 ? <Text style={styles.total}>Total {formatINR(total)}</Text> : null}
      {editing ? (
        <>
          <Button label="Save version 2" onPress={save} busy={busy} />
          <Button label="Cancel" variant="outline" onPress={() => setEditing(false)} />
        </>
      ) : (
        <>
          <Button label="Edit order" variant="outline" onPress={() => setEditing(true)} />
          {row.whatsappUrl ? <Button label="Share on WhatsApp" onPress={() => void Linking.openURL(row.whatsappUrl!)} /> : null}
          <Pressable accessibilityRole="button" disabled={busy} onPress={askDelete} style={styles.deleteOrder}>
            <Text style={styles.deleteOrderText}>{busy ? "Deleting…" : "Delete order"}</Text>
          </Pressable>
        </>
      )}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  reference: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 22, flex: 1 },
  status: { color: colors.steel, fontFamily: fonts.semibold, fontSize: 13, textTransform: "capitalize" },
  hint: { color: colors.steel, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  card: { backgroundColor: colors.white, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 8 },
  lineHead: { flexDirection: "row", gap: 10, alignItems: "center" },
  lineImage: { width: 64, height: 64, borderRadius: 10, backgroundColor: colors.muted },
  lineName: { flex: 1 },
  name: { color: colors.navy, fontFamily: fonts.medium, fontSize: 16 },
  meta: { color: colors.steel, fontFamily: fonts.regular, fontSize: 14 },
  pair: { flexDirection: "row", gap: 10 },
  pairItem: { flex: 1 },
  units: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  unit: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.white },
  unitOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  unitText: { color: colors.navy, fontFamily: fonts.medium, fontSize: 12 },
  unitTextOn: { color: colors.white },
  remove: { color: colors.danger, fontFamily: fonts.medium, fontSize: 13 },
  removeOff: { opacity: 0.35 },
  total: { color: colors.navy, fontFamily: fonts.semibold, fontSize: 18 },
  notice: { color: colors.navy, fontFamily: fonts.medium, fontSize: 14 },
  deleteOrder: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius,
    borderWidth: 1,
    borderColor: "#f0c2c2",
    backgroundColor: colors.white,
  },
  deleteOrderText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 15 },
});
