import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Pressable,
  Alert,
  ActivityIndicator,
  useWindowDimensions,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";
import axios from "axios";
import LinearGradient from "react-native-linear-gradient";
import Svg, {
  Path,
  Line,
  Circle,
  Defs,
  LinearGradient as SvgGradient,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import {
  Users,
  Briefcase,
  DollarSign,
  TrendingUp,
  User,
  UserCheck,
  Building2,
  CheckCircle,
  Mail,
} from "lucide-react-native";
import { BASE_URL, getUserProfile } from "../services/authApi";
import BrandLoader from "./BrandLoader";
import AdminHeaderActions from "./AdminHeaderActions";
import GradientBox from "./GradientBox";

// Max width of the content column on tablet / desktop / web
const CONTENT_MAX_WIDTH = 1200;

// ─── Theme (same Staffoo palette as HomeScreen) ─────────────────────────────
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

const ACCENTS = {
  teal: { icon: COLORS.primaryLight, tint: "rgba(8,127,114,0.22)" },
  lime: { icon: COLORS.lime, tint: COLORS.limeGlow },
  blue: { icon: COLORS.blue, tint: "rgba(75,158,245,0.18)" },
  purple: { icon: COLORS.purple, tint: "rgba(167,139,250,0.18)" },
  amber: { icon: COLORS.amber, tint: "rgba(217,121,43,0.20)" },
  green: { icon: COLORS.success, tint: "rgba(52,200,138,0.16)" },
} as const;

// ─── Helpers ────────────────────────────────────────────────────────────────
const num = (v: any): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const money = (v: any): string =>
  "$" +
  num(v)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// "2026-06" -> "Jun 26"
const fmtMonth = (m: string = ""): string => {
  const [y, mo] = m.split("-");
  const i = Number(mo) - 1;
  return MONTHS[i] ? `${MONTHS[i]} ${String(y).slice(2)}` : m;
};

const getInitials = (name: string = ""): string => {
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0).toUpperCase() +
    parts[parts.length - 1].charAt(0).toUpperCase()
  );
};

const niceMax = (max: number, ticks = 4): number => {
  if (max <= 0) return ticks;
  const raw = max / ticks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const step = (steps.find((s) => n <= s) || 10) * pow;
  return step * ticks;
};

const shortMoney = (v: number): string =>
  v >= 1000 ? `$${+(v / 1000).toFixed(1)}k` : `$${v}`;

// Smooth curve through points (horizontal tangents, no overshoot)
const smoothPath = (pts: { x: number; y: number }[]): string => {
  if (pts.length === 0) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y} ${cx} ${p1.y} ${p1.x} ${p1.y}`;
  }
  return d;
};

// ─── Trend chart (line / area, tap a month for the tooltip) ─────────────────
type Series = {
  key: string;
  label: string;
  color: string;
  values: number[];
  area?: boolean;
};

const TrendChart = ({
  series,
  labels,
  width,
  height = 230,
  yFormat,
  valueFormat,
}: {
  series: Series[];
  labels: string[];
  width: number;
  height?: number;
  yFormat: (v: number) => string;
  valueFormat: (v: number) => string;
}) => {
  const [active, setActive] = useState<number | null>(null);

  const padL = 46;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const plotW = Math.max(width - padL - padR, 10);
  const plotH = height - padT - padB;
  const n = labels.length;

  const allVals = series.flatMap((s) => s.values);
  const max = niceMax(Math.max(0, ...allVals));
  const ticks = [0, 1, 2, 3, 4];

  const xAt = (i: number) =>
    n <= 1 ? padL + plotW / 2 : padL + (i * plotW) / (n - 1);
  const yAt = (v: number) => padT + plotH * (1 - v / max);

  const colW = n <= 1 ? plotW : plotW / (n - 1);
  const tipW = 150;
  const tipLeft =
    active === null
      ? 0
      : Math.min(Math.max(xAt(active) - tipW / 2, 4), width - tipW - 4);

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          {series.map((s) => (
            <SvgGradient
              key={s.key}
              id={`grad-${s.key}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <Stop offset="0" stopColor={s.color} stopOpacity={0.35} />
              <Stop offset="1" stopColor={s.color} stopOpacity={0} />
            </SvgGradient>
          ))}
        </Defs>

        {/* Grid + Y labels */}
        {ticks.map((t) => {
          const v = (max / 4) * t;
          const y = yAt(v);
          return (
            <React.Fragment key={t}>
              <Line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.10)"
                strokeWidth={1}
                strokeDasharray={t === 0 ? undefined : "4 4"}
              />
              <SvgText
                x={padL - 8}
                y={y + 4}
                fontSize={10}
                fill={COLORS.textMuted}
                textAnchor="end"
              >
                {yFormat(v)}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* X labels */}
        {labels.map((l, i) => (
          <SvgText
            key={`${l}-${i}`}
            x={xAt(i)}
            y={height - 8}
            fontSize={10}
            fill={COLORS.textMuted}
            textAnchor={
              n > 1 && i === 0
                ? "start"
                : n > 1 && i === n - 1
                ? "end"
                : "middle"
            }
          >
            {l}
          </SvgText>
        ))}

        {/* Active guide line */}
        {active !== null && (
          <Line
            x1={xAt(active)}
            x2={xAt(active)}
            y1={padT}
            y2={padT + plotH}
            stroke="rgba(255,255,255,0.25)"
            strokeWidth={1}
          />
        )}

        {/* Series */}
        {series.map((s) => {
          const pts = s.values.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
          if (pts.length === 0) return null;
          const line = smoothPath(pts);
          const base = padT + plotH;
          const areaPath = `${line} L ${pts[pts.length - 1].x} ${base} L ${
            pts[0].x
          } ${base} Z`;
          return (
            <React.Fragment key={s.key}>
              {s.area && <Path d={areaPath} fill={`url(#grad-${s.key})`} />}
              <Path
                d={line}
                stroke={s.color}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
              />
              {pts.map((p, i) => (
                <Circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={active === i ? 5 : 3}
                  fill={s.color}
                  stroke={COLORS.card}
                  strokeWidth={active === i ? 2 : 0}
                />
              ))}
            </React.Fragment>
          );
        })}
      </Svg>

      {/* Touch targets, one per month */}
      {labels.map((_, i) => (
        <Pressable
          key={i}
          onPress={() => setActive(active === i ? null : i)}
          style={{
            position: "absolute",
            top: 0,
            height: height - padB,
            width: Math.max(colW, 28),
            left: xAt(i) - Math.max(colW, 28) / 2,
          }}
        />
      ))}

      {/* Tooltip */}
      {active !== null && (
        <View
          pointerEvents="none"
          style={[styles.tooltip, { width: tipW, left: tipLeft, top: padT }]}
        >
          <Text style={styles.tooltipTitle}>{labels[active]}</Text>
          {series.map((s) => (
            <Text key={s.key} style={[styles.tooltipRow, { color: s.color }]}>
              {s.label} : {valueFormat(s.values[active] ?? 0)}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

// ─── Donut chart ────────────────────────────────────────────────────────────
const Donut = ({
  segments,
  size = 160,
  stroke = 28,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  stroke?: number;
}) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((a, s) => a + s.value, 0);
  const visible = segments.filter((s) => s.value > 0).length;
  const gap = visible > 1 ? 4 : 0;
  let acc = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
          fill="none"
        />
        {total > 0 &&
          segments.map((s) => {
            if (s.value <= 0) return null;
            const full = (s.value / total) * c;
            const len = Math.max(full - gap, 0.5);
            const offset = acc;
            acc += full;
            return (
              <Circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={s.color}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                rotation={-90}
                origin={`${size / 2}, ${size / 2}`}
              />
            );
          })}
      </Svg>
      <View style={styles.donutCenter} pointerEvents="none">
        <Text style={styles.donutTotal}>{total}</Text>
        <Text style={styles.donutTotalLabel}>TOTAL</Text>
      </View>
    </View>
  );
};

// ─── Screen ─────────────────────────────────────────────────────────────────
export default function AdminDashboard({
  navigation,
  user,
}: {
  navigation?: any;
  user: any;
}) {
  const { width: winW } = useWindowDimensions();
  const [data, setData] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingTasks, setPendingTasks] = useState<any[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [completingId, setCompletingId] = useState<number | null>(null);

  // Pending tasks assigned to this admin: GET admin/admin-tasks/pending-for-dashboard
  const fetchPendingTasks = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) return;
      const res = await axios.get(
        `${BASE_URL}/admin/admin-tasks/pending-for-dashboard`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.data?.success) {
        const list = Array.isArray(res.data?.data?.tasks)
          ? res.data.data.tasks
          : [];
        setPendingTasks(list);
        const n = Number(res.data?.data?.pending_count);
        setPendingCount(Number.isFinite(n) ? n : list.length);
      }
    } catch (e) {
      console.log("Admin dashboard: pending tasks error", e);
    }
  }, []);

  // Mark Complete: admin/admin-tasks/<id>/status  { status: "completed" }
  const completeTask = async (id: number) => {
    try {
      setCompletingId(id);
      const token = await AsyncStorage.getItem("@auth_token");
      let res: Response | null = null;
      // HTTP method isn't confirmed; next one is tried only on 405 (same as Admin Tasks page)
      for (const method of ["PATCH", "POST", "PUT"]) {
        res = await fetch(`${BASE_URL}/admin/admin-tasks/${id}/status`, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "completed" }),
        });
        if (res.status !== 405) break;
      }
      const json = await res?.json().catch(() => null);
      if (!res?.ok || json?.success === false) {
        Alert.alert("Error", json?.message || "Failed to update task.");
        return;
      }
      Toast.show({
        type: "success",
        text1: json?.message || "Task completed",
      });
      await fetchPendingTasks();
    } catch (e) {
      console.log("Admin dashboard: complete task error", e);
      Alert.alert("Error", "Failed to update task.");
    } finally {
      setCompletingId(null);
    }
  };

  const fetchAll = useCallback(async () => {
    setError(null);
    fetchPendingTasks();
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) {
        setError("You are not signed in.");
        return;
      }

      const res = await axios.get(`${BASE_URL}/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.data?.success) {
        setData(res.data?.data || {});
      } else {
        setError(res.data?.message || "Could not load dashboard data.");
      }

      // Name / email for the header (stored user may not carry the email)
      if (user?.id && !user?.email) {
        try {
          const pRes = await getUserProfile(user.id);
          setProfile(pRes?.data || pRes || null);
        } catch (e) {
          console.log("Admin dashboard: profile fetch error", e);
        }
      }
    } catch (e: any) {
      console.log("Admin dashboard: fetch error", e);
      setError(e?.response?.data?.message || "Could not load dashboard data.");
    }
  }, [user?.id, user?.email, fetchPendingTasks]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchAll();
      setLoading(false);
    })();
  }, [fetchAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchAll();
    } finally {
      setRefreshing(false);
    }
  };

  // ─── Responsive layout ───────────────────────────────────────────────────

  const isTablet = winW >= 768;
  const isDesktop = winW >= 1100;
  const contentW = Math.min(winW, CONTENT_MAX_WIDTH);
  const pad = isDesktop ? 32 : isTablet ? 24 : 16;
  const innerW = contentW - pad * 2;
  const statCols = isTablet ? 4 : 2;
  const statGap = 12;
  const statW = Math.floor((innerW - statGap * (statCols - 1)) / statCols);
  const chartGap = 16;
  const chartCardW = isDesktop ? Math.floor((innerW - chartGap) / 2) : innerW;
  const chartW = chartCardW - 34; // card padding + border
  const partnersListMaxH = isTablet ? 420 : 320;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <BrandLoader size={60} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  const adminName = profile?.name || user?.name || "Admin";
  const adminEmail = profile?.email || user?.email || "";

  const totalRevenue = num(data?.total_revenue);
  const staffCount = num(data?.staff_count);
  const contractorCount = num(data?.contractor_count);
  const customerCount = num(data?.customer_count);

  const revenueSeries: any[] = Array.isArray(data?.last_6_months_revenue)
    ? data.last_6_months_revenue
    : [];
  const jobsSeries: any[] = Array.isArray(data?.last_6_months_jobs)
    ? data.last_6_months_jobs
    : [];
  const partners: any[] = Array.isArray(data?.contractors)
    ? data.contractors
    : [];

  const stats = [
    {
      label: "TOTAL USERS",
      value: String(num(data?.total_users)),
      accent: ACCENTS.teal,
      Icon: Users,
    },
    {
      label: "TOTAL JOBS",
      value: String(num(data?.total_jobs)),
      accent: ACCENTS.blue,
      Icon: Briefcase,
    },
    {
      label: "TOTAL REVENUE",
      value: money(totalRevenue),
      accent: ACCENTS.amber,
      Icon: DollarSign,
    },
    {
      label: "THIS MONTH REVENUE",
      value: money(data?.this_month_revenue),
      accent: ACCENTS.green,
      Icon: TrendingUp,
    },
    {
      label: "STAFF MEMBERS",
      value: String(staffCount),
      accent: ACCENTS.purple,
      Icon: User,
    },
    {
      label: "RESOURCE PARTNERS",
      value: String(contractorCount),
      accent: ACCENTS.lime,
      Icon: UserCheck,
    },
    {
      label: "CLIENTS",
      value: String(customerCount),
      accent: ACCENTS.blue,
      Icon: Building2,
    },
    {
      label: "COMPLETED JOBS",
      value: String(num(data?.completed_jobs_count)),
      accent: ACCENTS.green,
      Icon: CheckCircle,
    },
  ];

  const donutSegments = [
    { label: "Staff", value: staffCount, color: COLORS.primaryLight },
    { label: "Contractors", value: contractorCount, color: COLORS.lime },
    { label: "Clients", value: customerCount, color: COLORS.slate },
  ];

  const partnerJobs = (p: any) =>
    num(
      p?.completed_jobs ??
        p?.jobs_completed ??
        p?.completed_jobs_count ??
        p?.total_jobs,
    );
  const partnerRevenue = (p: any) => num(p?.total_revenue ?? p?.revenue);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainScrollContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.lime}
            progressBackgroundColor={COLORS.card}
          />
        }
      >
        <View
          style={[styles.column, { width: contentW, paddingHorizontal: pad }]}
        >
          {/* Hero */}
          <View style={[styles.heroCard, isTablet && styles.heroCardWide]}>
            <LinearGradient
              pointerEvents="none"
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.heroLeft}>
              <GradientBox
                colors={[COLORS.lime, COLORS.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.avatarRing}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {getInitials(adminName)}
                  </Text>
                </View>
              </GradientBox>

              <View style={{ flex: 1, marginLeft: 14 }}>
                <View style={styles.livePill}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>LIVE</Text>
                </View>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  Admin Panel — {adminName}
                </Text>
                <Text style={styles.heroSubtitle}>
                  Platform Management and Analytics
                </Text>
                {!!adminEmail && (
                  <View style={styles.emailPill}>
                    <Mail size={13} color={COLORS.primaryLight} />
                    <Text style={styles.emailText} numberOfLines={1}>
                      {adminEmail}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.heroActions}>
                <AdminHeaderActions userId={user?.id} navigation={navigation} />
              </View>
            </View>

            <View
              style={isTablet ? styles.heroRevenueWide : styles.heroRevenue}
            >
              <Text style={styles.heroRevenueLabel}>TOTAL REVENUE</Text>
              <Text
                style={styles.heroRevenueValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {money(totalRevenue)}
              </Text>
            </View>
          </View>

          {!!error && (
            <View style={styles.errorCard}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={onRefresh} activeOpacity={0.8}>
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Stat cards */}
          <View style={[styles.statsGrid, { gap: statGap }]}>
            {stats.map((s) => (
              <View key={s.label} style={[styles.statCard, { width: statW }]}>
                <View
                  style={[
                    styles.statAccentLine,
                    { backgroundColor: s.accent.icon },
                  ]}
                />
                <View
                  style={[
                    styles.statIconBadge,
                    { backgroundColor: s.accent.tint },
                  ]}
                >
                  <s.Icon size={18} color={s.accent.icon} />
                </View>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {s.label}
                </Text>
                <Text
                  style={styles.statValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {s.value}
                </Text>
              </View>
            ))}
          </View>

          {/* Pending Tasks */}
          <View style={[styles.panel, { width: innerW, marginTop: 16 }]}>
            <View style={styles.tasksHeader}>
              <View style={styles.tasksTitleWrap}>
                <Text style={styles.panelTitle}>Pending Tasks</Text>
                <View style={styles.tasksCountBadge}>
                  <Text style={styles.tasksCountText}>{pendingCount}</Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation?.navigate?.("AdminTasks")}
              >
                <Text style={styles.tasksViewAll}>View All Tasks</Text>
              </TouchableOpacity>
            </View>

            {pendingTasks.length === 0 ? (
              <Text style={styles.emptyText}>No pending tasks</Text>
            ) : (
              pendingTasks.map((t: any, i: number) => (
                <View
                  key={t?.id ?? i}
                  style={[
                    styles.taskRow,
                    i === pendingTasks.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.taskTitle} numberOfLines={2}>
                      {t?.title}
                    </Text>
                    {!!t?.assigned_by?.name && (
                      <Text style={styles.taskSub} numberOfLines={1}>
                        Assigned by {t.assigned_by.name}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    style={styles.taskCompleteBtn}
                    activeOpacity={0.85}
                    disabled={completingId === t?.id}
                    onPress={() => completeTask(t.id)}
                  >
                    {completingId === t?.id ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.taskCompleteText}>Mark Complete</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>

          {/* User breakdown + Revenue trend */}
          {/* <View
            style={[
              styles.chartsRow,
              isDesktop && { flexDirection: "row", gap: chartGap },
            ]}
          >
            <View style={[styles.panel, { width: chartCardW }]}>
              <Text style={styles.panelTitle}>User Breakdown</Text>
              <View style={{ alignItems: "center", marginTop: 18 }}>
                <Donut segments={donutSegments} />
                <View style={styles.legendRow}>
                  {[...donutSegments].reverse().map((s) => (
                    <View key={s.label} style={styles.legendItem}>
                      <View
                        style={[styles.legendDot, { backgroundColor: s.color }]}
                      />
                      <Text style={[styles.legendText, { color: s.color }]}>
                        {s.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <View style={[styles.panel, { width: chartCardW }]}>
              <Text style={styles.panelTitle}>Revenue Trend</Text>
              {revenueSeries.length === 0 ? (
                <Text style={styles.emptyText}>No revenue data yet.</Text>
              ) : (
                <View style={{ marginTop: 14 }}>
                  <TrendChart
                    width={chartW}
                    labels={revenueSeries.map((m) => fmtMonth(m.month))}
                    series={[
                      {
                        key: "revenue",
                        label: "Revenue",
                        color: COLORS.primaryLight,
                        values: revenueSeries.map((m) => num(m.revenue)),
                        area: true,
                      },
                    ]}
                    yFormat={shortMoney}
                    valueFormat={money}
                  />
                </View>
              )}
            </View>
          </View> */}

          {/* Job trends */}
          {/* <View style={[styles.panel, { width: innerW, marginTop: 16 }]}>
            <Text style={styles.panelTitle}>Job Trends</Text>
            {jobsSeries.length === 0 ? (
              <Text style={styles.emptyText}>No job data yet.</Text>
            ) : (
              <View style={{ marginTop: 14 }}>
                <TrendChart
                  width={innerW - 34}
                  labels={jobsSeries.map((m) => fmtMonth(m.month))}
                  series={[
                    {
                      key: "pending",
                      label: "Pending Jobs",
                      color: COLORS.amber,
                      values: jobsSeries.map((m) => num(m.pending_jobs)),
                    },
                    {
                      key: "completed",
                      label: "Completed Jobs",
                      color: COLORS.success,
                      values: jobsSeries.map((m) => num(m.completed_jobs)),
                    },
                  ]}
                  yFormat={(v) => String(Math.round(v))}
                  valueFormat={(v) => String(Math.round(v))}
                />
                <View style={styles.legendRow}>
                  <View style={styles.legendItem}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: COLORS.success },
                      ]}
                    />
                    <Text
                      style={[styles.legendText, { color: COLORS.success }]}
                    >
                      Completed Jobs
                    </Text>
                  </View>
                  <View style={styles.legendItem}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: COLORS.amber },
                      ]}
                    />
                    <Text style={[styles.legendText, { color: COLORS.amber }]}>
                      Pending Jobs
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View> */}

          {/* Top Performing Resource Partners — all partners, scrollable inside card */}
          <View style={[styles.panel, { width: innerW, marginTop: 16 }]}>
            <View style={styles.panelTitleRow}>
              <Text style={styles.panelTitle}>
                Top Performing Resource Partners
              </Text>
              <Text style={styles.partnerCountBadge}>
                {partners.length} total
              </Text>
            </View>

            <View style={styles.tableHeader}>
              <Text style={[styles.th, { flex: 2.4 }]}>PARTNER</Text>
              <Text style={[styles.th, styles.center, { flex: 0.9 }]}>
                STAFF
              </Text>
              <Text style={[styles.th, styles.center, { flex: 0.9 }]}>
                JOBS
              </Text>
              <Text style={[styles.th, styles.right, { flex: 1.5 }]}>
                REVENUE
              </Text>
            </View>

            {partners.length === 0 ? (
              <Text style={styles.emptyText}>No resource partners yet.</Text>
            ) : (
              <ScrollView
                style={{ maxHeight: partnersListMaxH }}
                nestedScrollEnabled
                showsVerticalScrollIndicator
                persistentScrollbar
              >
                {partners.map((p, idx) => (
                  <View
                    key={p?.id ?? idx}
                    style={[styles.tr, idx === 0 && { borderTopWidth: 0 }]}
                  >
                    <View style={[styles.partnerCell, { flex: 2.4 }]}>
                      <View style={styles.partnerAvatar}>
                        <Text style={styles.partnerAvatarText}>
                          {getInitials(p?.name || "")}
                        </Text>
                      </View>
                      <Text style={styles.partnerName} numberOfLines={1}>
                        {p?.name || "—"}
                      </Text>
                    </View>
                    <Text style={[styles.td, styles.center, { flex: 0.9 }]}>
                      {num(p?.staff_count)}
                    </Text>
                    <Text style={[styles.td, styles.center, { flex: 0.9 }]}>
                      {partnerJobs(p)}
                    </Text>
                    <Text
                      style={[styles.tdMoney, styles.right, { flex: 1.5 }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {money(partnerRevenue(p))}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  heroActions: { marginLeft: 10, alignSelf: "flex-start" },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    // iOS SafeAreaView already adds the notch/status-bar inset
    paddingTop: Platform.OS === "android" ? 25 : 0,
  },
  mainScroll: { flex: 1 },
  mainScrollContent: {
    // paddingTop: 12,
    paddingBottom: 120,
    alignItems: "center",
  },
  column: { alignSelf: "center" },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  loadingText: { marginTop: 15, fontSize: 16, color: COLORS.text },

  // Hero
  heroCard: {
    borderRadius: 24,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroCardWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
  },
  heroLeft: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  avatarRing: { padding: 2.5, borderRadius: 40 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  avatarText: { color: COLORS.text, fontWeight: "800", fontSize: 14 },
  livePill: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primaryLight,
    marginRight: 6,
  },
  liveText: {
    color: COLORS.primaryLight,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSubtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  emailPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: "rgba(255,255,255,0.04)",
    maxWidth: "100%",
  },
  emailText: { color: COLORS.textSecondary, fontSize: 11, flexShrink: 1 },
  heroRevenue: {
    marginTop: 10,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  heroRevenueWide: { alignItems: "flex-end", marginLeft: 16 },
  heroRevenueLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  heroRevenueValue: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginTop: 2,
  },

  errorCard: {
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.32)",
    backgroundColor: "rgba(248,113,113,0.12)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  errorText: { color: COLORS.danger, fontSize: 11, flex: 1, marginRight: 12 },
  retryText: { color: COLORS.lime, fontWeight: "700", fontSize: 11 },

  // Stats
  statsGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 10 },
  statCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 12,
    overflow: "hidden",
  },
  statAccentLine: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  statIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
    letterSpacing: -0.3,
  },

  // Panels
  chartsRow: { marginTop: 10, gap: 16 },
  panel: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
  },
  panelTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13, marginTop: 16 },

  // Legend
  legendRow: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 16,
    marginTop: 10,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontSize: 13, fontWeight: "600" },

  // Donut
  donutCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  donutTotal: { color: COLORS.text, fontSize: 30, fontWeight: "800" },
  donutTotalLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
  },

  // Tooltip
  tooltip: {
    position: "absolute",
    backgroundColor: COLORS.cardElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tooltipTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 4,
  },
  tooltipRow: { fontSize: 13, fontWeight: "600", marginTop: 2 },

  // Table
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  th: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  tr: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
  },
  td: { color: COLORS.text, fontSize: 14 },
  tdMoney: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  center: { textAlign: "center" },
  right: { textAlign: "right" },
  partnerCell: { flexDirection: "row", alignItems: "center", paddingRight: 8 },
  partnerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(8,127,114,0.22)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  partnerAvatarText: {
    color: COLORS.primaryLight,
    fontSize: 11,
    fontWeight: "800",
  },
  partnerName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
    flexShrink: 1,
  },
  tasksHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  tasksTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  tasksCountBadge: {
    minWidth: 15,
    height: 17,
    borderRadius: 7,
    paddingHorizontal: 7,
    backgroundColor: COLORS.amber,
    alignItems: "center",
    justifyContent: "center",
  },
  tasksCountText: { color: "#fff", fontSize: 8, fontWeight: "800" },
  tasksViewAll: { color: COLORS.lime, fontSize: 11, fontWeight: "800" },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  taskTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  taskSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  taskCompleteBtn: {
    minWidth: 112,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  taskCompleteText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  panelTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  partnerCountBadge: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.lime,
    backgroundColor: COLORS.limeGlow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
  },
});
