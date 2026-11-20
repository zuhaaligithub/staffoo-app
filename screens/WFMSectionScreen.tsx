import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { ChevronLeft, Search } from "lucide-react-native";
import BottomTab from "./BottomTab";
import type { WfmSectionKey } from "./WFMToolsScreen";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "#312f2f",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166,190,78,0.16)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  danger: "#F87171",
  warning: "#F5A623",
  blue: "#4B9EF5",
  purple: "#A78BFA",
  slate: "#8C9BB5",
  amber: "#D9792B",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type Props = { navigation: any; route: any };

const SECTIONS: Record<
  WfmSectionKey,
  { title: string; subtitle: string; searchHint: string; empty: string }
> = {
  leave: {
    title: "Leave Management",
    subtitle: "Overview of staff leave requests",
    searchHint: "Search leave requests...",
    empty: "No leave requests found",
  },
  holidays: {
    title: "Public Holidays",
    subtitle: "Overview of public holidays",
    searchHint: "Search public holidays...",
    empty: "No public holidays found",
  },
  staff: {
    title: "Staffoo Staff",
    subtitle: "Overview of staff members",
    searchHint: "Search staff...",
    empty: "No staff members found",
  },
  sites: {
    title: "Sites",
    subtitle: "Overview of sites",
    searchHint: "Search sites...",
    empty: "No sites found",
  },
};

/**
 * One screen for all four WFM sections (route "WFMSection", param `section`).
 * TODO: load `items` for each section from your API, then render them in the
 * list area below. Until then each section shows its empty state.
 */
export default function WFMSectionScreen({ navigation, route }: Props) {
  const key: WfmSectionKey = route?.params?.section || "leave";
  const cfg = SECTIONS[key] || SECTIONS.leave;
  const [query, setQuery] = useState("");
  const items: any[] = []; // ← replace with API data

  const filtered = items.filter((i) =>
    JSON.stringify(i).toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <ChevronLeft size={24} color={COLORS.text} strokeWidth={2.5} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{cfg.title}</Text>
          <Text style={styles.sub}>{cfg.subtitle}</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Search size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.input}
          placeholder={cfg.searchHint}
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{cfg.empty}</Text>
        </View>
      ) : null}
      {/* <BottomTab navigation={navigation} activeTab="Profile" /> */}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  backBtn: { marginRight: 12 },
  title: { fontSize: 20, fontWeight: "700", color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    margin: 16,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  input: { flex: 1, color: COLORS.text, paddingVertical: 12, marginLeft: 8 },
  empty: { alignItems: "center", marginTop: 60 },
  emptyText: { color: COLORS.textMuted, fontSize: 15 },
});
