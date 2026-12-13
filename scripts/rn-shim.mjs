import React from "react";

export function View({ children }) {
  return React.createElement("div", null, children);
}

export function Text({ children }) {
  return React.createElement("span", null, children);
}

export function Pressable({ children, accessibilityLabel, accessibilityState }) {
  return React.createElement(
    "button",
    { type: "button", "aria-label": accessibilityLabel, "aria-pressed": accessibilityState?.selected ? "true" : "false" },
    children,
  );
}

export const StyleSheet = { create: (styles) => styles };
