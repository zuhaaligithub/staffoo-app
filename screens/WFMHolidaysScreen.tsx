import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CalendarCheck,
  Check,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "./axiosInterceptor";
import { BASE_URL } from "../services/authApi";
import BottomTab from "./BottomTab";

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
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

const STATES: { code: string; name: string }[] = [
  { code: "vic", name: "Victoria" },
  { code: "nsw", name: "New South Wales" },
  { code: "qld", name: "Queensland" },
  { code: "tas", name: "Tasmania" },
  { code: "wa", name: "Western Australia" },
  { code: "sa", name: "South Australia" },
  { code: "act", name: "Australian Capital Territory" },
  { code: "nt", name: "Northern Territory" },
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) =>
  `${y}-${pad(m + 1)}-${pad(d)}`;

type Holiday = { key: string; name: string; description: string };

/** Accepts "2026-11-03", "2026-11-03T00:00:00Z", "03/11/2026", "03-11-2026" */
const parseDateKey = (raw: any): string | null => {
  if (!raw) return null;
  const s = String(raw).trim();
  // API format: "20261103" (YYYYMMDD)
  let m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return keyOf(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return keyOf(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (m) return keyOf(+m[3], +m[2] - 1, +m[1]);
  return null;
};

const toHoliday = (h: any): Holiday | null => {
  const key = parseDateKey(h?.date ?? h?.holiday_date ?? h?.start_date);
  if (!key) return null;
  const name =
    h?.name ?? h?.holiday_name ?? h?.title ?? h?.holiday ?? "Holiday";
  const description =
    h?.information ?? h?.description ?? h?.details ?? h?.note ?? name;
  return { key, name: String(name), description: String(description) };
};

const displayDate = (key: string) => {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
};

export default function WFMHolidaysScreen({ navigation }: { navigation: any }) {
  const { width } = useWindowDimensions();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [stateCode, setStateCode] = useState("vic");
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);

  const stateName = STATES.find((s) => s.code === stateCode)?.name || "";

  /* ----- POST admin/get-public-holiday  { state: "vic" } ----- */
  const fetchHolidays = useCallback(async (code: string) => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const res = await axios.post(
        `${BASE_URL}/admin/get-public-holiday`,
        { state: code },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const body = res.data;
      const list: any[] = Array.isArray(body)
        ? body
        : body?.data || body?.holidays || [];
      setHolidays(list.map(toHoliday).filter(Boolean) as Holiday[]);
    } catch (e: any) {
      setHolidays([]);
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || "Failed to load public holidays",
        position: "bottom",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHolidays(stateCode);
  }, [stateCode, fetchHolidays]);

  const byDate = useMemo(() => {
    const map: Record<string, Holiday[]> = {};
    holidays.forEach((h) => (map[h.key] = [...(map[h.key] || []), h]));
    return map;
  }, [holidays]);

  const monthHolidays = holidays
    .filter((h) => h.key.startsWith(`${year}-${pad(month + 1)}-`))
    .sort((a, b) => a.key.localeCompare(b.key));

  const shift = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 0) {
      m = 11;
      y -= 1;
    }
    if (m > 11) {
      m = 0;
      y += 1;
    }
    setMonth(m);
    setYear(y);
  };

  // calendar cells
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const todayKey = keyOf(now.getFullYear(), now.getMonth(), now.getDate());

  // screen padding (32) + card padding (24) + card border (2)
  const gridWidth = width - 32 - 24 - 2;
  const cellSize = Math.floor((gridWidth - 6 * 6) / 7);

  // split into weeks so every row always holds exactly 7 cells
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {/* Hero */}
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
            <View style={styles.dot} />
            <Text style={styles.eyebrow}>HOLIDAYS</Text>
          </View>
          <Text style={styles.heroTitle}>Public Holidays</Text>
          <Text style={styles.heroSub}>
            View public holidays for {stateName}.
          </Text>

          <View style={styles.heroControls}>
            <TouchableOpacity
              style={styles.stateSelect}
              activeOpacity={0.8}
              onPress={() => setPickerOpen(true)}
            >
              <Text style={styles.stateText} numberOfLines={1}>
                {stateName}
              </Text>
              <ChevronDown size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <View style={styles.monthChip}>
              <Text style={styles.chipLabel}>CURRENT MONTH</Text>
              <Text style={styles.chipValue}>
                {MONTHS[now.getMonth()]} {now.getFullYear()}
              </Text>
            </View>
          </View>
        </GradientBox>

        {/* Calendar */}
        <View style={styles.calCard}>
          <View style={styles.calHeader}>
            <TouchableOpacity style={styles.navBtn} onPress={() => shift(-1)}>
              <ChevronLeft size={18} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.calTitle}>
              {MONTHS[month]} {year}
            </Text>
            <TouchableOpacity style={styles.navBtn} onPress={() => shift(1)}>
              <ChevronRight size={18} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((d) => (
              <Text key={d} style={[styles.weekday, { width: cellSize }]}>
                {d}
              </Text>
            ))}
          </View>

          {loading ? (
            <ActivityIndicator
              color={COLORS.lime}
              style={{ marginVertical: 40 }}
            />
          ) : (
            <View>
              {weeks.map((week, wi) => (
                <View key={wi} style={styles.weekLine}>
                  {week.map((day, i) => {
                    if (day === null)
                      return (
                        <View
                          key={i}
                          style={{ width: cellSize, height: cellSize + 8 }}
                        />
                      );
                    const k = keyOf(year, month, day);
                    const hol = byDate[k];
                    const isToday = k === todayKey;
                    return (
                      <View
                        key={i}
                        style={[
                          styles.cell,
                          { width: cellSize, height: cellSize + 8 },
                          hol && styles.cellHoliday,
                          isToday && styles.cellToday,
                        ]}
                      >
                        <Text
                          style={[
                            styles.cellNum,
                            hol && { color: COLORS.lime },
                            isToday && !hol && { color: COLORS.success },
                          ]}
                        >
                          {day}
                        </Text>
                        {hol ? (
                          <>
                            <View style={styles.holDot} />
                            <Text numberOfLines={1} style={styles.cellName}>
                              {hol[0].name}
                            </Text>
                          </>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Month list */}
        <View style={styles.listCard}>
          <Text style={styles.listTitle}>
            Holidays for {MONTHS[month]} {year}
          </Text>
          {monthHolidays.length === 0 ? (
            <Text style={styles.emptyText}>No public holidays this month.</Text>
          ) : (
            monthHolidays.map((h, i) => (
              <View key={h.key + i} style={styles.holRow}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.holName}>{h.name}</Text>
                  <Text style={styles.holDesc}>{h.description}</Text>
                </View>
                <View style={styles.datePill}>
                  <CalendarCheck size={14} color={COLORS.lime} />
                  <Text style={styles.datePillText}>{displayDate(h.key)}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* State picker */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setPickerOpen(false)}
        >
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Select State</Text>
            <FlatList
              data={STATES}
              keyExtractor={(s) => s.code}
              renderItem={({ item }) => {
                const active = item.code === stateCode;
                return (
                  <TouchableOpacity
                    style={[
                      styles.sheetRow,
                      active && { backgroundColor: COLORS.limeGlow },
                    ]}
                    onPress={() => {
                      setStateCode(item.code);
                      setPickerOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.sheetRowText,
                        active && { color: COLORS.lime },
                      ]}
                    >
                      {item.name}
                    </Text>
                    {active ? <Check size={16} color={COLORS.lime} /> : null}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? 20 : 0,
  },
  hero: {
    borderRadius: 28,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  topRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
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
  heroTitle: { color: COLORS.text, fontSize: 24, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 3 },
  heroControls: { flexDirection: "row", gap: 10, marginTop: 14 },
  stateSelect: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  stateText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
    marginRight: 6,
  },
  monthChip: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: "center",
  },
  chipLabel: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  chipValue: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },

  calCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 24,
    padding: 12,
    marginTop: 14,
  },
  calHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  calTitle: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  weekday: {
    textAlign: "center",
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
  },
  weekLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  cell: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  cellHoliday: {
    backgroundColor: COLORS.limeGlow,
    borderColor: "rgba(166,190,78,0.45)",
  },
  cellToday: { borderColor: COLORS.success, borderWidth: 1.5 },
  cellNum: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  holDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.lime,
    marginTop: 3,
  },
  cellName: {
    color: COLORS.lime,
    fontSize: 7,
    fontWeight: "700",
    marginTop: 1,
  },

  listCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 24,
    padding: 16,
    marginTop: 14,
  },
  listTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 14, paddingVertical: 8 },
  holRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  holName: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  holDesc: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  datePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  datePillText: { color: COLORS.lime, fontSize: 12, fontWeight: "800" },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    backgroundColor: COLORS.cardElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
    maxHeight: "70%",
  },
  sheetTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 8,
  },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  sheetRowText: { color: COLORS.text, fontSize: 15, flex: 1 },
});
