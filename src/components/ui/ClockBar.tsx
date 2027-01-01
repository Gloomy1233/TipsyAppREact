import { useIsFocused } from "@react-navigation/native";
import { StatusBar, type StatusBarProps } from "expo-status-bar";
import React from "react";

/**
 * The phone's clock and battery, for one page. Only while the page is in front:
 * a page underneath would otherwise keep its white clock on the light page above it.
 */
export function ClockBar(props: StatusBarProps) {
  return useIsFocused() ? <StatusBar {...props} /> : null;
}
