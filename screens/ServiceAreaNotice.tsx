import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Map as MapIcon } from "lucide-react-native";

/**
 * States we currently operate in. Edit this list (abbreviations) to change
 * where the notice shows and what it says.
 */
export const SERVICE_STATES = ["VIC", "NSW"];

const STATE_FULL_NAMES: Record<string, string> = {
  VIC: "Victoria",
  NSW: "New South Wales",
  QLD: "Queensland",
  SA: "South Australia",
  WA: "Western Australia",
  TAS: "Tasmania",
  ACT: "Australian Capital Territory",
  NT: "Northern Territory",
};

/** "vic" | "VIC" | "Victoria" → "VIC" ("" if unknown) */
export const toStateAbbr = (state?: string | null): string => {
  const t = String(state || "").trim();
  if (!t) return "";
  const upper = t.toUpperCase();
  if (STATE_FULL_NAMES[upper]) return upper;
  const hit = Object.entries(STATE_FULL_NAMES).find(
    ([, full]) => full.toLowerCase() === t.toLowerCase(),
  );
  return hit ? hit[0] : "";
};

export const isServiceState = (state?: string | null): boolean => {
  const raw = String(state || "").trim();
  // empty state → don't warn
  if (!raw) return true;
  const abbr = toStateAbbr(raw);
  // a state we don't recognise (e.g. "Punjab") is outside the service area
  if (!abbr) return false;
  return SERVICE_STATES.includes(abbr);
};

const joinNames = (names: string[]) =>
  names.length <= 1
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

type Props = {
  /** The user's state, abbreviation or full name */
  state?: string | null;
  style?: any;
};

/** Orange "Service Area Notice" – renders nothing for supported/empty states */
export default function ServiceAreaNotice({ state, style }: Props) {
  const raw = String(state || "").trim();
  if (!raw || isServiceState(raw)) return null;

  const abbr = toStateAbbr(raw);
  // known AU state -> full name, otherwise show the state as saved (e.g. Punjab)
  const stateName = abbr ? STATE_FULL_NAMES[abbr] : raw;
  const operating = joinNames(SERVICE_STATES.map((a) => STATE_FULL_NAMES[a]));

  return (
    <View style={[styles.box, style]}>
      <View style={styles.iconWrap}>
        <MapIcon size={20} color="#E8742A" />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Service Area Notice</Text>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{stateName}</Text>
          </View>
        </View>
        <Text style={styles.body}>
          We are currently not operating in your state ({stateName}). We are
          currently operating in {operating}. Stay with us until we start
          operating in your area!
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: "rgba(232,116,42,0.45)",
    borderLeftColor: "#E8742A",
    backgroundColor: "rgba(232,116,42,0.12)",
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(232,116,42,0.18)",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  title: { color: "#F6B787", fontSize: 14, fontWeight: "800" },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(232,116,42,0.55)",
    backgroundColor: "rgba(232,116,42,0.15)",
  },
  pillText: { color: "#F6B787", fontSize: 11, fontWeight: "700" },
  body: { color: "#F3D3BC", fontSize: 12.5, lineHeight: 18 },
});
