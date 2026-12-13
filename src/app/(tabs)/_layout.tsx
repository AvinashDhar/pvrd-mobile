import { NativeTabs } from "expo-router/native-tabs";
import { colors } from "@/constants/theme";

export default function TabLayout() {
  return (
    <NativeTabs
      backgroundColor={colors.white}
      blurEffect="none"
      shadowColor={colors.border}
      disableTransparentOnScrollEdge
      indicatorColor={colors.muted}
      labelStyle={{ selected: { color: colors.navy }, default: { color: colors.steel } }}
      iconColor={{ default: colors.steel, selected: colors.navy }}
      tintColor={colors.navy}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="categories">
        <NativeTabs.Trigger.Label>Category</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.grid.2x2" md="grid_view" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="products">
        <NativeTabs.Trigger.Label>Products</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shippingbox" md="inventory_2" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="news">
        <NativeTabs.Trigger.Label>News Feed</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "newspaper", selected: "newspaper.fill" }} md="newspaper" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="cart">
        <NativeTabs.Trigger.Label>Cart</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "cart", selected: "cart.fill" }} md="shopping_cart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
