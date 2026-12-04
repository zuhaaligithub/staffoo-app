import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  ArrowRight,
  CalendarDays,
  CalendarCheck,
  Users,
  MapPin,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import BottomTab from "./BottomTab";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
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

type Props = { navigation: any };

export type WfmSectionKey = "leave" | "holidays" | "staff" | "sites";

const TOOLS: {
  key: WfmSectionKey;
  tag: string;
  title: string;
  description: string;
  Icon: any;
  accent: string;
}[] = [
  {
    key: "leave",
    accent: COLORS.lime,
    tag: "LEAVE",
    title: "Leave Management",
    description: "Staff leave requests overview.",
    Icon: CalendarDays,
  },
  {
    key: "holidays",
    accent: COLORS.warning,
    tag: "HOLIDAYS",
    title: "Public Holidays",
    description: "Public holidays overview.",
    Icon: CalendarCheck,
  },
  // {
  //   key: "staff",
  //   accent: COLORS.primaryLight,
  //   tag: "STAFF",
  //   title: "Staffoo Staff",
  //   description: "Staff members overview.",
  //   Icon: Users,
  // },
  {
    key: "sites",
    accent: COLORS.blue,
    tag: "SITES",
    title: "Sites",
    description: "Sites overview.",
    Icon: MapPin,
  },
];

export default function WFMToolsScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <GradientBox
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
            >
              <ChevronLeft size={20} color={COLORS.text} strokeWidth={2.5} />
            </TouchableOpacity>

            <View style={styles.eyebrowRow}>
              <View style={styles.dot} />
              <Text style={styles.eyebrow}>TOOLS</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>WFM Tools</Text>
          <Text style={styles.heroSub}>
            Leave tools and registered staff are managed here.
          </Text>
        </GradientBox>

        {/* 2 cards per row */}
        <View style={styles.grid}>
          {TOOLS.map(({ key, tag, title, description, Icon, accent }) => (
            <TouchableOpacity
              key={key}
              activeOpacity={0.85}
              style={styles.card}
              onPress={() =>
                key === "leave"
                  ? navigation.navigate("WFMLeave")
                  : key === "holidays"
                  ? navigation.navigate("WFMHolidays")
                  : key === "sites"
                  ? navigation.navigate("WFMSites")
                  : key === "staff"
                  ? navigation.navigate("WFMStaff")
                  : navigation.navigate("WFMSection", { section: key })
              }
            >
              {/* Icon + tag */}
              <View style={styles.cardTop}>
                <View
                  style={[styles.iconWrap, { backgroundColor: `${accent}22` }]}
                >
                  <Icon size={14} color={accent} strokeWidth={2.2} />
                </View>
                <View style={[styles.tag, { borderColor: accent }]}>
                  <Text style={[styles.tagText, { color: accent }]}>{tag}</Text>
                </View>
              </View>

              <Text style={styles.cardTitle} numberOfLines={2}>
                {title}
              </Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {description}
              </Text>

              <View
                style={[styles.accessRow, { backgroundColor: `${accent}18` }]}
              >
                <Text style={[styles.accessText, { color: accent }]}>
                  Access Now
                </Text>
                <View style={[styles.arrowBtn, { backgroundColor: accent }]}>
                  <ArrowRight size={14} color="#050807" />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? 10 : 0,
  },
  scroll: { padding: 12, paddingBottom: 90, paddingTop: 20 },
  hero: {
    borderRadius: 24,
    padding: 14,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  eyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 6,
  },
  eyebrow: {
    color: COLORS.lime,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },

  // ── 2-column grid ──
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48.5%",
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tagText: { fontSize: 8, fontWeight: "800", letterSpacing: 0.8 },
  cardTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    lineHeight: 18,
  },
  cardDesc: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 15,
  },
  accessRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  accessText: {
    fontSize: 12,
    fontWeight: "800",
    // color comes from accent inline
  },
  arrowBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
