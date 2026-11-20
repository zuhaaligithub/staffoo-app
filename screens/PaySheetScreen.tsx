import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
  ActivityIndicator,
  Share,
} from "react-native";

import LinearGradient from "react-native-linear-gradient";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Calendar,
  CalendarDays,
  Search,
  Users,
  MapPin,
  Info,
  ArrowLeft,
  Briefcase,
  Clock,
  Sun,
  Moon,
  Umbrella,
  Star,
  DollarSign,
  Phone,
} from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";

type Props = { navigation: any };

// TODO: confirm the real endpoint name for the paysheet API
const PAYSHEET_PATH = "paysheet";
const PAYSHEET_URL = `${BASE_URL}/${PAYSHEET_PATH}`;

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.10)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.18)",
  primaryBorder: "rgba(18,144,130,0.25)",
  text: "#FFFFFF",
  textSecondary: "#9AA9A6",
  textMuted: "#6B7C79",
  success: "#34C88A",
  danger: "#F87171",
  warning: "#F5A623",
  info: "#5AA9E6",
  purple: "#A78BFA",
  pink: "#F472B6",
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

type Job = {
  key: string;
  state: string;
  site: string;
  client: string;
  date: string;
  jobStart: string;
  jobEnd: string;
  signIn: string;
  signOut: string;
  hours: number;
  weekdayHours: number;
  weekdayRate: number;
  nightHours: number;
  nightRate: number;
  satHours: number;
  satRate: number;
  sunHours: number;
  sunRate: number;
  phHours: number;
  phRate: number;
  gross: number;
  net: number;
  payroll: string;
};

type StaffGroup = {
  key: string;
  name: string;
  phone: string;
  type: string;
  jobs: Job[];
  hours: number;
  gross: number;
  net: number;
};

// ── helpers ──
const pad = (n: number) => n.toString().padStart(2, "0");
const formatAU = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const formatAPI = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const toNum = (v: any): number => {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
};
const money = (n: number) => `$${n.toFixed(2)}`;
const hrs = (n: number) => `${n.toFixed(2)}h`;

const pick = (obj: any, keys: string[]) => {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
};
const toText = (v: any): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return String(v.name ?? v.site_name ?? "—");
  return String(v);
};

// "2026-07-22 12:00" → { date: "22/07/2026", time: "12:00" } (no timezone shifts)
const splitDateTime = (v: any) => {
  const m = String(v ?? "").match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return { date: "—", time: "—" };
  return { date: `${m[3]}/${m[2]}/${m[1]}`, time: `${m[4]}:${m[5]}` };
};

const extractRows = (json: any): any[] => {
  if (Array.isArray(json)) return json;
  const d = json?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.records)) return d.records;
  if (Array.isArray(d?.rows)) return d.rows;
  return [];
};

const normaliseJob = (r: any, idx: number): Job => {
  const start = splitDateTime(pick(r, ["start", "job_start"]));
  const end = splitDateTime(pick(r, ["end", "job_end"]));
  const weekdayHours = toNum(r.morning_hours);
  const nightHours = toNum(r.night_hours);
  const satHours =
    toNum(r.saturday_morning_hours) + toNum(r.saturday_night_hours);
  const sunHours = toNum(r.sunday_morning_hours) + toNum(r.sunday_night_hours);
  const phHours = toNum(r.ph_morning_hours) + toNum(r.ph_night_hours);
  const gross = toNum(pick(r, ["gross_amount", "total_amount"]));
  return {
    key: `${r.id ?? idx}-${idx}`,
    state: toText(pick(r, ["state", "state_name"])),
    site: toText(pick(r, ["site_name", "site"])),
    client: toText(pick(r, ["customer_name", "client_name", "client"])),
    date: start.date,
    jobStart: start.time,
    jobEnd: end.time,
    signIn: toText(pick(r, ["signin_time", "sign_in"])),
    signOut: toText(pick(r, ["signout_time", "sign_out"])),
    hours:
      toNum(r.hours) ||
      weekdayHours + nightHours + satHours + sunHours + phHours,
    weekdayHours,
    weekdayRate: toNum(r.day_rate),
    nightHours,
    nightRate: toNum(r.night_rate),
    satHours,
    satRate: toNum(r.saturday_rate),
    sunHours,
    sunRate: toNum(r.sunday_rate),
    phHours,
    phRate: toNum(r.public_holiday_rate),
    gross,
    net: toNum(pick(r, ["net_payable", "net_pay"])) || gross,
    payroll: toText(pick(r, ["payroll", "payroll_type", "pay_type"])),
  };
};

const staffIdentity = (r: any) => ({
  key: String(
    pick(r, ["staff_id", "guard_id", "assigned_to", "accepted_by"]) ??
      pick(r, ["staff_name", "guard_name", "name"]) ??
      "unassigned",
  ),
  name: toText(pick(r, ["staff_name", "guard_name", "name"])),
  phone: toText(pick(r, ["staff_phone", "phone"])),
  type: toText(pick(r, ["staff_type", "user_type"])),
});

export default function PaySheetScreen({ navigation }: Props) {
  const [from, setFrom] = useState<Date | null>(null);
  const [to, setTo] = useState<Date | null>(null);
  const [appliedFrom, setAppliedFrom] = useState<Date | null>(null);
  const [appliedTo, setAppliedTo] = useState<Date | null>(null);
  const [showFrom, setShowFrom] = useState(false);
  const [showTo, setShowTo] = useState(false);

  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groups, setGroups] = useState<StaffGroup[]>([]);

  const isRangeInvalid = !!from && !!to && to.getTime() < from.getTime();
  const canSearch = !!from && !!to && !isRangeInvalid;

  const onChangeFrom = (event: any, date?: Date) => {
    if (Platform.OS === "android") setShowFrom(false);
    if (event?.type === "dismissed") return;
    if (date) {
      setFrom(date);
      if (to && to.getTime() < date.getTime()) setTo(date);
    }
  };
  const onChangeTo = (event: any, date?: Date) => {
    if (Platform.OS === "android") setShowTo(false);
    if (event?.type === "dismissed") return;
    if (date) setTo(date);
  };

  const handleSearch = async () => {
    if (!canSearch || !from || !to) return;

    setAppliedFrom(from);
    setAppliedTo(to);
    setHasSearched(true);
    setError(null);
    setLoading(true);
    setGroups([]);

    try {
      const token = await getAuthToken();
      if (!token) throw new Error("No authentication token");

      const res = await fetch(PAYSHEET_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ date: `${formatAPI(from)} - ${formatAPI(to)}` }),
      });
      const json = await res.json();

      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Failed to load paysheet.");
      }

      // group jobs by staff, keep first-seen order
      const map = new Map<string, StaffGroup>();
      extractRows(json).forEach((r, idx) => {
        const who = staffIdentity(r);
        const job = normaliseJob(r, idx);
        let g = map.get(who.key);
        if (!g) {
          g = { ...who, jobs: [], hours: 0, gross: 0, net: 0 };
          map.set(who.key, g);
        }
        g.jobs.push(job);
        g.hours += job.hours;
        g.gross += job.gross;
        g.net += job.net;
      });
      setGroups(Array.from(map.values()));
    } catch (err: any) {
      setError(err?.message || "Failed to load paysheet.");
    } finally {
      setLoading(false);
    }
  };

  const totals = useMemo(() => {
    const t = {
      staff: groups.length,
      jobs: 0,
      hours: 0,
      weekday: 0,
      night: 0,
      weekend: 0,
      ph: 0,
      gross: 0,
    };
    groups.forEach((g) =>
      g.jobs.forEach((j) => {
        t.jobs += 1;
        t.hours += j.hours;
        t.weekday += j.weekdayHours;
        t.night += j.nightHours;
        t.weekend += j.satHours + j.sunHours;
        t.ph += j.phHours;
        t.gross += j.gross;
      }),
    );
    return t;
  }, [groups]);

  const handleExport = async () => {
    if (!hasSearched || groups.length === 0) return;
    try {
      const esc = (v: any) => `"${String(v).replace(/"/g, '""')}"`;
      let csv =
        "State,Site,Staff,Staff Phone,Staff Type,Client,Date,Job Start,Job End,Sign In,Sign Out,Hours,Weekday Hours,Day Rate,Night Hours,Night Rate,Saturday Hours,Saturday Rate,Sunday Hours,Sunday Rate,PH Hours,PH Rate,Gross,Net Payable,Payroll\n";
      groups.forEach((g) =>
        g.jobs.forEach((j) => {
          csv +=
            [
              j.state,
              j.site,
              g.name,
              g.phone,
              g.type,
              j.client,
              j.date,
              j.jobStart,
              j.jobEnd,
              j.signIn,
              j.signOut,
              j.hours.toFixed(2),
              j.weekdayHours,
              j.weekdayRate,
              j.nightHours,
              j.nightRate,
              j.satHours,
              j.satRate,
              j.sunHours,
              j.sunRate,
              j.phHours,
              j.phRate,
              j.gross.toFixed(2),
              j.net.toFixed(2),
              j.payroll,
            ]
              .map(esc)
              .join(",") + "\n";
        }),
      );
      await Share.share({
        title: `paysheet-${Date.now()}`,
        message: `Paysheet ${formatAU(appliedFrom as Date)} - ${formatAU(
          appliedTo as Date,
        )}\n\n${csv}`,
      });
    } catch (e) {
      console.error("Export error:", e);
    }
  };

  const rangeLabel =
    appliedFrom && appliedTo
      ? `${formatAU(appliedFrom)} – ${formatAU(appliedTo)}`
      : "—";

  const stats = [
    {
      label: "Staff Members",
      value: String(totals.staff),
      Icon: Users,
      color: COLORS.primary,
    },
    {
      label: "Total Jobs",
      value: String(totals.jobs),
      Icon: Briefcase,
      color: COLORS.info,
    },
    {
      label: "Total Hours",
      value: hrs(totals.hours),
      Icon: Clock,
      color: COLORS.warning,
    },
    {
      label: "Weekday Hours",
      value: hrs(totals.weekday),
      Icon: Sun,
      color: COLORS.purple,
    },
    {
      label: "Night Hours",
      value: hrs(totals.night),
      Icon: Moon,
      color: "#2DD4BF",
    },
    {
      label: "Weekend Hours",
      value: hrs(totals.weekend),
      Icon: Umbrella,
      color: COLORS.pink,
    },
    { label: "PH Hours", value: hrs(totals.ph), Icon: Star, color: "#FB923C" },
    {
      label: "Total Gross",
      value: money(totals.gross),
      Icon: DollarSign,
      color: COLORS.success,
    },
  ];

  const hourChips = (j: Job) =>
    [
      {
        label: "M-F Day",
        h: j.weekdayHours,
        r: j.weekdayRate,
        c: COLORS.purple,
      },
      { label: "M-F Night", h: j.nightHours, r: j.nightRate, c: "#2DD4BF" },
      { label: "Saturday", h: j.satHours, r: j.satRate, c: COLORS.pink },
      { label: "Sunday", h: j.sunHours, r: j.sunRate, c: COLORS.pink },
      { label: "Public Holiday", h: j.phHours, r: j.phRate, c: "#FB923C" },
    ].filter((c) => c.h > 0);

  return (
    <SafeAreaView style={styles.root}>
      {/* ───────── HEADER ───────── */}
      <LinearGradient
        colors={[COLORS.heroBg1, COLORS.heroBg2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroInner}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <ArrowLeft size={18} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.heroTitle}>Pay Sheet</Text>
            <View style={{ width: 40 }} />
          </View>
          <Text style={styles.heroSubtitle}>
            Search and export detailed paysheet records for your staff
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={styles.statLabelRow}>
                <CalendarDays size={12} color={COLORS.textSecondary} />
                <Text style={styles.statLabel}>DATE RANGE</Text>
              </View>
              <Text style={styles.statValue} numberOfLines={1}>
                {rangeLabel}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <View style={styles.statLabelRow}>
                <Users size={12} color={COLORS.textSecondary} />
                <Text style={styles.statLabel}>TOTAL STAFF</Text>
              </View>
              <Text style={styles.statValue}>
                {hasSearched ? totals.staff : "0"}
              </Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 15 }}
        showsVerticalScrollIndicator={false}
      >
        {/* FILTER CARD */}
        <View style={styles.filterCard}>
          <View style={styles.filterRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.filterLabel}>START DATE</Text>
              <TouchableOpacity
                style={styles.dateInput}
                activeOpacity={0.8}
                onPress={() => setShowFrom(true)}
              >
                <Text
                  style={[
                    styles.dateInputText,
                    !from && { color: COLORS.textMuted },
                  ]}
                >
                  {from ? formatAU(from) : "Start date"}
                </Text>
                <Calendar size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.filterLabel}>END DATE</Text>
              <TouchableOpacity
                style={styles.dateInput}
                activeOpacity={0.8}
                onPress={() => setShowTo(true)}
              >
                <Text
                  style={[
                    styles.dateInputText,
                    !to && { color: COLORS.textMuted },
                  ]}
                >
                  {to ? formatAU(to) : "End date"}
                </Text>
                <Calendar size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {showFrom && (
            <View style={styles.pickerWrap}>
              <DateTimePicker
                value={from || new Date()}
                mode="date"
                textColor="#FFFFFF"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onChangeFrom}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={styles.pickerDoneBtn}
                  onPress={() => {
                    if (!from) setFrom(new Date());
                    setShowFrom(false);
                  }}
                >
                  <Text style={styles.pickerDoneText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {showTo && (
            <View style={styles.pickerWrap}>
              <DateTimePicker
                value={to || from || new Date()}
                mode="date"
                textColor="#FFFFFF"
                minimumDate={from || undefined}
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onChangeTo}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={styles.pickerDoneBtn}
                  onPress={() => {
                    if (!to) setTo(from || new Date());
                    setShowTo(false);
                  }}
                >
                  <Text style={styles.pickerDoneText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {isRangeInvalid && (
            <Text style={styles.errorText}>
              "End" date must be the same as or after "Start" date.
            </Text>
          )}

          <View style={styles.filterActionsRow}>
            <TouchableOpacity
              style={[styles.searchBtn, !canSearch && styles.btnDisabled]}
              activeOpacity={0.85}
              onPress={handleSearch}
              disabled={!canSearch}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Search size={15} color="#fff" />
                  <Text style={styles.searchBtnText}>Search</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.exportBtn,
                (!hasSearched || groups.length === 0) && styles.btnDisabled,
              ]}
              activeOpacity={0.85}
              disabled={!hasSearched || groups.length === 0}
              onPress={handleExport}
            >
              <Text style={styles.exportBtnText}>Export</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* RESULTS */}
        {!hasSearched ? (
          <View style={styles.emptyCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No results yet</Text>
            <Text style={styles.emptyText}>
              Select a start and end date above, then tap Search to view the
              paysheet.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.emptyTitle}>Loading paysheet…</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <Info size={22} color={COLORS.danger} />
            <Text style={styles.emptyText}>{error}</Text>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.emptyCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No paysheet records found</Text>
            <Text style={styles.emptyText}>Try a different date range.</Text>
          </View>
        ) : (
          <>
            {/* Summary grid */}
            <View style={styles.statGrid}>
              {stats.map(({ label, value, Icon, color }) => (
                <View key={label} style={styles.statCard}>
                  <View
                    style={[styles.statIcon, { backgroundColor: color + "22" }]}
                  >
                    <Icon size={16} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statCardValue} numberOfLines={1}>
                      {value}
                    </Text>
                    <Text style={styles.statCardLabel} numberOfLines={1}>
                      {label}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeaderText}>Complete Paysheet</Text>
              <Text style={styles.sectionHeaderSub}>
                {totals.jobs} jobs · {totals.staff} staff
              </Text>
            </View>

            {/* One card per staff, jobs inside */}
            {groups.map((g) => (
              <View key={g.key} style={styles.staffCard}>
                <View style={styles.staffHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(g.name === "—" ? "?" : g.name.charAt(0)).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.staffName} numberOfLines={1}>
                      {g.name}
                    </Text>
                    <View style={styles.staffMetaRow}>
                      <Phone size={11} color={COLORS.textMuted} />
                      <Text style={styles.staffMeta} numberOfLines={1}>
                        {g.phone}
                        {g.type !== "—" ? `  ·  ${g.type}` : ""}
                      </Text>
                    </View>
                  </View>
                </View>

                {g.jobs.map((j) => (
                  <View key={j.key} style={styles.jobBlock}>
                    <View style={styles.jobTopRow}>
                      <View style={styles.siteRow}>
                        <MapPin size={12} color={COLORS.textSecondary} />
                        <Text style={styles.siteText} numberOfLines={1}>
                          {j.site}
                        </Text>
                      </View>
                      {j.state !== "—" && (
                        <View style={styles.stateBadge}>
                          <Text style={styles.stateBadgeText} numberOfLines={1}>
                            {j.state}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.clientText}>Client: {j.client}</Text>

                    <View style={styles.timeBox}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>DATE</Text>
                        <Text style={styles.fieldValue}>{j.date}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>JOB</Text>
                        <Text style={styles.fieldValue}>
                          {j.jobStart} → {j.jobEnd}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.signRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>SIGN IN</Text>
                        <Text style={styles.signValue} numberOfLines={1}>
                          {j.signIn}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.fieldLabel}>SIGN OUT</Text>
                        <Text style={styles.signValue} numberOfLines={1}>
                          {j.signOut}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.chipWrap}>
                      {hourChips(j).map((c) => (
                        <View
                          key={c.label}
                          style={[styles.chip, { borderColor: c.c + "55" }]}
                        >
                          <Text style={[styles.chipLabel, { color: c.c }]}>
                            {c.label}
                          </Text>
                          <Text style={styles.chipValue}>
                            {c.h.toFixed(2)}h @ {money(c.r)}
                          </Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.amountRow}>
                      <View style={styles.amountItem}>
                        <Text style={styles.fieldLabel}>HOURS</Text>
                        <Text
                          style={[styles.fieldValue, { color: COLORS.info }]}
                        >
                          {j.hours.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.amountItem}>
                        <Text style={styles.fieldLabel}>GROSS</Text>
                        <Text
                          style={[styles.fieldValue, { color: COLORS.success }]}
                        >
                          {money(j.gross)}
                        </Text>
                      </View>
                      <View style={styles.amountItem}>
                        <Text style={styles.fieldLabel}>NET PAYABLE</Text>
                        <Text style={styles.fieldValue}>{money(j.net)}</Text>
                      </View>
                      {j.payroll !== "—" && (
                        <View style={styles.payrollBadge}>
                          <Text style={styles.payrollText}>{j.payroll}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                ))}

                <View style={styles.subtotalRow}>
                  <Text style={styles.subtotalLabel}>SUBTOTAL</Text>
                  <Text style={styles.subtotalValue}>
                    {hrs(g.hours)} · {money(g.gross)}
                  </Text>
                </View>
              </View>
            ))}

            <View style={styles.grandCard}>
              <Text style={styles.grandLabel}>GRAND TOTAL</Text>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.grandValue}>{money(totals.gross)}</Text>
                <Text style={styles.grandSub}>{hrs(totals.hours)} total</Text>
              </View>
            </View>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },

  hero: {
    paddingBottom: 15,
    alignItems: "center",
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderColor: COLORS.cardBorder,
    zIndex: 10,
    paddingTop: Platform.OS === "ios" ? 5 : 26,
    paddingHorizontal: Platform.OS === "ios" ? 5 : 10,
    height: Platform.OS === "ios" ? 180 : undefined,
  },
  heroInner: { width: "100%", paddingHorizontal: 10 },
  heroTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 16,
    textAlign: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingTop: 25,
  },
  backButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    width: "100%",
  },
  statBox: { flex: 1, gap: 4 },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  statValue: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 10,
  },

  filterCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
  },
  filterRow: { flexDirection: "row", gap: 12, marginBottom: 6 },
  filterLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  dateInput: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dateInputText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  pickerWrap: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginTop: 10,
    alignItems: "center",
    paddingBottom: Platform.OS === "ios" ? 10 : 0,
  },
  pickerDoneBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginTop: 4,
  },
  pickerDoneText: { color: COLORS.background, fontWeight: "800", fontSize: 13 },
  errorText: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 8,
  },
  filterActionsRow: { flexDirection: "row", gap: 10, marginTop: 7 },
  searchBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  exportBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  exportBtnText: { color: COLORS.primary, fontWeight: "800", fontSize: 14 },
  btnDisabled: { opacity: 0.4 },

  emptyCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 4,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },

  // summary grid
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: 16,
    marginTop: 12,
    gap: 10,
  },
  statCard: {
    width: "48%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    padding: 12,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statCardValue: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  statCardLabel: { color: COLORS.textMuted, fontSize: 11, marginTop: 1 },

  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginTop: 18,
  },
  sectionHeaderText: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  sectionHeaderSub: { color: COLORS.textMuted, fontSize: 11 },

  // staff + jobs
  staffCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
  },
  staffHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 6,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: COLORS.primary, fontSize: 16, fontWeight: "800" },
  staffName: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  staffMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  staffMeta: { color: COLORS.textMuted, fontSize: 11.5, flexShrink: 1 },

  jobBlock: {
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  jobTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  siteRow: { flexDirection: "row", alignItems: "center", gap: 4, flex: 1 },
  siteText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
  },
  stateBadge: {
    backgroundColor: "rgba(90,169,230,0.12)",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: 130,
  },
  stateBadgeText: { color: COLORS.info, fontSize: 10, fontWeight: "800" },
  clientText: { color: COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  timeBox: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  signRow: { flexDirection: "row", marginTop: 10, paddingHorizontal: 2 },
  signValue: { color: COLORS.textSecondary, fontSize: 11.5, fontWeight: "600" },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  fieldValue: { color: COLORS.text, fontSize: 13, fontWeight: "700" },

  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.3 },
  chipValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(98,97,97,0.3)",
    marginVertical: 12,
  },
  amountRow: { flexDirection: "row", alignItems: "center" },
  amountItem: { flex: 1 },
  payrollBadge: {
    backgroundColor: "rgba(167,139,250,0.14)",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  payrollText: { color: COLORS.purple, fontSize: 10, fontWeight: "800" },

  subtotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  subtotalLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  subtotalValue: { color: COLORS.text, fontSize: 13, fontWeight: "800" },

  grandCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
  },
  grandLabel: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  grandValue: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  grandSub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
});
