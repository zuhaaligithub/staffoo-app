import React from "react";
import { Check, CheckCheck } from "lucide-react-native";

export type TickStatus = "sent" | "delivered" | "read";

// 1 grey tick  = sent (receiver offline)
// 2 grey ticks = delivered (receiver online)
// 2 blue ticks = read
export const tickStatus = (
  read: boolean,
  receiverOnline: boolean,
): TickStatus => (read ? "read" : receiverOnline ? "delivered" : "sent");

const GREY = "#9AA9A6";
const BLUE = "#34B7F1";

export default function MessageTicks({
  status,
  size = 14,
}: {
  status: TickStatus;
  size?: number;
}) {
  if (status === "sent") return <Check size={size} color={GREY} />;
  return <CheckCheck size={size} color={status === "read" ? BLUE : GREY} />;
}
