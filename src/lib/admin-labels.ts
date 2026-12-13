import { colors } from "@/constants/theme";

export function roleLabel(type: string) {
  if (type === "retailer") return "Retailer";
  if (type === "contractor") return "Carpenter";
  if (type === "consumer") return "Consumer";
  return type;
}

export function statusColor(status: string) {
  if (status === "active") return "#078A4C";
  if (status === "pending") return "#9A6700";
  if (status === "blocked") return colors.danger;
  return colors.steel;
}
