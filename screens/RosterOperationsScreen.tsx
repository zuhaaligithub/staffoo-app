import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  RefreshControl,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowRight,
  ChevronLeft,
  Zap,
  CalendarDays,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { useFocusEffect } from "@react-navigation/native";
import BrandLoader from "./BrandLoader";
import { BASE_URL } from "../services/authApi";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const H_PAD = 16;
const GAP = 12;
const CARD_W = (SCREEN_WIDTH - H_PAD * 2 - GAP) / 2;

const COLORS = {
  background: "#050807",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  lime: "#A6BE4E",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  danger: "#F87171",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
};

// Display order (same as web)
const STATES: { code: string; name: string }[] = [
  { code: "VIC", name: "Victoria" },
  { code: "NSW", name: "New South Wales" },
  { code: "QLD", name: "Queensland" },
  { code: "TAS", name: "Tasmania" },
  { code: "WA", name: "Western Australia" },
  { code: "SA", name: "South Australia" },
  { code: "ACT", name: "ACT" },
  { code: "NT", name: "Northern Territory" },
];

// Always shown with the coloured background
const HIGHLIGHTED = ["VIC", "NSW"];

// Contractors (resource partners) only see these states
const CONTRACTOR_STATES = ["VIC", "NSW"];

type Counts = { jobs: number; uncovered: number; covered: number };
type StateRow = { state: string; today: Counts; week: Counts; total: Counts };

const EMPTY: Counts = { jobs: 0, uncovered: 0, covered: 0 };

const pad = (n: number) => String(n).padStart(2, "0");
// API expects MM-DD-YYYY
const fmtMMDDYYYY = (d: Date) =>
  `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}`;

const getMonday = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const diff = (x.getDay() + 6) % 7; // Mon = 0
  x.setDate(x.getDate() - diff);
  return x;
};

export default function RosterOperationsScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState<Record<string, StateRow>>({});
  const [weekLabel, setWeekLabel] = useState("");
  const [totalHours, setTotalHours] = useState<number | null>(null);
  const [unpublished, setUnpublished] = useState<number | null>(null);
  const [isContractor, setIsContractor] = useState(false);

  // contractor -> only Victoria + New South Wales, admin -> all states
  const visibleStates = isContractor
    ? STATES.filter((s) => CONTRACTOR_STATES.includes(s.code))
    : STATES;

  const load = async () => {
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const userStr = await AsyncStorage.getItem("user");
      if (!token || !userStr) return;
      const user = JSON.parse(userStr);

      const userType = String(
        user?.user_type ?? user?.userType ?? user?.user?.user_type ?? "",
      )
        .toLowerCase()
        .trim();
      const contractor = userType === "contractor";
      setIsContractor(contractor);
      const stateList = contractor
        ? STATES.filter((s) => CONTRACTOR_STATES.includes(s.code))
        : STATES;

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      };

      const monday = getMonday(new Date());
      const sunday = new Date(monday.getTime() + 6 * 86400000);

      const [jobsRes, sitesRes] = await Promise.allSettled([
        axios.get(`${BASE_URL}/state-jobs`, { headers }),
        axios.post(
          `${BASE_URL}/fetch-customer-sites`,
          {
            user_id: [user.id], // logged-in user id (e.g. 48)
            states: stateList.map((s) => s.code.toLowerCase()),
            start: fmtMMDDYYYY(monday),
            end: fmtMMDDYYYY(sunday),
            roster_id: "1",
          },
          { headers },
        ),
      ]);

      if (jobsRes.status === "fulfilled" && jobsRes.value.data?.success) {
        const d = jobsRes.value.data.data;
        const map: Record<string, StateRow> = {};
        (d?.states || []).forEach((s: any) => {
          map[String(s.state).toUpperCase()] = {
            state: s.state,
            today: s.today || EMPTY,
            week: s.week || EMPTY,
            total: s.total || EMPTY,
          };
        });
        setRows(map);
      }

      if (sitesRes.status === "fulfilled" && sitesRes.value.data?.success) {
        const r = sitesRes.value.data;
        setTotalHours(Number(r.total_hours ?? 0));
        setUnpublished(Number(r.unpublish_shift_count ?? 0));
      }

      const f = (d: Date) =>
        d.toLocaleDateString("en-AU", { day: "numeric", month: "short" });
      setWeekLabel(`${f(monday)} – ${f(sunday)}`);
    } catch (e) {
      console.log("Roster operations load error:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, []),
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const openState = (code: string) =>
    navigation.navigate("StateRoster", { state: code });

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("MainTabs", { screen: "Profile" });
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <BrandLoader size={60} />
        <Text style={styles.loaderText}>Loading roster...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.lime}
          />
        }
      >
        <View style={styles.hero}>
          <LinearGradient
            pointerEvents="none"
            colors={[COLORS.heroBg1, COLORS.heroBg2]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {/* Title row: Back + Title */}
          <View style={styles.heroTopRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={goBack}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <ChevronLeft size={20} color="#fff" />
            </TouchableOpacity>

            <Text style={styles.heroTitle}>Roster Operations</Text>
          </View>

          <Text style={styles.heroSub}>
            Select a region below to manage sites, rosters, and shift
            assignments.
          </Text>

          {totalHours !== null && (
            <View style={styles.weekRow}>
              <CalendarDays size={13} color={COLORS.lime} />
              <Text style={styles.weekText}>
                {weekLabel} · {totalHours} hrs rostered
                {unpublished ? ` · ${unpublished} unpublished` : ""}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.grid}>
          {visibleStates.map(({ code, name }) => {
            const r = rows[code];
            const today = r?.today || EMPTY;
            const week = r?.week || EMPTY;
            const hot = HIGHLIGHTED.includes(code); // always coloured, even with no shifts
            return (
              <TouchableOpacity
                key={code}
                activeOpacity={0.85}
                onPress={() => openState(code)}
                style={[styles.card, hot && styles.cardHot]}
              >
                {hot && (
                  <LinearGradient
                    colors={["#3F9A8C", "#1F5F55"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <Text style={[styles.watermark, hot && styles.watermarkHot]}>
                  {code}
                </Text>

                <View style={styles.pills}>
                  <Pill
                    icon={
                      <Zap size={11} color={hot ? "#fff" : COLORS.textMuted} />
                    }
                    label="Today"
                    c={today}
                    hot={hot}
                  />
                  <Pill
                    icon={
                      <CalendarDays
                        size={11}
                        color={hot ? "#fff" : COLORS.textMuted}
                      />
                    }
                    label="Week"
                    c={week}
                    hot={hot}
                  />
                </View>

                <View style={styles.bottomRow}>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {name}
                  </Text>
                  <View style={[styles.arrow, hot && styles.arrowHot]}>
                    <ArrowRight
                      size={14}
                      color={hot ? "#fff" : COLORS.primaryLight}
                    />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Pill({
  icon,
  label,
  c,
  hot,
}: {
  icon: React.ReactNode;
  label: string;
  c: Counts;
  hot: boolean;
}) {
  return (
    <View style={[styles.pill, hot && styles.pillHot]}>
      {icon}
      <Text
        style={[styles.pillText, hot && { color: "#FFFFFF" }]}
        numberOfLines={1}
      >
        {label}:{" "}
        <Text
          style={{
            color: hot
              ? "#D9F27A"
              : c.covered > 0
              ? COLORS.success
              : COLORS.textSecondary,
            fontWeight: "800",
          }}
        >
          {c.covered} cov
        </Text>
        {" · "}
        <Text
          style={{
            color: hot
              ? "#FDE68A"
              : c.uncovered > 0
              ? COLORS.danger
              : COLORS.textSecondary,
            fontWeight: "800",
          }}
        >
          {c.uncovered} uncov
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: H_PAD, paddingBottom: 40 },
  loader: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  loaderText: { color: COLORS.textSecondary, marginTop: 12, fontSize: 14 },

  hero: {
    borderRadius: 24,
    padding: 20,
    marginTop: 8,
    marginBottom: 16,
    overflow: "hidden",
  },

  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
  },
  weekText: { color: COLORS.lime, fontSize: 12, fontWeight: "600" },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  card: {
    width: CARD_W,
    minHeight: 150,
    borderRadius: 20,
    padding: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  cardHot: { borderColor: "rgba(166,190,78,0.45)" },
  watermark: {
    position: "absolute",
    right: -4,
    bottom: -14,
    fontSize: 54,
    fontWeight: "900",
    color: "rgba(255,255,255,0.04)",
  },
  watermarkHot: { color: "rgba(255,255,255,0.10)" },

  pills: { gap: 6 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: "rgba(255,255,255,0.03)",
    alignSelf: "flex-start",
  },
  pillHot: {
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(255,255,255,0.10)",
  },
  pillText: { color: COLORS.textMuted, fontSize: 10.5 },

  bottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 14,
    gap: 6,
  },
  cardName: { flex: 1, color: COLORS.text, fontSize: 15, fontWeight: "800" },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(8,127,114,0.15)",
  },
  arrowHot: { backgroundColor: "rgba(255,255,255,0.22)" },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 6,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    // remove marginBottom if it was there
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    flex: 1, // lets the title take remaining space
  },
});
