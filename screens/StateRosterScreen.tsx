import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  StatusBar,
  Modal,
  Image,
  Linking,
  ActivityIndicator,
  Pressable,
  Switch,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import GradientBox from "./GradientBox";
import SafeModalView from "./SafeModalView";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Search,
  RefreshCw,
  Plus,
  Clock,
  X,
  List,
  Info,
  Pencil,
  UserPlus,
  Trash2,
  ArrowLeftRight,
  Coffee,
  AlertTriangle,
  AlertCircle,
  MapPin,
  Building2,
  Ban,
  Star,
  Download,
  ClipboardList,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  UploadCloud,
  Send,
  Minus,
} from "lucide-react-native";
import { pick, types } from "@react-native-documents/picker";
import ImageResizer from "react-native-image-resizer";
import * as Lucide from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import Toast from "react-native-toast-message";
import BrandLoader from "./BrandLoader";
import { BASE_URL, postJob, uploadFile } from "../services/authApi";
import { calcAdminFinancials } from "./adminJobPricing";
import { AdminPostSection, PostingMethod } from "./AdminJobSections";
import RosterScheduleBuilder, { DaySchedule } from "./RosterJobSchedule";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  lime: "#A6BE4E",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  todayBg: "rgba(8,127,114,0.20)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
};

const STATE_NAMES: Record<string, string> = {
  VIC: "Victoria",
  NSW: "New South Wales",
  QLD: "Queensland",
  TAS: "Tasmania",
  WA: "Western Australia",
  SA: "South Australia",
  ACT: "ACT",
  NT: "Northern Territory",
};

const LEGEND: { label: string; color: string }[] = [
  { label: "Pending", color: "#F5C842" },
  { label: "Confirmed", color: "#4B9EF5" },
  { label: "Completed", color: "#34C88A" },
  { label: "Publish", color: "#2F8F83" },
  { label: "Unpublish", color: "#8C9BB5" },
  { label: "Rejected", color: "#F87171" },
  { label: "Missed", color: "#C0314B" },
  { label: "Cancelled", color: "#EF6B6B" },
  { label: "Mock", color: "#A78BFA" },
  { label: "OpNotes", color: "#F5A623" },
  { label: "Uncovered", color: "#8C9BB5" },
];
const COLOR_OF = (label: string) =>
  LEGEND.find((l) => l.label === label)?.color || "#8C9BB5";

// Handshake only exists in newer lucide versions -> safe fallback
const HandshakeIcon: any = (Lucide as any).Handshake || (Lucide as any).Users;

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = [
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

const p2 = (n: number) => String(n).padStart(2, "0");
const fmtMMDDYYYY = (d: Date) =>
  `${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${d.getFullYear()}`;
const ymd = (d: Date) =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const getMonday = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
const parseDT = (raw?: string | null): Date | null => {
  if (!raw) return null;
  // "10/19/2026 02:15 PM" (sign-in time format from the API)
  const us = String(raw).match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)?/i,
  );
  if (us) {
    let h = +us[4];
    const ap = (us[6] || "").toUpperCase();
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return new Date(+us[3], +us[1] - 1, +us[2], h, +us[5]);
  }
  const m = String(raw).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};
const fmtH = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const fmtLong = (d: Date) =>
  `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
const fmtDateTime = (raw?: any) => {
  if (!raw) return "N/A";
  const d = parseDT(String(raw));
  if (!d) return String(raw);
  const h = d.getHours();
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(
    h % 12 === 0 ? 12 : h % 12,
  )}:${p2(d.getMinutes())} ${h >= 12 ? "PM" : "AM"}`;
};

type Shift = {
  id: number;
  siteId: any;
  siteName: string;
  date: Date;
  dayKey: string;
  start: string;
  end: string;
  hours: number;
  who: string; // guard name or "Unassigned"
  displayWho: string; // shown name: guard, else contractor, else "Unassigned"
  status: string; // Pending | Confirmed | Completed | Cancelled | ...
  colors: [string, string];
  contractorTag: string; // "Contractor #937" / contractor name ("" when none)
  raw: any;
};

const STATUS_GRADIENT: Record<string, [string, string]> = {
  Pending: ["#F7D154", "#E6B422"],
  Confirmed: ["#5DB1F1", "#3F93DC"],
  Completed: ["#5CC98C", "#3FA464"],
  Cancelled: ["#E05252", "#8E2323"],
  Rejected: ["#F28B8B", "#D95555"],
  Missed: ["#C0314B", "#8A1F34"],
  Mock: ["#B79BFA", "#8B6BE0"],
};

const toShift = (j: any, site: any): Shift | null => {
  const s = parseDT(j.start);
  const e = parseDT(j.end);
  if (!s) return null;
  const hours =
    Number(j.hours) > 0
      ? Number(j.hours)
      : e
      ? Math.max(0, (e.getTime() - s.getTime()) / 3600000)
      : 0;

  const has = (v: any) => v !== null && v !== undefined && v !== "";
  const guardName = j.guards?.name || j.guard?.name || "";
  const assigned = has(j.assigned_to) || !!guardName;
  const accepted = has(j.accepted_by);

  const raw = String(j.job_status || "")
    .toLowerCase()
    .trim();
  let status = "Pending";
  if (raw === "cancelled" || raw === "canceled") status = "Cancelled";
  else if (raw === "completed" || raw === "complete") status = "Completed";
  else if (raw === "rejected") status = "Rejected";
  else if (raw === "missed") status = "Missed";
  else if (raw === "mock") status = "Mock";
  else if (["confirmed", "accepted", "assigned"].includes(raw))
    status = "Confirmed";

  const contractorTag = accepted
    ? String(
        j.contractor?.name ||
          j.contractor?.company_name ||
          `Contractor #${j.accepted_by}`,
      )
    : "";

  return {
    id: j.id,
    siteId: site.id,
    siteName: site.site_name,
    date: s,
    dayKey: ymd(s),
    start: `${p2(s.getHours())}:${p2(s.getMinutes())}`,
    end: e ? `${p2(e.getHours())}:${p2(e.getMinutes())}` : "",
    hours,
    who: guardName || "Unassigned",
    displayWho: guardName
      ? guardName
      : contractorTag
      ? `Unassigned (${contractorTag})`
      : "Unassigned",
    status,
    colors: STATUS_GRADIENT[status] || STATUS_GRADIENT.Pending,
    contractorTag,
    raw: j,
  };
};

// ---------- sign in/out response normaliser ----------
// The API field names are not documented, so search the whole response by
// meaning (sign-in / sign-out + time / notes / picture / lat / lng).
const ORIGIN = (String(BASE_URL).match(/^(https?:\/\/[^/]+)/) || [])[1] || "";

const toImageUrl = (v: any): string | null => {
  if (typeof v !== "string" || !v.trim()) return null;
  const t = v.trim();
  if (/^(https?:|data:image)/i.test(t)) return t;
  const path = t.replace(/^\/+/, "");
  // bare file name (e.g. "vIpFMb...jpg") lives under /uploads
  return /^(uploads|storage)\//i.test(path)
    ? `${ORIGIN}/${path}`
    : `${ORIGIN}/uploads/${path}`;
};

// Same file can live on the API host of this build or on production, so try
// every likely location and fall through on load error (see SmartImage).
const PROD_UPLOADS = "https://apis.staffoo.com.au/uploads";
const PROD_HOST = "https://apis.staffoo.com.au";
const STAGING_HOST = "https://apis-staging.staffoo.com.au";
// folder: "incident" (prod host) | "footpatrol" (staging host) - these report
// images are NOT under /uploads even when the API says so.
const imageCandidates = (
  v: any,
  folder?: "incident" | "footpatrol",
): string[] => {
  if (typeof v !== "string" || !v.trim()) return [];
  const t = v.trim();
  if (/^data:image/i.test(t)) return [t];
  const base = t.split("?")[0].split("/").pop() || "";
  const list: string[] = [];
  if (folder && base) {
    const hosts =
      folder === "incident"
        ? [PROD_HOST, ORIGIN, STAGING_HOST]
        : [STAGING_HOST, ORIGIN, PROD_HOST];
    hosts.forEach((h) => list.push(`${h}/${folder}/${base}`));
  }
  if (/^https?:/i.test(t)) list.push(t);
  else {
    const u = toImageUrl(t);
    if (u) list.push(u);
  }
  if (base) list.push(`${ORIGIN}/uploads/${base}`, `${PROD_UPLOADS}/${base}`);
  return Array.from(new Set(list.filter(Boolean)));
};

const apiPost = async (endpoint: string, body: any) => {
  const token = await AsyncStorage.getItem("@auth_token");
  const res = await axios.post(`${BASE_URL}/${endpoint}`, body, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  return res.data;
};

const apiGet = async (endpoint: string) => {
  const token = await AsyncStorage.getItem("@auth_token");
  const res = await axios.get(`${BASE_URL}/${endpoint}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  return res.data;
};

const flatten = (o: any, path = "", out: [string, any][] = []) => {
  if (o && typeof o === "object") {
    Object.keys(o).forEach((k) =>
      flatten(o[k], path ? `${path}.${k}` : k, out),
    );
  } else if (o !== null && o !== undefined && o !== "") {
    out.push([path.toLowerCase().replace(/[^a-z0-9.]/g, ""), o]);
  }
  return out;
};

const findArrays = (o: any, keyRe: RegExp, depth = 0): any[] => {
  if (!o || typeof o !== "object" || depth > 4) return [];
  for (const k of Object.keys(o)) {
    if (keyRe.test(k.toLowerCase())) {
      const v = o[k];
      if (Array.isArray(v)) return v;
      if (v && typeof v === "object") return [v];
    }
  }
  for (const k of Object.keys(o)) {
    const r = findArrays(o[k], keyRe, depth + 1);
    if (r.length) return r;
  }
  return [];
};

const normalizeActivity = (payload: any) => {
  const root = payload?.data ?? payload;
  if (!root || typeof root !== "object") return null;
  const flat = flatten(root);
  const IN = /(sign|check|clock)(ed)?in/;
  const OUT = /(sign|check|clock)(ed)?out/;

  const find = (dir: RegExp, kind: RegExp, valueOk?: (v: any) => boolean) => {
    const hit = flat.find(([path, v]) => {
      if (!dir.test(path)) return false;
      const seg = path.split(".").pop() || "";
      return kind.test(seg) && (!valueOk || valueOk(v));
    });
    return hit ? hit[1] : null;
  };

  const TIME = /(time|at|date|datetime)$/;
  const NOTES = /(note|notes|comment|remark)/;
  const PIC = /(image|img|picture|photo|selfie|pic|file|url|path)/;
  const isCoordStr = (v: any) =>
    typeof v === "string" &&
    /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(v.trim());

  const coords = (dir: RegExp) => {
    let lat = find(dir, /(^lat$|latitude|lat$)/);
    let lng = find(dir, /(^lng$|^lon$|longitude|long$|lng$)/);
    if (!lat || !lng) {
      const c = find(dir, /(coord|location|latlng)/, isCoordStr);
      if (c) {
        const [a, b] = String(c)
          .split(",")
          .map((x) => x.trim());
        lat = a;
        lng = b;
      }
    }
    return { lat, lng };
  };

  const inC = coords(IN);
  const outC = coords(OUT);

  return {
    signinTime: find(IN, TIME),
    signoutTime: find(OUT, TIME),
    signinNotes: find(IN, NOTES),
    signoutNotes: find(OUT, NOTES),
    signinPic: toImageUrl(find(IN, PIC, (v) => typeof v === "string")),
    signoutPic: toImageUrl(find(OUT, PIC, (v) => typeof v === "string")),
    signinLat: inC.lat,
    signinLng: inC.lng,
    signoutLat: outC.lat,
    signoutLng: outC.lng,
    breaks: findArrays(root, /break/),
    incidents: findArrays(root, /incident/),
    foot: findArrays(root, /foot/),
  };
};

// get-jobSignIn-jobSignOut returns: data.{signin_time, signin_notes,
// signin_selfie, location, signout_time, signout_notes, signout_selfie,
// signout_location}
const splitCoords = (v: any) => {
  if (typeof v !== "string") return { lat: null, lng: null };
  const [a, b] = v.split(",").map((x) => x.trim());
  return a && b ? { lat: a, lng: b } : { lat: null, lng: null };
};

const normalizeSignInOut = (payload: any) => {
  const d = payload?.data;
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const inC = splitCoords(d.location);
  const outC = splitCoords(d.signout_location);
  return {
    signinTime: d.signin_time || null,
    signoutTime: d.signout_time || null,
    signinNotes: d.signin_notes || null,
    signoutNotes: d.signout_notes || null,
    signinPic: toImageUrl(d.signin_selfie),
    signoutPic: toImageUrl(d.signout_selfie),
    signinLat: inC.lat,
    signinLng: inC.lng,
    signoutLat: outC.lat,
    signoutLng: outC.lng,
  };
};

// Payload for all 4 job-activity APIs:
//  - guard assigned (completed / confirmed shift) -> { roster_id, guard_id }
//  - unassigned shift                              -> { roster_id } only
const buildActivityPayload = (sh: Shift) => {
  const raw = sh.raw || {};
  const guardId =
    raw.assigned_to ?? raw.guard_id ?? raw.guards?.id ?? raw.guard?.id ?? null;
  const has = guardId !== null && guardId !== undefined && guardId !== "";
  return has
    ? { roster_id: sh.id, guard_id: String(guardId) }
    : { roster_id: sh.id };
};

// list APIs (break / incident / foot patrol): accept array, {data: []} or {data: {}}
const extractList = (resData: any): any[] => {
  const d = resData?.data ?? resData;
  if (Array.isArray(d)) return d;
  if (d && typeof d === "object") {
    const arr = Object.values(d).find((v) => Array.isArray(v));
    if (Array.isArray(arr)) return arr as any[];
    return [d];
  }
  return [];
};

type ListKey = "break" | "incident" | "foot";
const LIST_ENDPOINT: Record<ListKey, string> = {
  break: "guard-break-details",
  incident: "guard-incident-report",
  foot: "guard-foot-patrol-report",
};

const TABS = [
  {
    key: "signinout",
    label: "Sign In/Out Details",
    bg: "rgba(34,181,201,0.22)",
    fg: "#6FD6E6",
    Icon: ArrowLeftRight,
    completedOnly: false,
  },
  {
    key: "break",
    label: "Break Details",
    bg: "rgba(245,200,66,0.18)",
    fg: "#F5C842",
    Icon: Coffee,
    completedOnly: false,
  },
  {
    key: "incident",
    label: "Incident Report",
    bg: "rgba(248,113,113,0.18)",
    fg: "#F87171",
    Icon: AlertTriangle,
    completedOnly: false,
  },
  {
    key: "foot",
    label: "Foot Patrol Report",
    bg: "rgba(217,121,43,0.20)",
    fg: "#E8895A",
    Icon: AlertCircle,
    completedOnly: false,
  },
  {
    key: "opnotes",
    label: "Operation Notes",
    bg: "rgba(200,210,90,0.18)",
    fg: "#D6DE6B",
    Icon: ClipboardList,
    completedOnly: false,
  },
  {
    key: "rating",
    label: "Rating",
    bg: "rgba(167,139,250,0.18)",
    fg: "#A78BFA",
    Icon: Star,
    completedOnly: false,
  },
  {
    key: "report",
    label: "End Job Report",
    bg: "rgba(52,200,138,0.16)",
    fg: "#34C88A",
    Icon: Download,
    completedOnly: true,
  },
] as const;

export default function StateRosterScreen({ navigation, route }: any) {
  const code: string = String(route?.params?.state || "VIC").toUpperCase();
  const stateName = STATE_NAMES[code] || code;

  // contractor (resource partner) cannot edit shift times; admin can
  const [userType, setUserType] = useState<string>("");
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem("user");
        const u = raw ? JSON.parse(raw) : null;
        const t = u?.user_type ?? u?.userType ?? u?.user?.user_type ?? "";
        setUserType(String(t).toLowerCase().trim());
      } catch {}
    })();
  }, []);
  const isContractor = userType === "contractor";

  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [weeks, setWeeks] = useState<1 | 2>(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [sites, setSites] = useState<any[]>([]);
  const [daysHours, setDaysHours] = useState<Record<string, number>>({});
  const [holidays, setHolidays] = useState<Record<string, string>>({});
  const reqRef = useRef(0);

  // admin/get-public-holiday -> { "2026-11-03": "Melbourne Cup", ... }
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await apiPost("admin/get-public-holiday", {
          state: code.toLowerCase(),
        });
        const map: Record<string, string> = {};
        (Array.isArray(r?.data) ? r.data : []).forEach((h: any) => {
          const m = String(h?.date || "").match(/^(\d{4})(\d{2})(\d{2})$/);
          const ok =
            h?.approved_status === undefined || Number(h.approved_status) === 1;
          if (m && ok)
            map[`${m[1]}-${m[2]}-${m[3]}`] =
              h.holiday_name || h.information || "Public Holiday";
        });
        if (alive) setHolidays(map);
      } catch {
        if (alive) setHolidays({});
      }
    })();
    return () => {
      alive = false;
    };
  }, [code]);

  // action popup + job activity modal
  const [actionShift, setActionShift] = useState<Shift | null>(null);
  // Remembers which shift's action menu a sub-modal was opened from, so
  // closing that sub-modal brings the menu (Job Activity / Job Information /
  // ...) back instead of closing everything.
  const [menuReturn, setMenuReturn] = useState<Shift | null>(null);
  const backToMenu = () => {
    if (menuReturn) setActionShift(menuReturn);
    setMenuReturn(null);
  };
  const [activityShift, setActivityShift] = useState<Shift | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activity, setActivity] = useState<any>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("signinout");
  const [lists, setLists] = useState<
    Partial<Record<ListKey, { items: any[]; meta: any }>>
  >({});
  const [reportDetail, setReportDetail] = useState<{
    kind: "incident" | "foot";
    item: any;
    meta: any;
  } | null>(null);
  const [viewImg, setViewImg] = useState<string | null>(null);
  const [infoShift, setInfoShift] = useState<Shift | null>(null);
  const [editShift, setEditShift] = useState<Shift | null>(null);
  const [delShift, setDelShift] = useState<Shift | null>(null);
  const [addTarget, setAddTarget] = useState<{
    site: any;
    date: Date;
    owner: string;
  } | null>(null);
  const [assignShift, setAssignShift] = useState<Shift | null>(null);
  const [listLoading, setListLoading] = useState<ListKey | null>(null);

  const days = useMemo(
    () => Array.from({ length: weeks * 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart, weeks],
  );
  const todayKey = ymd(new Date());

  const load = useCallback(async () => {
    const id = ++reqRef.current;
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const userStr = await AsyncStorage.getItem("user");
      if (!token || !userStr) return;
      const user = JSON.parse(userStr);
      const res = await axios.post(
        `${BASE_URL}/fetch-customer-sites`,
        {
          user_id: [user.id],
          states: [code.toLowerCase()],
          start: fmtMMDDYYYY(days[0]),
          end: fmtMMDDYYYY(days[days.length - 1]),
          roster_id: "1",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        },
      );
      if (id !== reqRef.current) return;
      if (res.data?.success) {
        setSites(Array.isArray(res.data.data) ? res.data.data : []);
        setDaysHours(res.data.days_hours || {});
      } else {
        setSites([]);
        setDaysHours({});
      }
    } catch (e) {
      console.log("State roster load error:", e);
      if (id === reqRef.current) setSites([]);
    } finally {
      if (id === reqRef.current) setLoading(false);
    }
  }, [code, days]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sites
      .filter(
        (s) =>
          !q ||
          String(s.site_name || "")
            .toLowerCase()
            .includes(q),
      )
      .map((s) => {
        const byDay: Record<string, Shift[]> = {};
        (s.job_roster || []).forEach((j: any) => {
          const sh = toShift(j, s);
          if (!sh) return;
          (byDay[sh.dayKey] = byDay[sh.dayKey] || []).push(sh);
        });
        Object.values(byDay).forEach((a) =>
          a.sort((x, y) => x.start.localeCompare(y.start)),
        );
        const total = Object.values(byDay)
          .flat()
          .reduce((sum, x) => sum + x.hours, 0);
        const owner =
          s.customer?.name ||
          s.user?.name ||
          s.client_name ||
          s.customer_name ||
          "";
        return { site: s, byDay, total, owner };
      });
  }, [sites, search]);

  const dayTotal = (d: Date) => {
    const computed = rows.reduce(
      (sum, r) =>
        sum + (r.byDay[ymd(d)] || []).reduce((a, x) => a + x.hours, 0),
      0,
    );
    const apiKey = `${DOW[d.getDay()]} , ${p2(d.getDate())}/${p2(
      d.getMonth() + 1,
    )}`;
    const api = daysHours[apiKey];
    return !search.trim() && typeof api === "number" ? api : computed;
  };

  const allShifts = rows.flatMap((r) => Object.values(r.byDay).flat());
  const grand = days.reduce((a, d) => a + dayTotal(d), 0);
  const uncoveredCount = allShifts.filter(
    (s) => s.who === "Unassigned" && s.status !== "Cancelled",
  ).length;

  const rangeLabel = `${MON[days[0].getMonth()]} ${days[0].getDate()} - ${
    days[days.length - 1].getMonth() !== days[0].getMonth()
      ? MON[days[days.length - 1].getMonth()] + " "
      : ""
  }${days[days.length - 1].getDate()}, ${days[days.length - 1].getFullYear()}`;
  const step = weeks * 7;

  // ---- 3-lines action: get-jobSignIn-jobSignOut ----
  const openActivity = async (sh: Shift) => {
    setMenuReturn(sh);
    setActionShift(null);
    setActivityShift(sh);
    setActivity(null);
    setLists({});
    setReportDetail(null);
    setTab("signinout");
    setActivityLoading(true);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const res = await axios.post(
        `${BASE_URL}/get-jobSignIn-jobSignOut`,
        buildActivityPayload(sh),
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        },
      );
      console.log("[JobActivity] response:", JSON.stringify(res.data));
      setActivity(
        res.data?.success
          ? normalizeSignInOut(res.data) || normalizeActivity(res.data)
          : null,
      );
    } catch (e) {
      // 404 "Record Not Found!" = nobody has signed in yet -> show N/A
      setActivity(null);
    } finally {
      setActivityLoading(false);
    }
  };

  // break / incident / foot patrol - called when the tab is opened
  const loadList = async (key: ListKey) => {
    if (!activityShift) return;
    setListLoading(key);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const res = await axios.post(
        `${BASE_URL}/${LIST_ENDPOINT[key]}`,
        buildActivityPayload(activityShift),
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        },
      );
      setLists((p) => ({
        ...p,
        [key]: {
          items: res.data?.success === false ? [] : extractList(res.data),
          meta: res.data || {},
        },
      }));
    } catch (e) {
      // 404 = no records
      setLists((p) => ({ ...p, [key]: { items: [], meta: {} } }));
    } finally {
      setListLoading(null);
    }
  };

  // "Download ... PDF": generate-incident-report / generate-foot-report -> open path
  const [generating, setGenerating] = useState<
    "incident" | "foot" | "shift" | null
  >(null);
  const downloadReport = async (kind: "incident" | "foot" | "shift") => {
    if (!activityShift || generating) return;
    setGenerating(kind);
    try {
      const r = await apiPost(
        kind === "incident"
          ? "generate-incident-report"
          : kind === "foot"
          ? "generate-foot-report"
          : "generate-shift-report",
        buildActivityPayload(activityShift),
      );
      if (r?.success && r?.path) {
        await Linking.openURL(String(r.path));
      } else {
        Toast.show({
          type: "error",
          text1: r?.message || "Failed to generate report",
        });
      }
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: apiErr(e, "Failed to generate report. Please try again."),
      });
    } finally {
      setGenerating(null);
    }
  };

  const onTabPress = (key: (typeof TABS)[number]["key"]) => {
    setTab(key);
    setReportDetail(null);
    if (
      (key === "break" || key === "incident" || key === "foot") &&
      lists[key] === undefined
    ) {
      loadList(key);
    }
  };

  const soon = (what: string) =>
    Toast.show({ type: "info", text1: `${what} is not connected yet` });

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar barStyle="light-content" />

      {/* ---------- Header ---------- */}
      <View style={styles.hero}>
        <LinearGradient
          pointerEvents="none"
          colors={[COLORS.heroBg1, COLORS.heroBg2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroTop}>
          <TouchableOpacity
            style={styles.heroBtn}
            onPress={() => navigation.goBack()}
          >
            <ChevronLeft size={20} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle} numberOfLines={1}>
              {stateName}
            </Text>
            <Text style={styles.heroSub}>Weekly roster</Text>
          </View>
          <TouchableOpacity style={styles.heroBtn} onPress={load}>
            <RefreshCw size={16} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <Stat label="SITES" value={String(rows.length)} />
          <Stat label="HOURS" value={`${fmtH(grand)}h`} />
          <Stat label="SHIFTS" value={String(allShifts.length)} />
          <Stat
            label="UNCOVERED"
            value={String(uncoveredCount)}
            warn={uncoveredCount > 0}
          />
        </View>

        <View style={styles.navRow}>
          <TouchableOpacity
            style={styles.navBtn}
            onPress={() => setWeekStart(addDays(weekStart, -step))}
          >
            <ChevronLeft size={18} color="#fff" />
          </TouchableOpacity>
          <View style={styles.rangePill}>
            <Calendar size={14} color={COLORS.lime} />
            <Text style={styles.rangeText} numberOfLines={1}>
              {rangeLabel}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.navBtn}
            onPress={() => setWeekStart(addDays(weekStart, step))}
          >
            <ChevronRight size={18} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.todayBtn}
            onPress={() => setWeekStart(getMonday(new Date()))}
          >
            <Text style={styles.todayText}>Today</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* search + 1W/2W */}
      <View style={styles.toolRow}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search sites..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
        </View>
        <View style={styles.toggle}>
          {([1, 2] as const).map((w) => (
            <TouchableOpacity
              key={w}
              onPress={() => setWeeks(w)}
              style={[styles.toggleItem, weeks === w && styles.toggleActive]}
            >
              <Text
                style={[styles.toggleText, weeks === w && { color: "#fff" }]}
              >
                {w}W
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.legendRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 12,
            gap: 8,
            alignItems: "center",
          }}
        >
          {LEGEND.map((l) => (
            <View
              key={l.label}
              style={[
                styles.legendChip,
                { borderColor: l.color, backgroundColor: l.color + "22" },
              ]}
            >
              <Text style={[styles.legendChipText, { color: l.color }]}>
                {l.label}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* ---------- Table: sites x dates ---------- */}
      {loading ? (
        <View style={styles.center}>
          <BrandLoader size={50} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 12, gap: 12 }}
            showsVerticalScrollIndicator={false}
          >
            {rows.length === 0 && (
              <View style={{ padding: 24 }}>
                <Text style={{ color: COLORS.textMuted }}>
                  No sites found for {stateName}.
                </Text>
              </View>
            )}

            {rows.map(({ site, byDay, total, owner }) => (
              <View key={site.id} style={styles.vSiteCard}>
                {/* site header */}
                <View style={styles.vSiteHead}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.tSiteName} numberOfLines={2}>
                      {site.site_name}
                    </Text>
                    {!!owner && (
                      <View style={styles.tOwnerRow}>
                        <Building2 size={11} color={COLORS.textMuted} />
                        <Text style={styles.tOwnerText} numberOfLines={1}>
                          {owner}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.tTotalChip}>
                    <Clock size={11} color={COLORS.lime} />
                    <Text style={styles.tTotalChipText}>
                      {fmtH(total)}h Total
                    </Text>
                  </View>
                </View>

                {/* days stacked vertically */}
                {days.map((d) => {
                  const list = byDay[ymd(d)] || [];
                  const isToday = ymd(d) === todayKey;
                  const hol = holidays[ymd(d)];
                  const isHol = !!hol;
                  return (
                    <View
                      key={ymd(d)}
                      style={[
                        styles.vDayRow,
                        isToday && { backgroundColor: "rgba(8,127,114,0.07)" },
                        isHol && rs.holCell,
                      ]}
                    >
                      {/* date column */}
                      <View
                        style={[
                          styles.vDateCol,
                          isToday && { backgroundColor: COLORS.todayBg },
                          isHol && rs.holHead,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tDayDow,
                            isToday && { color: COLORS.lime },
                          ]}
                        >
                          {DOW[d.getDay()].toUpperCase()}
                        </Text>
                        <Text
                          style={[
                            styles.vDayNum,
                            isToday && { color: COLORS.lime },
                          ]}
                        >
                          {d.getDate()}
                        </Text>
                        <Text style={styles.vMonText}>{MON[d.getMonth()]}</Text>
                        {isHol && (
                          <Star size={10} color="#F0A04B" fill="#F0A04B" />
                        )}
                      </View>

                      {/* shifts column */}
                      <View style={styles.vShiftCol}>
                        {isHol && (
                          <Text style={rs.holText} numberOfLines={2}>
                            {hol}
                          </Text>
                        )}
                        {list.map((sh) => (
                          <TouchableOpacity
                            key={sh.id}
                            activeOpacity={0.85}
                            onPress={() => {
                              setMenuReturn(null);
                              setActionShift(sh);
                            }}
                          >
                            {sh.status === "Cancelled" ? (
                              <GradientBox
                                colors={sh.colors}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={[styles.tShift, styles.tShiftCancelled]}
                              >
                                <View style={styles.tCancelTop}>
                                  <Text
                                    style={[
                                      styles.tShiftTime,
                                      styles.strike,
                                      { flex: 1 },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {sh.start}-{sh.end}
                                  </Text>
                                  <View style={styles.banBox}>
                                    <Ban size={11} color="#fff" />
                                  </View>
                                </View>
                                <View style={styles.tCancelBottom}>
                                  <View style={styles.xCircle}>
                                    <X
                                      size={8}
                                      color={sh.colors[1]}
                                      strokeWidth={3}
                                    />
                                  </View>
                                  <Text
                                    style={styles.cancelText}
                                    numberOfLines={1}
                                  >
                                    Cancelled Job
                                  </Text>
                                </View>
                              </GradientBox>
                            ) : (
                              <GradientBox
                                colors={sh.colors}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.tShift}
                              >
                                <Text
                                  style={styles.tShiftTime}
                                  numberOfLines={1}
                                >
                                  {sh.start} - {sh.end}
                                </Text>
                                {!!sh.contractorTag && (
                                  <View style={styles.tagRow}>
                                    <View style={styles.tagIcon}>
                                      <HandshakeIcon
                                        size={11}
                                        color="#0F5C52"
                                      />
                                    </View>
                                    <Text
                                      style={styles.tagText}
                                      numberOfLines={1}
                                    >
                                      {sh.contractorTag}
                                    </Text>
                                  </View>
                                )}
                                <Text
                                  style={styles.tShiftWho}
                                  numberOfLines={1}
                                >
                                  {sh.who}
                                </Text>
                              </GradientBox>
                            )}
                          </TouchableOpacity>
                        ))}
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => setAddTarget({ site, date: d, owner })}
                          style={styles.vAddBox}
                        >
                          <Plus size={14} color={COLORS.textMuted} />
                          <Text style={styles.tAddText}>Add shift</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          {/* Grand total bar */}
          <View style={styles.tFooter}>
            <View style={styles.tFootLabelCell}>
              <Text style={styles.tFootLabel}>GRAND TOTAL</Text>
              <Text style={styles.tFootGrand}>{fmtH(grand)}H</Text>
            </View>
          </View>
        </View>
      )}

      {/* ---------- Action popup ---------- */}
      <Modal
        visible={!!actionShift}
        transparent
        animationType="fade"
        onRequestClose={() => setActionShift(null)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            setActionShift(null);
            setMenuReturn(null);
          }}
        >
          {actionShift && (
            <Pressable style={rs.sheet} onPress={() => {}}>
              <GradientBox
                colors={[COLORS.heroBg1, COLORS.heroBg2]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={rs.sheetHead}
              >
                <View style={rs.sheetTop}>
                  <View style={rs.sheetIcon}>
                    <Building2 size={18} color={COLORS.lime} />
                  </View>
                  <Text style={rs.sheetTitle} numberOfLines={2}>
                    {actionShift.siteName}
                  </Text>
                </View>
                <View style={rs.metaWrap}>
                  <View style={rs.metaPill}>
                    <Calendar size={13} color={COLORS.textSecondary} />
                    <Text style={rs.metaPillText}>
                      {fmtLong(actionShift.date)}
                    </Text>
                  </View>
                  <View style={rs.metaPill}>
                    <Clock size={13} color={COLORS.lime} />
                    <Text
                      style={[
                        rs.metaPillText,
                        { color: COLORS.lime, fontWeight: "800" },
                      ]}
                    >
                      {actionShift.start} – {actionShift.end}
                    </Text>
                  </View>
                </View>
                <View style={rs.sheetBottom}>
                  <Text style={rs.sheetWho} numberOfLines={1}>
                    {actionShift.displayWho}
                  </Text>
                  <View
                    style={[
                      rs.statusPill,
                      { backgroundColor: actionShift.colors[0] + "33" },
                    ]}
                  >
                    <View
                      style={[
                        rs.statusDot,
                        { backgroundColor: actionShift.colors[0] },
                      ]}
                    />
                    <Text
                      style={[rs.statusText, { color: actionShift.colors[0] }]}
                    >
                      {actionShift.status}
                    </Text>
                  </View>
                </View>
              </GradientBox>
              <View style={rs.menu}>
                <MenuRow
                  Icon={List}
                  label="Job Activity"
                  color="#6FD6E6"
                  onPress={() => openActivity(actionShift)}
                />
                <MenuRow
                  Icon={Info}
                  label="Job Information"
                  color="#34C88A"
                  onPress={() => {
                    setMenuReturn(actionShift);
                    setInfoShift(actionShift);
                    setActionShift(null);
                  }}
                />
                {/* Cancelled / Completed: only activity + info. Confirmed: no assign. Others: all 5 */}
                {!isContractor &&
                  actionShift.status !== "Cancelled" &&
                  actionShift.status !== "Completed" && (
                    <MenuRow
                      Icon={Pencil}
                      label="Edit Time & Date"
                      color="#F5C842"
                      onPress={() => {
                        setMenuReturn(actionShift);
                        setEditShift(actionShift);
                        setActionShift(null);
                      }}
                    />
                  )}
                {actionShift.status !== "Cancelled" &&
                  actionShift.status !== "Completed" &&
                  (actionShift.status !== "Confirmed" || isContractor) &&
                  actionShift.who === "Unassigned" && (
                    <MenuRow
                      Icon={UserPlus}
                      label="Assign Staff"
                      color="#8FB8FF"
                      onPress={() => {
                        setMenuReturn(actionShift);
                        setAssignShift(actionShift);
                        setActionShift(null);
                      }}
                    />
                  )}
                {actionShift.status !== "Cancelled" &&
                  actionShift.status !== "Completed" && (
                    <MenuRow
                      Icon={Trash2}
                      label="Delete Job"
                      color="#F87171"
                      last
                      onPress={() => {
                        setMenuReturn(actionShift);
                        setDelShift(actionShift);
                        setActionShift(null);
                      }}
                    />
                  )}
              </View>
            </Pressable>
          )}
        </Pressable>
      </Modal>

      {/* ---------- Add Job (admin create job) modal ---------- */}
      {addTarget && (
        <AddRosterJobModal
          key={`${addTarget.site?.id}-${ymd(addTarget.date)}`}
          site={addTarget.site}
          date={addTarget.date}
          owner={addTarget.owner}
          onClose={() => setAddTarget(null)}
          onDone={() => {
            setAddTarget(null);
            load();
          }}
        />
      )}

      {/* ---------- Delete / Cancel Job modal ---------- */}
      {delShift && (
        <DeleteShiftModal
          key={delShift.id}
          shift={delShift}
          onClose={() => {
            setDelShift(null);
            backToMenu();
          }}
          onDone={() => {
            setDelShift(null);
            setMenuReturn(null);
            load();
          }}
        />
      )}

      {/* ---------- Assign Staff modal ---------- */}
      {assignShift && (
        <AssignStaffModal
          key={assignShift.id}
          shift={assignShift}
          onClose={() => {
            setAssignShift(null);
            backToMenu();
          }}
          onDone={() => {
            setAssignShift(null);
            setMenuReturn(null);
            load();
          }}
        />
      )}

      {/* ---------- Edit Job Times & Date modal ---------- */}
      {editShift && (
        <EditShiftModal
          key={editShift.id}
          shift={editShift}
          onClose={() => {
            setEditShift(null);
            backToMenu();
          }}
          onSaved={() => {
            setEditShift(null);
            setMenuReturn(null);
            load();
          }}
        />
      )}

      {/* ---------- Job Detail (info icon) modal ---------- */}
      {infoShift && (
        <JobDetailModal
          key={infoShift.id}
          shift={infoShift}
          allShifts={allShifts}
          onClose={() => {
            setInfoShift(null);
            backToMenu();
          }}
        />
      )}

      {/* ---------- Job Activity modal ---------- */}
      <Modal
        visible={!!activityShift}
        animationType="slide"
        onRequestClose={() => {
          setActivityShift(null);
          backToMenu();
        }}
      >
        <SafeModalView style={styles.safe}>
          <View style={styles.actHeader}>
            <Text style={styles.actTitle}>Job Activity</Text>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => {
                setActivityShift(null);
                backToMenu();
              }}
            >
              <X size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          {activityShift && (
            <View style={styles.actInfo}>
              <Text style={styles.actSite}>{activityShift.siteName}</Text>
              <Text style={styles.actMeta}>{fmtLong(activityShift.date)}</Text>
              <Text style={styles.actTime}>
                {activityShift.start} – {activityShift.end}
              </Text>
              <Text style={styles.actMeta}>{activityShift.displayWho}</Text>
              {!!activityShift.contractorTag &&
                activityShift.who !== "Unassigned" && (
                  <View style={styles.actTagRow}>
                    <HandshakeIcon size={13} color={COLORS.lime} />
                    <Text style={styles.actTag}>
                      {activityShift.contractorTag}
                    </Text>
                  </View>
                )}
            </View>
          )}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ padding: 12, gap: 8 }}
          >
            {TABS.filter(
              (t) => !t.completedOnly || activityShift?.status === "Completed",
            ).map(({ key, label, bg, fg, Icon }) => (
              <TouchableOpacity
                key={key}
                onPress={() => onTabPress(key)}
                style={[
                  styles.tab,
                  { backgroundColor: bg },
                  tab === key && { backgroundColor: fg, borderColor: fg },
                ]}
              >
                <Icon size={15} color={tab === key ? "#050807" : fg} />
                <Text
                  style={[
                    styles.tabText,
                    { color: tab === key ? "#050807" : COLORS.textSecondary },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {activityLoading ||
          ((tab === "break" || tab === "incident" || tab === "foot") &&
            listLoading === tab) ? (
            <View style={styles.center}>
              <ActivityIndicator color={COLORS.lime} />
            </View>
          ) : (
            <ScrollView
              key={tab}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 16, gap: 18, flexGrow: 1 }}
            >
              {/* ─── Sign In / Out Details (side by side) ─── */}
              {tab === "signinout" && (
                <View style={{ padding: 0, gap: 14 }}>
                  {activityLoading ? (
                    <ActivityIndicator
                      color={COLORS.primary}
                      style={{ marginTop: 40 }}
                    />
                  ) : !activity ? (
                    <Text
                      style={{
                        color: COLORS.textMuted,
                        textAlign: "center",
                        marginTop: 10,
                      }}
                    >
                      No sign-in / sign-out records found.
                    </Text>
                  ) : (
                    <>
                      {/* Header */}
                      <Text style={styles.sectionTitle2}>
                        Sign In / Out Details
                      </Text>

                      {/* Side-by-side cards */}
                      <View style={{ flexDirection: "row", gap: 12 }}>
                        {/* ── SIGN IN ── */}
                        <View style={[styles.block, { flex: 1 }]}>
                          <Text
                            style={[styles.blockHead, { color: "#6FD6E6" }]}
                          >
                            SIGN IN
                          </Text>

                          <Text style={styles.label}>Time</Text>
                          <Text style={styles.value}>
                            {activity.signinTime
                              ? fmtDateTime(activity.signinTime)
                              : "N/A"}
                          </Text>

                          <Text style={styles.label}>Notes</Text>
                          <Text style={styles.value}>
                            {activity.signinNotes || "—"}
                          </Text>

                          {activity.signinPic ? (
                            <>
                              <Text style={styles.label}>Selfie</Text>
                              <TouchableOpacity
                                style={styles.picBox}
                                onPress={() => setViewImg(activity.signinPic)}
                                activeOpacity={0.85}
                              >
                                <Image
                                  source={{ uri: activity.signinPic }}
                                  style={{ width: "100%", height: "100%" }}
                                  resizeMode="cover"
                                />
                              </TouchableOpacity>
                            </>
                          ) : null}

                          {(activity.signinLat || activity.signinLng) && (
                            <TouchableOpacity
                              style={styles.mapBtn}
                              onPress={() => {
                                const url = `https://www.google.com/maps?q=${activity.signinLat},${activity.signinLng}`;
                                Linking.openURL(url);
                              }}
                            >
                              <MapPin size={14} color="#fff" />
                              <Text style={styles.mapBtnText}>
                                View Location
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        {/* ── SIGN OUT ── */}
                        <View style={[styles.block, { flex: 1 }]}>
                          <Text
                            style={[styles.blockHead, { color: "#F87171" }]}
                          >
                            SIGN OUT
                          </Text>

                          <Text style={styles.label}>Time</Text>
                          <Text style={styles.value}>
                            {activity.signoutTime
                              ? fmtDateTime(activity.signoutTime)
                              : "N/A"}
                          </Text>

                          <Text style={styles.label}>Notes</Text>
                          <Text style={styles.value}>
                            {activity.signoutNotes || "—"}
                          </Text>

                          {activity.signoutPic ? (
                            <>
                              <Text style={styles.label}>Selfie</Text>
                              <TouchableOpacity
                                style={styles.picBox}
                                onPress={() => setViewImg(activity.signoutPic)}
                                activeOpacity={0.85}
                              >
                                <Image
                                  source={{ uri: activity.signoutPic }}
                                  style={{ width: "100%", height: "100%" }}
                                  resizeMode="cover"
                                />
                              </TouchableOpacity>
                            </>
                          ) : null}

                          {(activity.signoutLat || activity.signoutLng) && (
                            <TouchableOpacity
                              style={[
                                styles.mapBtn,
                                { backgroundColor: "#E05252" },
                              ]}
                              onPress={() => {
                                const url = `https://www.google.com/maps?q=${activity.signoutLat},${activity.signoutLng}`;
                                Linking.openURL(url);
                              }}
                            >
                              <MapPin size={14} color="#fff" />
                              <Text style={styles.mapBtnText}>
                                View Location
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    </>
                  )}
                </View>
              )}
              {tab === "break" && <BreakList items={lists.break?.items} />}
              {tab === "incident" && (
                <ReportList
                  kind="incident"
                  data={lists.incident}
                  generating={generating === "incident"}
                  onDownload={() => downloadReport("incident")}
                  detail={reportDetail}
                  onOpen={setReportDetail}
                  onBack={() => setReportDetail(null)}
                  onImage={setViewImg}
                />
              )}
              {tab === "foot" && (
                <ReportList
                  kind="foot"
                  data={lists.foot}
                  generating={generating === "foot"}
                  onDownload={() => downloadReport("foot")}
                  detail={reportDetail}
                  onOpen={setReportDetail}
                  onBack={() => setReportDetail(null)}
                  onImage={setViewImg}
                />
              )}
              {tab === "opnotes" && <OpNotesTab shift={activityShift} />}
              {tab === "rating" && <RatingTab shift={activityShift} />}
              {tab === "report" && (
                <>
                  <Text style={styles.sectionTitle}>End Job Report</Text>
                  <View style={styles.block}>
                    <Text style={styles.value}>
                      Generate the master report for this completed shift (sign
                      in/out, breaks, incident and foot patrol reports, notes
                      and rating). It opens in your browser.
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[
                      rs.pdfBtn,
                      generating === "shift" && { opacity: 0.6 },
                    ]}
                    disabled={generating === "shift"}
                    onPress={() => downloadReport("shift")}
                  >
                    {generating === "shift" ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Download size={14} color="#fff" />
                    )}
                    <Text style={rs.pdfText}>
                      {generating === "shift"
                        ? "Generating..."
                        : "Download End Job Report PDF"}
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          )}

          <Modal
            visible={!!viewImg}
            transparent
            animationType="fade"
            onRequestClose={() => setViewImg(null)}
          >
            <Pressable style={rs.viewer} onPress={() => setViewImg(null)}>
              {!!viewImg && (
                <Image
                  source={{ uri: viewImg }}
                  style={{ width: "100%", height: "80%" }}
                  resizeMode="contain"
                />
              )}
              <View style={rs.viewerClose}>
                <X size={20} color="#fff" />
              </View>
            </Pressable>
          </Modal>
        </SafeModalView>
      </Modal>
    </SafeAreaView>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, warn && { color: "#FDE68A" }]}>
        {value}
      </Text>
    </View>
  );
}

function MenuRow({
  Icon,
  label,
  color,
  onPress,
  last,
}: {
  Icon: any;
  label: string;
  color: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[rs.menuRow, !last && rs.menuRowBorder]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[rs.menuIcon, { backgroundColor: color + "26" }]}>
        <Icon size={18} color={color} />
      </View>
      <Text
        style={[rs.menuLabel, label === "Delete Job" && { color: "#F87171" }]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function PopBtn({
  children,
  onPress,
}: {
  children: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.popBtn}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {children}
    </TouchableOpacity>
  );
}

function ActivityBlock({ title, time, notes, pic, lat, lng }: any) {
  const hasMap = lat && lng;
  const picOk = typeof pic === "string" && !!pic;
  return (
    <View style={styles.block}>
      <Text style={styles.blockHead}>{title}</Text>
      <Text style={styles.label}>{title} Date & Time</Text>
      <Text style={styles.value}>{fmtDateTime(time)}</Text>
      <Text style={styles.label}>{title} Notes</Text>
      <Text style={styles.value}>{notes || "N/A"}</Text>
      <Text style={styles.label}>{title} Picture</Text>
      <View style={styles.picBox}>
        {picOk ? (
          <SmartImage
            key={pic}
            cands={imageCandidates(pic)}
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ImageIcon size={16} color={COLORS.textMuted} />
            <Text style={{ color: COLORS.textMuted }}>No Image Available</Text>
          </View>
        )}
      </View>
      <Text style={styles.label}>{title} Location</Text>
      <TouchableOpacity
        disabled={!hasMap}
        style={[styles.mapBtn, !hasMap && { opacity: 0.4 }]}
        onPress={() =>
          Linking.openURL(
            `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
          )
        }
      >
        <MapPin size={14} color="#fff" />
        <Text style={styles.mapBtnText}>Show Map</Text>
      </TouchableOpacity>
    </View>
  );
}

function ListTab({ title, items }: { title: string; items?: any }) {
  const list = Array.isArray(items)
    ? items
    : items && typeof items === "object"
    ? [items]
    : [];
  return (
    <>
      <Text style={styles.sectionTitle}>{title}</Text>
      {list.length === 0 ? (
        <Text style={styles.value}>No records available.</Text>
      ) : (
        list.map((it: any, i: number) => (
          <View key={i} style={styles.block}>
            {Object.entries(it)
              .filter(
                ([k, v]) =>
                  v !== null &&
                  v !== "" &&
                  typeof v !== "object" &&
                  !/^(id|guard_id|job_roster_id|roster_id|created_at|updated_at)$/.test(
                    k,
                  ),
              )
              .slice(0, 12)
              .map(([k, v]) => (
                <View key={k} style={{ marginBottom: 6 }}>
                  <Text style={styles.label}>{k.replace(/_/g, " ")}</Text>
                  <Text style={styles.value}>{String(v)}</Text>
                </View>
              ))}
          </View>
        ))
      )}
    </>
  );
}

// ---------- Incident / Foot Patrol report cards + details ----------
const prettyKey = (k: string) =>
  k
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const parsePhotos = (
  v: any,
  folder?: "incident" | "footpatrol",
): { uri: string; cands: string[]; ts: string }[] => {
  let arr: any = v;
  if (typeof v === "string") {
    try {
      arr = JSON.parse(v);
    } catch {
      arr = [];
    }
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .map((p: any) => {
      const cands = imageCandidates(
        typeof p === "string" ? p : p?.imgPath,
        folder,
      );
      return {
        uri: cands[0] || "",
        cands,
        ts: (typeof p === "object" && p?.timestamp) || "",
      };
    })
    .filter((p) => !!p.uri);
};

const KIND_STYLE = {
  incident: {
    title: "Incident Report",
    color: "#C0414B",
    fg: "#fff",
    chipBg: "rgba(248,113,113,0.15)",
    chipFg: "#F87171",
  },
  foot: {
    title: "Foot Patrol Report",
    color: "#F5C842",
    fg: "#1F1A05",
    chipBg: "rgba(245,200,66,0.15)",
    chipFg: "#F5C842",
  },
} as const;

function Field({ label, value }: { label: string; value: any }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.sectionTitle2}>{label}</Text>
      <Text style={styles.value}>
        {value === null || value === undefined || value === ""
          ? "N/A"
          : String(value)}
      </Text>
    </View>
  );
}

function PhotoRow({
  title,
  photos,
  onImage,
}: {
  title: string;
  photos: { uri: string; cands: string[]; ts: string }[];
  onImage: (u: string) => void;
}) {
  if (!photos.length) return null;
  return (
    <View style={{ marginTop: 6 }}>
      <Text style={styles.sectionTitle2}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {photos.map((ph, i) => (
          <View key={i} style={rs.photoWrap}>
            <SmartImage
              key={ph.uri}
              cands={ph.cands}
              style={rs.photo}
              onPress={onImage}
            />
            {!!ph.ts && <Text style={rs.photoTs}>{ph.ts}</Text>}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function GenericCards({ title, list }: { title: string; list: any }) {
  const arr = Array.isArray(list)
    ? list
    : list && typeof list === "object"
    ? [list]
    : [];
  const cards = arr
    .map((o: any) =>
      Object.entries(o || {}).filter(
        ([, v]) => v !== null && v !== "" && typeof v !== "object",
      ),
    )
    .filter((e: any[]) => e.length > 0);
  if (!cards.length) return null;
  return (
    <View style={{ marginTop: 6 }}>
      <Text style={styles.sectionTitle2}>{title}</Text>
      {cards.map((entries: any[], i: number) => (
        <View key={i} style={[styles.block, { marginBottom: 8 }]}>
          {entries.map(([k, v]) => (
            <View key={k} style={rs.kvRow}>
              <Text style={rs.kvKey}>{prettyKey(k)}</Text>
              <Text style={rs.kvVal}>{String(v)}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

function ReportDetail({ kind, item, meta, onBack, onImage }: any) {
  const ks = KIND_STYLE[kind as "incident" | "foot"];
  const folder = kind === "incident" ? "incident" : "footpatrol";
  const photos = parsePhotos(item.photo, folder);
  const sigC = imageCandidates(item.signature, folder);
  const job =
    meta?.shift_start || meta?.shift_end
      ? `${meta?.shift_start || "N/A"} – ${meta?.shift_end || "N/A"}`
      : "N/A";
  return (
    <>
      <View style={rs.detailHead}>
        <TouchableOpacity style={rs.backBtn} onPress={onBack}>
          <ChevronLeft size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.sectionTitle}>{ks.title} Details</Text>
      </View>
      <View style={[rs.banner, { backgroundColor: ks.color }]}>
        <Text style={[rs.bannerText, { color: ks.fg }]}>{ks.title}</Text>
      </View>
      <View style={{ gap: 4 }}>
        <Text style={styles.value}>Client: {meta?.customer || "N/A"}</Text>
        <Text style={styles.value}>
          Location: {meta?.loaction || item.site_name || "N/A"}
        </Text>
        <Text style={styles.value}>Staff: {meta?.staff || "N/A"}</Text>
        <Text style={styles.value}>Job: {job}</Text>
      </View>
      <View style={rs.divider} />

      {kind === "incident" ? (
        <>
          <Field label="Incident Date" value={item.incident_date} />
          <Field label="Incident Time" value={item.incident_time} />
          <View style={{ marginBottom: 12 }}>
            <Text style={styles.sectionTitle2}>Injury Type</Text>
            {item.injury_type ? (
              <View
                style={[
                  rs.chip,
                  { backgroundColor: ks.chipBg, borderColor: ks.chipFg },
                ]}
              >
                <Text style={[rs.chipText, { color: ks.chipFg }]}>
                  {item.injury_type}
                </Text>
              </View>
            ) : (
              <Text style={styles.value}>N/A</Text>
            )}
          </View>
          <Field label="Injury Detail" value={item.injury_detail} />
          <GenericCards title="People Involved" list={item.people_involved} />
          <GenericCards title="Witnesses" list={item.wittness} />
          <GenericCards title="Vehicles" list={item.vehicle} />
          <GenericCards
            title="Emergency Services"
            list={item.emergency_services}
          />
        </>
      ) : (
        <>
          <Field label="Patrol Date" value={item.date} />
          <Field label="Patrol Time" value={item.time} />
          <Field label="Patrol Detail" value={item.patrolling_detail} />
        </>
      )}

      <PhotoRow title="Photos" photos={photos} onImage={onImage} />
      {sigC.length > 0 && (
        <View style={{ marginTop: 10 }}>
          <Text style={styles.sectionTitle2}>Signature</Text>
          <SmartImage
            key={sigC[0]}
            cands={sigC}
            style={rs.sig}
            resizeMode="contain"
            onPress={onImage}
          />
        </View>
      )}
    </>
  );
}

function ReportList({
  kind,
  data,
  detail,
  onOpen,
  onBack,
  onImage,
  onDownload,
  generating,
}: any) {
  const ks = KIND_STYLE[kind as "incident" | "foot"];
  if (detail && detail.kind === kind) {
    return (
      <ReportDetail
        kind={kind}
        item={detail.item}
        meta={detail.meta}
        onBack={onBack}
        onImage={onImage}
      />
    );
  }
  const items: any[] = data?.items || [];
  return (
    <>
      <Text style={styles.sectionTitle}>{ks.title}</Text>
      {items.length > 0 && (
        <TouchableOpacity
          style={[rs.pdfBtn, generating && { opacity: 0.6 }]}
          disabled={generating}
          onPress={onDownload}
        >
          {generating ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Download size={14} color="#fff" />
          )}
          <Text style={rs.pdfText}>
            {generating ? "Generating..." : `Download ${ks.title} PDF`}
          </Text>
        </TouchableOpacity>
      )}
      {items.length === 0 ? (
        <Text style={styles.value}>No records available.</Text>
      ) : (
        items.map((it, i) => {
          const date = kind === "incident" ? it.incident_date : it.date;
          const time = kind === "incident" ? it.incident_time : it.time;
          return (
            <View key={it.id ?? i} style={rs.card}>
              <View style={rs.cardTop}>
                <View style={[rs.num, { backgroundColor: ks.color }]}>
                  <Text style={[rs.numText, { color: ks.fg }]}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={rs.metaRow}>
                    <Calendar size={13} color={COLORS.textSecondary} />
                    <Text style={rs.metaText}>{date || "N/A"}</Text>
                    <Clock size={13} color={COLORS.textSecondary} />
                    <Text style={rs.metaText}>{time || "N/A"}</Text>
                  </View>
                  {kind === "incident" && !!it.injury_type && (
                    <View
                      style={[
                        rs.chip,
                        { backgroundColor: ks.chipBg, borderColor: ks.chipFg },
                      ]}
                    >
                      <Text style={[rs.chipText, { color: ks.chipFg }]}>
                        {it.injury_type}
                      </Text>
                    </View>
                  )}
                  {kind === "foot" && !!it.patrolling_detail && (
                    <Text style={rs.snippet} numberOfLines={2}>
                      {it.patrolling_detail}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={[rs.detailsBtn, { backgroundColor: ks.color }]}
                  onPress={() => onOpen({ kind, item: it, meta: data?.meta })}
                >
                  <Text style={[rs.detailsText, { color: ks.fg }]}>
                    Details
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}
    </>
  );
}

function SmartImage({
  cands,
  style,
  resizeMode = "cover",
  onPress,
}: {
  cands: string[];
  style: any;
  resizeMode?: "cover" | "contain";
  onPress?: (uri: string) => void;
}) {
  const [i, setI] = useState(0);
  const uri = cands[i];
  if (!uri) {
    return (
      <View style={[style, { alignItems: "center", justifyContent: "center" }]}>
        <ImageIcon size={16} color={COLORS.textMuted} />
        <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 4 }}>
          Image unavailable
        </Text>
      </View>
    );
  }
  const img = (
    <Image
      source={{ uri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setI((n) => n + 1)}
    />
  );
  return onPress ? (
    <TouchableOpacity activeOpacity={0.85} onPress={() => onPress(uri)}>
      {img}
    </TouchableOpacity>
  ) : (
    img
  );
}

const apiErr = (e: any, fallback: string) =>
  e?.response?.data?.message || fallback;

function OpNotesTab({ shift }: { shift: Shift | null }) {
  const [notes, setNotes] = useState<string | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!shift) return;
    try {
      const r = await apiPost(
        "get-operation-notes",
        buildActivityPayload(shift),
      );
      const n = r?.data?.operation_notes;
      setNotes(typeof n === "string" && n.trim() ? n : null);
    } catch {
      setNotes(null);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const add = async () => {
    const t = text.trim();
    if (!t || !shift || saving) return;
    setSaving(true);
    setError(null);
    try {
      const r = await apiPost("store-operation-notes", {
        ...buildActivityPayload(shift),
        operation_notes: t,
      });
      if (r?.success) {
        Toast.show({
          type: "success",
          text1: r.message || "Operation Notes Added Successfully!",
        });
        setText("");
        await load();
      } else {
        setError(r?.message || "Failed to add note. Please try again.");
      }
    } catch (e: any) {
      setError(apiErr(e, "Failed to add note. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Text style={styles.sectionTitle}>Operation Notes</Text>
      {!!error && (
        <View style={rs.errBox}>
          <AlertTriangle size={16} color="#F87171" />
          <Text style={rs.errText}>{error}</Text>
        </View>
      )}
      {notes === undefined ? (
        <ActivityIndicator color={COLORS.lime} />
      ) : notes ? (
        <View style={rs.noteCard}>
          <Text style={rs.noteText}>{notes}</Text>
        </View>
      ) : (
        <View style={rs.noteEmpty}>
          <Text style={{ color: COLORS.textMuted }}>
            No operation notes yet.
          </Text>
        </View>
      )}
      <View style={rs.divider} />
      <Text style={styles.sectionTitle2}>Add Operation Note</Text>
      <TextInput
        style={rs.input}
        value={text}
        onChangeText={setText}
        placeholder="Write a note..."
        placeholderTextColor={COLORS.textMuted}
        multiline
        textAlignVertical="top"
      />
      <TouchableOpacity
        style={[rs.greenBtn, (!text.trim() || saving) && { opacity: 0.5 }]}
        disabled={!text.trim() || saving}
        onPress={add}
      >
        {saving ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={rs.greenBtnText}>Add Note</Text>
        )}
      </TouchableOpacity>
    </>
  );
}

const RATING_LABELS = ["Poor", "Fair", "Good", "Very Good", "Excellent"];
const STAR_ON = "#E8A33D";
const STAR_OFF = "#D1D5DB";

function Stars({ value, size = 34, onChange }: any) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= value;
        const star = (
          <Star
            size={size}
            color={on ? STAR_ON : STAR_OFF}
            fill={on ? STAR_ON : STAR_OFF}
          />
        );
        return onChange ? (
          <TouchableOpacity
            key={n}
            onPress={() => onChange(n)}
            activeOpacity={0.7}
          >
            {star}
          </TouchableOpacity>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

function RatingTab({ shift }: { shift: Shift | null }) {
  const [prev, setPrev] = useState<
    { rating: number; desc: string } | null | undefined
  >(undefined);
  const [stars, setStars] = useState(0);
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!shift) return;
    try {
      const r = await apiPost(
        "get-jobroster-rating",
        buildActivityPayload(shift),
      );
      const d = r?.data;
      const n = Number(d?.rating);
      setPrev(n > 0 ? { rating: n, desc: d?.rating_desc || "" } : null);
    } catch {
      setPrev(null);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    if (!shift || saving) return;
    if (stars < 1) {
      setError("Please select a rating.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const r = await apiPost("jobroster-give-rating", {
        ...buildActivityPayload(shift),
        rating: stars,
        rating_desc: desc.trim(),
      });
      if (r?.success) {
        Toast.show({
          type: "success",
          text1: r.message || "Rating Added Successfully!",
        });
        await load();
      } else {
        setError(r?.message || "Failed to submit rating. Please try again.");
      }
    } catch (e: any) {
      setError(apiErr(e, "Failed to submit rating. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Text style={styles.sectionTitle}>Rating</Text>
      {!!error && (
        <View style={rs.errBox}>
          <AlertTriangle size={16} color="#F87171" />
          <Text style={rs.errText}>{error}</Text>
        </View>
      )}
      <Text style={styles.sectionTitle2}>Rate this job</Text>
      <Stars value={stars} onChange={setStars} />
      {stars > 0 && (
        <Text style={{ color: COLORS.textMuted }}>
          {RATING_LABELS[stars - 1]}
        </Text>
      )}
      <Text style={styles.sectionTitle2}>Description</Text>
      <TextInput
        style={[rs.input, { minHeight: 110 }]}
        value={desc}
        onChangeText={setDesc}
        placeholder="Write your feedback here..."
        placeholderTextColor={COLORS.textMuted}
        multiline
        textAlignVertical="top"
      />
      <TouchableOpacity
        style={[rs.greenBtn, saving && { opacity: 0.5 }]}
        disabled={saving}
        onPress={submit}
      >
        {saving ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={rs.greenBtnText}>Update Rating</Text>
        )}
      </TouchableOpacity>
      {prev === undefined ? (
        <ActivityIndicator color={COLORS.lime} />
      ) : prev ? (
        <View style={rs.prevCard}>
          <Text style={styles.sectionTitle2}>Previous Rating</Text>
          <View style={{ marginVertical: 6 }}>
            <Stars value={prev.rating} size={22} />
          </View>
          {!!prev.desc && <Text style={styles.value}>{prev.desc}</Text>}
        </View>
      ) : null}
    </>
  );
}

const pickFirst = (o: any, keys: string[]) => {
  for (const k of keys) {
    const v = o?.[k];
    if (v !== null && v !== undefined && String(v).trim() !== "") return v;
  }
  return null;
};
const fmtHrs = (h: number) => `${+Number(h || 0).toFixed(2)} hrs`;

function JobDetailModal({
  shift,
  allShifts,
  onClose,
}: {
  shift: Shift;
  allShifts: Shift[];
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"staff" | "job" | "all">("staff");
  const raw = shift.raw || {};
  const g = raw.guards || raw.guard || {};
  const hasGuard = shift.who !== "Unassigned";
  const name = hasGuard ? shift.who : "Unassigned";
  const email = pickFirst(g, ["email", "email_address"]);
  const address = pickFirst(g, ["address", "street_address", "full_address"]);
  const location =
    pickFirst(g, ["location"]) ||
    [pickFirst(g, ["city", "suburb"]), pickFirst(g, ["state"])]
      .filter(Boolean)
      .join(", ") ||
    null;
  const st = pickFirst(g, ["status", "account_status", "is_active"]);
  const active =
    st === null
      ? null
      : ["1", "active", "true"].includes(String(st).toLowerCase());

  const guardId = raw.assigned_to;
  const jobs = hasGuard
    ? allShifts
        .filter((x) => String(x.raw?.assigned_to) === String(guardId))
        .sort((a, b) => a.date.getTime() - b.date.getTime())
    : [];
  const total = jobs.reduce((n, x) => n + (x.hours || 0), 0);

  const TABS_ = [
    {
      key: "staff",
      label: "Staff Information",
      bg: "rgba(34,181,201,0.22)",
      fg: "#6FD6E6",
    },
    {
      key: "job",
      label: "Job Information",
      bg: "rgba(52,200,138,0.16)",
      fg: "#34C88A",
    },
    {
      key: "all",
      label: "All Jobs",
      bg: "rgba(245,200,66,0.18)",
      fg: "#F5C842",
    },
  ] as const;

  const Row = ({ label, children }: { label: string; children: any }) => (
    <View style={rs.infoRow}>
      <Text style={rs.infoLabel}>{label}</Text>
      <View style={{ flex: 1, alignItems: "flex-end" }}>{children}</View>
    </View>
  );
  const Val = ({ v }: { v: any }) => (
    <Text style={rs.infoVal}>{v === null || v === "" ? "N/A" : String(v)}</Text>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeModalView style={styles.safe}>
        <View style={styles.actHeader}>
          <Text style={styles.actTitle}>Job Detail</Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={rs.profile}>
          <View style={rs.avatar}>
            <Text style={rs.avatarText}>{(name[0] || "?").toUpperCase()}</Text>
          </View>
          <Text style={rs.profName}>{name}</Text>
          <Text style={rs.profSite}>{shift.siteName}</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ padding: 12, gap: 8 }}
        >
          {TABS_.map((t) => (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                rs.infoTab,
                { backgroundColor: t.bg },
                tab === t.key && { backgroundColor: t.fg, borderColor: t.fg },
              ]}
            >
              <Text
                style={{
                  fontWeight: "800",
                  fontSize: 13,
                  color: tab === t.key ? "#050807" : t.fg,
                }}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {tab === "staff" && (
            <>
              <Text style={styles.sectionTitle}>Staff Information</Text>
              <View style={styles.block}>
                <Text style={rs.cardName}>{name}</Text>
                {!!email && <Text style={rs.cardEmail}>{String(email)}</Text>}
              </View>
              <View style={styles.block}>
                <Row label="Address">
                  <Val v={address} />
                </Row>
                <Row label="Location">
                  <Val v={location} />
                </Row>
                <Row label="Account Status">
                  {active === null ? (
                    <Val v={null} />
                  ) : (
                    <View
                      style={[
                        rs.pill,
                        {
                          backgroundColor: active
                            ? "rgba(52,200,138,0.18)"
                            : "rgba(248,113,113,0.18)",
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontWeight: "800",
                          fontSize: 12,
                          color: active ? "#34C88A" : "#F87171",
                        }}
                      >
                        {active ? "Active" : "Inactive"}
                      </Text>
                    </View>
                  )}
                </Row>
              </View>
            </>
          )}

          {tab === "job" && (
            <>
              <Text style={styles.sectionTitle}>Job Information</Text>
              <View style={styles.block}>
                <Row label="Job Location">
                  <Val v={shift.siteName} />
                </Row>
                <Row label="Date">
                  <Val v={fmtLong(shift.date)} />
                </Row>
                <Row label="Scheduled Time">
                  <Val v={`${shift.start} - ${shift.end}`} />
                </Row>
                <Row label="Job Status">
                  <View
                    style={[
                      rs.pill,
                      { backgroundColor: shift.colors[0] + "33" },
                    ]}
                  >
                    <Text
                      style={{
                        fontWeight: "800",
                        fontSize: 12,
                        color: shift.colors[0],
                      }}
                    >
                      {shift.status}
                    </Text>
                  </View>
                </Row>
                <Row label="Hours">
                  <Val v={fmtHrs(shift.hours)} />
                </Row>
              </View>
            </>
          )}

          {tab === "all" && (
            <>
              <View style={rs.allHead}>
                <Text style={[styles.sectionTitle2, { flex: 1 }]}>
                  Staff Job Schedule
                </Text>
                <Text style={rs.totalText}>Total: {total.toFixed(2)} hrs</Text>
              </View>
              {jobs.length === 0 ? (
                <Text style={styles.value}>
                  {hasGuard
                    ? "No jobs found."
                    : "No guard assigned to this shift."}
                </Text>
              ) : (
                jobs.map((j) => (
                  <View
                    key={j.id}
                    style={[
                      rs.jobCard,
                      {
                        backgroundColor: j.colors[0] + "26",
                        borderColor: j.colors[0] + "66",
                      },
                    ]}
                  >
                    <Text style={rs.jobDate}>
                      {fmtLong(j.date)} {j.date.getFullYear()}
                    </Text>
                    <Text style={rs.jobTime}>
                      {j.start} – {j.end}
                    </Text>
                    <Text style={rs.jobSite}>{j.siteName}</Text>
                    <View
                      style={[
                        rs.pill,
                        {
                          alignSelf: "flex-start",
                          backgroundColor: j.colors[0] + "33",
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontWeight: "700",
                          fontSize: 12,
                          color: j.colors[0],
                        }}
                      >
                        {j.status}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      </SafeModalView>
    </Modal>
  );
}

const getAdminId = async (): Promise<number | null> => {
  try {
    const uid = Number(await AsyncStorage.getItem("@user_id"));
    if (uid) return uid;
  } catch {}
  for (const key of ["user", "userData", "authUser"]) {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) continue;
      const u = JSON.parse(raw);
      const id = Number(u?.id ?? u?.user?.id);
      if (id) return id;
    } catch {}
  }
  return null;
};
const TimeBox = ({ v, set }: { v: string; set: (x: string) => void }) => (
  <TextInput
    style={rs.timeBox}
    value={v}
    onChangeText={(t) => set(t.replace(/\D/g, "").slice(0, 2))}
    keyboardType="number-pad"
    maxLength={2}
    selectTextOnFocus
  />
);

function EditShiftModal({
  shift,
  onClose,
  onSaved,
}: {
  shift: Shift;
  onClose: () => void;
  onSaved: () => void;
}) {
  const split = (hhmm: string) => {
    const [h = "", m = ""] = (hhmm || "").split(":");
    return [h, m];
  };
  const [sh0, sm0] = split(shift.start);
  const [eh0, em0] = split(shift.end);
  const [date, setDate] = useState(
    `${p2(shift.date.getDate())}/${p2(
      shift.date.getMonth() + 1,
    )}/${shift.date.getFullYear()}`,
  );
  const [sh, setSh] = useState(sh0);
  const [sm, setSm] = useState(sm0);
  const [eh, setEh] = useState(eh0);
  const [em, setEm] = useState(em0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const num = (v: string) => (/^\d{1,2}$/.test(v.trim()) ? Number(v) : NaN);

  const save = async () => {
    if (saving) return;
    setError(null);
    const m = date.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const H1 = num(sh),
      M1 = num(sm),
      H2 = num(eh),
      M2 = num(em);
    if (!m) return setError("Enter the shift date as DD/MM/YYYY.");
    if (!(H1 >= 0 && H1 <= 23 && H2 >= 0 && H2 <= 23))
      return setError("Hours must be between 00 and 23.");
    if (!(M1 >= 0 && M1 <= 59 && M2 >= 0 && M2 <= 59))
      return setError("Minutes must be between 00 and 59.");
    const day = new Date(+m[3], +m[2] - 1, +m[1]);
    if (day.getDate() !== +m[1] || day.getMonth() !== +m[2] - 1)
      return setError("That date is not valid.");

    const start = new Date(+m[3], +m[2] - 1, +m[1], H1, M1);
    let end = new Date(+m[3], +m[2] - 1, +m[1], H2, M2);
    if (end.getTime() <= start.getTime())
      end = new Date(end.getTime() + 86400000); // overnight
    const fmt = (d: Date) =>
      `${p2(d.getMonth() + 1)}-${p2(d.getDate())}-${d.getFullYear()} ${p2(
        d.getHours(),
      )}:${p2(d.getMinutes())}`;

    setSaving(true);
    try {
      const adminId = await getAdminId();
      const r = await apiPost("update-roster-time", {
        id: shift.id,
        start: fmt(start),
        end: fmt(end),
        admin_id: adminId,
      });
      if (r?.success) {
        Toast.show({
          type: "success",
          text1: r.pending_staff_response ? "Request sent" : "Shift updated",
          text2: r.message,
          visibilityTime: 6000,
        });
        onSaved();
      } else {
        setError(r?.message || "Failed to update shift time.");
      }
    } catch (e: any) {
      setError(apiErr(e, "Failed to update shift time. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeModalView style={styles.safe}>
        <View style={[styles.actHeader, { alignItems: "flex-start" }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.actTitle, { fontSize: 20 }]}>
              Edit Job Times & Date
            </Text>
            <Text
              style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 4 }}
            >
              Update the date and times for this roster entry. Site and staff
              assignment stay unchanged.
            </Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{ padding: 16, gap: 14 }}
        >
          {!!error && (
            <View style={rs.errBox}>
              <AlertTriangle size={16} color="#F87171" />
              <Text style={rs.errText}>{error}</Text>
            </View>
          )}

          <View style={styles.block}>
            <Text
              style={[
                styles.label,
                { fontSize: 12.5, color: COLORS.textMuted },
              ]}
            >
              Site
            </Text>
            <Text style={[styles.value, { fontWeight: "500", color: "#fff" }]}>
              {shift.siteName}
            </Text>
            <Text
              style={[
                styles.label,
                { marginTop: 10, fontSize: 12.5, color: COLORS.textMuted },
              ]}
            >
              Current schedule
            </Text>
            <Text style={[styles.value, { fontWeight: "500", color: "#fff" }]}>
              {fmtLong(shift.date)}
            </Text>
            <Text
              style={{ color: COLORS.lime, fontWeight: "800", fontSize: 16 }}
            >
              {shift.start} – {shift.end}
            </Text>
          </View>

          <View style={styles.block}>
            <Text style={styles.sectionTitle2}>Edit schedule</Text>

            <View style={rs.fieldHead}>
              <Calendar size={14} color={COLORS.lime} />
              <Text style={rs.fieldLabel}>Shift Date</Text>
            </View>
            <TextInput
              style={[rs.input, { minHeight: 0, width: 170 }]}
              value={date}
              onChangeText={setDate}
              placeholder="DD/MM/YYYY"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />

            <View style={rs.fieldHead}>
              <Clock size={14} color={COLORS.lime} />
              <Text style={rs.fieldLabel}>Start time (24-Hour Format)</Text>
            </View>
            <View style={rs.timeRow}>
              <TimeBox v={sh} set={setSh} />
              <Text style={rs.colon}>:</Text>
              <TimeBox v={sm} set={setSm} />
            </View>

            <View style={rs.fieldHead}>
              <Clock size={14} color={COLORS.lime} />
              <Text style={rs.fieldLabel}>End time (24-Hour Format)</Text>
            </View>
            <View style={rs.timeRow}>
              <TimeBox v={eh} set={setEh} />
              <Text style={rs.colon}>:</Text>
              <TimeBox v={em} set={setEm} />
            </View>
            <Text
              style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 8 }}
            >
              If the end time is earlier than the start time, the shift ends the
              next day.
            </Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              gap: 10,
              justifyContent: "flex-end",
            }}
          >
            <TouchableOpacity
              style={rs.cancelBtn}
              onPress={onClose}
              disabled={saving}
            >
              <Text style={{ color: "#fff", fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                rs.greenBtn,
                { alignSelf: "auto" },
                saving && { opacity: 0.6 },
              ]}
              onPress={save}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={rs.greenBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeModalView>
    </Modal>
  );
}

function ShiftSummaryCard({
  shift,
  withStatus,
}: {
  shift: Shift;
  withStatus?: boolean;
}) {
  const Line = ({ k, v }: { k: string; v: string }) => (
    <Text style={rs.sumLine}>
      <Text style={rs.sumKey}>{k}: </Text>
      {v}
    </Text>
  );
  return (
    <View style={rs.sumCard}>
      <Line k="Site" v={shift.siteName} />
      <Line k="Date" v={fmtLong(shift.date)} />
      <Line k="Job" v={`${shift.start} - ${shift.end}`} />
      {withStatus && <Line k="Status" v={shift.status.toLowerCase()} />}
    </View>
  );
}

function DeleteShiftModal({
  shift,
  onClose,
  onDone,
}: {
  shift: Shift;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const adminId = await getAdminId();
      const r = await apiPost("payment/cancel", {
        job_id: shift.id,
        user_id: adminId,
      });
      if (r?.success) {
        Toast.show({ type: "success", text1: r.message || "Job deleted." });
        onDone();
      } else {
        setError(r?.message || "Failed to delete job.");
      }
    } catch (e: any) {
      setError(apiErr(e, "Failed to delete job. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeModalView style={styles.safe}>
        <View style={[rs.dlgHead, { backgroundColor: "#4A1618" }]}>
          <AlertTriangle size={20} color="#F5A3A3" />
          <Text style={rs.dlgTitle}>Delete / Cancel Job</Text>
          <TouchableOpacity style={rs.dlgClose} onPress={onClose}>
            <X size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1, padding: 16, gap: 14 }}>
          {!!error && (
            <View style={rs.errBox}>
              <AlertTriangle size={16} color="#F87171" />
              <Text style={rs.errText}>{error}</Text>
            </View>
          )}
          <View style={rs.errBox}>
            <AlertCircle size={16} color="#F87171" />
            <Text style={rs.errText}>
              Are you sure you want to delete this job? This will cancel the
              associated payment hold and remove the shift.
            </Text>
          </View>
          <ShiftSummaryCard shift={shift} withStatus />
        </View>
        <View style={rs.dlgFoot}>
          <TouchableOpacity
            style={rs.cancelBtn}
            onPress={onClose}
            disabled={busy}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[rs.dangerBtn, busy && { opacity: 0.6 }]}
            onPress={confirm}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={rs.greenBtnText}>Yes, Delete Job</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeModalView>
    </Modal>
  );
}

function AssignStaffModal({
  shift,
  onClose,
  onDone,
}: {
  shift: Shift;
  onClose: () => void;
  onDone: () => void;
}) {
  const [guards, setGuards] = useState<any[] | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await apiGet("get-contractor-active-staff/1");
        setGuards(Array.isArray(r?.guards) ? r.guards : []);
      } catch (e: any) {
        setGuards([]);
        setError(apiErr(e, "Could not load staff list."));
      }
    })();
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = (guards || []).filter(
    (g) =>
      !q ||
      String(g.name || "")
        .toLowerCase()
        .includes(q),
  );

  const confirm = async () => {
    if (!picked) {
      setError("Please select a staff member.");
      return;
    }
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const adminId = await getAdminId();
      const r = await apiPost(`asap-jobs/accept/${picked.id}`, {
        roster_id: shift.id,
        admin_id: adminId,
      });
      if (r?.success) {
        Toast.show({ type: "success", text1: r.message || "Job assigned." });
        onDone();
      } else {
        setError(r?.message || "Failed to assign staff.");
      }
    } catch (e: any) {
      setError(apiErr(e, "Failed to assign staff. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeModalView style={styles.safe}>
        <View style={[rs.dlgHead, { backgroundColor: COLORS.background }]}>
          <Text style={rs.dlgTitle}>Assign Staff</Text>
          <TouchableOpacity style={rs.dlgClose} onPress={onClose}>
            <X size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {!!error && (
            <View style={rs.errBox}>
              <AlertTriangle size={16} color="#F87171" />
              <Text style={rs.errText}>{error}</Text>
            </View>
          )}
          <ShiftSummaryCard shift={shift} />
          <Text style={rs.selLabel}>SELECT STAFF MEMBER</Text>
          <TextInput
            style={[
              rs.input,
              { minHeight: 0 },
              open && { borderColor: COLORS.lime },
            ]}
            value={picked && !open ? picked.name : query}
            onFocus={() => {
              setOpen(true);
              setQuery("");
            }}
            onChangeText={(t) => {
              setQuery(t);
              setPicked(null);
              setOpen(true);
            }}
            placeholder="Search or select a staff..."
            placeholderTextColor={COLORS.textMuted}
          />
          {open && (
            <View style={rs.dropdown}>
              {guards === null ? (
                <ActivityIndicator color={COLORS.lime} style={{ margin: 16 }} />
              ) : filtered.length === 0 ? (
                <Text style={{ color: COLORS.textMuted, padding: 14 }}>
                  No staff found.
                </Text>
              ) : (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                  style={{ maxHeight: 280 }}
                >
                  {filtered.map((g) => (
                    <TouchableOpacity
                      key={g.id}
                      style={[
                        rs.opt,
                        picked?.id === g.id && {
                          backgroundColor: "rgba(166,190,78,0.15)",
                        },
                      ]}
                      onPress={() => {
                        setPicked(g);
                        setQuery(g.name);
                        setOpen(false);
                        setError(null);
                      }}
                    >
                      <Text style={rs.optText}>{g.name}</Text>
                      <Text style={rs.optId}>#{g.id}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          )}
        </ScrollView>

        <View style={[rs.dlgFoot, { backgroundColor: COLORS.background }]}>
          <TouchableOpacity
            style={rs.cancelBtn}
            onPress={onClose}
            disabled={busy}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              rs.greenBtn,
              { alignSelf: "auto" },
              (busy || !picked) && { opacity: 0.6 },
            ]}
            onPress={confirm}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={rs.greenBtnText}>Confirm</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeModalView>
    </Modal>
  );
}

// unix seconds (or ms) -> "24/11/2026, 04:59 pm"
const fmtUnix = (v: any): string => {
  const n = Number(v);
  if (!n || !isFinite(n)) return "N/A";
  const d = new Date(n < 1e12 ? n * 1000 : n);
  if (isNaN(d.getTime())) return "N/A";
  const h = d.getHours();
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}, ${p2(
    h % 12 === 0 ? 12 : h % 12,
  )}:${p2(d.getMinutes())} ${h >= 12 ? "pm" : "am"}`;
};

const fmtDuration = (a: any, b: any): string | null => {
  const x = Number(a);
  const y = Number(b);
  if (!x || !y || y < x) return null;
  const secs = (y < 1e12 ? y : y / 1000) - (x < 1e12 ? x : x / 1000);
  const m = Math.round(secs / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};

function BreakList({ items }: { items?: any[] }) {
  const list = items || [];
  return (
    <>
      <Text style={styles.sectionTitle}>Break Details</Text>
      {list.length === 0 ? (
        <Text style={styles.value}>No break records available.</Text>
      ) : (
        list.map((b, i) => {
          const dur = fmtDuration(b.start_time, b.end_time);
          const rows: [string, string][] = [
            ["Start Time", fmtUnix(b.start_time)],
            ["End Time", b.end_time ? fmtUnix(b.end_time) : "N/A"],
            ...(dur ? ([["Duration", dur]] as [string, string][]) : []),
            ["Informed To", b.inform_to || "N/A"],
            ["Notes", b.notes || "N/A"],
          ];
          return (
            <View key={b.id ?? i} style={styles.block}>
              <View style={rs.breakHead}>
                <View style={[rs.num, { backgroundColor: "#F5C842" }]}>
                  <Text style={[rs.numText, { color: "#1F1A05" }]}>
                    {i + 1}
                  </Text>
                </View>
                <Text style={styles.sectionTitle2}>Break {i + 1}</Text>
              </View>
              {rows.map(([k, v]) => (
                <View key={k} style={rs.infoRow}>
                  <Text style={[rs.infoLabel, { width: 105 }]}>{k}</Text>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={rs.infoVal}>{v}</Text>
                  </View>
                </View>
              ))}
            </View>
          );
        })
      )}
    </>
  );
}

// ---------- Add Job from the roster (admin create-job flow) ----------
const ADD_CATEGORIES = [
  "Crowd Controller",
  "Static Security Officer",
  "Patrol Staff",
  "Security Officer - Monitoring/Control Room",
  "Control Room Operator",
  "Event/Venue Supervisor",
  "Senior Security Supervisor / Shift Supervisor",
  "others",
];
const ADD_DOCS = [
  { label: "White Card", value: "white_card" },
  { label: "Working With Children Check", value: "working_with_children" },
  { label: "Control Room License", value: "control_room_license" },
  { label: "RSA Certificate", value: "rsa_certificate" },
];

// same mapping as CreateJobScreen.calculateJobLevel
const calcJobLevel = (title: string): number => {
  const t = (title || "").toLowerCase();
  if (!t) return 1;
  if (
    t.includes("operations manager") ||
    t.includes("regional contract") ||
    t.includes("chief security") ||
    t.includes("compliance auditor")
  )
    return 5;
  if (
    t.includes("senior security") ||
    t.includes("shift supervisor") ||
    t.includes("mobile patrol inspector") ||
    t.includes("fleet coordinator") ||
    t.includes("shift manager")
  )
    return 4;
  if (
    t.includes("control room operator") ||
    t.includes("venue supervisor") ||
    t.includes("aviation") ||
    t.includes("maritime")
  )
    return 3;
  if (
    t.includes("monitoring") ||
    t.includes("control room (basic)") ||
    t.includes("dog") ||
    t.includes("armed") ||
    t.includes("cash-in-transit") ||
    t.includes("cash in transit")
  )
    return 2;
  return 1;
};

function AddSection({
  title,
  subtitle,
  open,
  onToggle,
  children,
}: {
  title: string;
  subtitle: string;
  open: boolean;
  onToggle: () => void;
  children: any;
}) {
  return (
    <View style={rs.secWrap}>
      <TouchableOpacity
        style={rs.secHead}
        onPress={onToggle}
        activeOpacity={0.8}
      >
        <View style={{ flex: 1 }}>
          <Text style={rs.secTitle}>{title}</Text>
          <Text style={rs.secSub}>{subtitle}</Text>
        </View>
        {open ? (
          <ChevronUp size={20} color={COLORS.lime} />
        ) : (
          <ChevronDown size={20} color={COLORS.lime} />
        )}
      </TouchableOpacity>
      <View style={[{ padding: 14, gap: 12 }, !open && { display: "none" }]}>
        {children}
      </View>
    </View>
  );
}

const RATE_SLOTS: { label: string; key: string }[] = [
  { label: "Mon–Fri Day", key: "mon_to_fri_day" },
  { label: "Mon–Fri Night", key: "mon_to_fri_night" },
  { label: "Saturday Day", key: "sat_day" },
  { label: "Saturday Night", key: "sat_night" },
  { label: "Sunday Day", key: "sun_day" },
  { label: "Sunday Night", key: "sun_night" },
  { label: "Public Holiday Day", key: "pub_holi_day" },
  { label: "Public Holiday Night", key: "pub_holi_night" },
];
const money = (v: any) => {
  const n = Number(v);
  return v === null || v === undefined || v === "" || isNaN(n)
    ? "-"
    : `$${n.toFixed(2)}`;
};

function AddRosterJobModal({
  site: siteProp,
  date,
  owner: ownerProp,
  onClose,
  onDone,
}: {
  site: any;
  date: Date;
  owner: string;
  onClose: () => void;
  onDone: () => void;
}) {
  // client + site can be changed inside the modal (admin/get-customers and
  // admin/customers-detail/{id}); they start from the roster's site.
  const [site, setSite] = useState<any>(siteProp);
  const [owner, setOwner] = useState<string>(ownerProp);
  const [clientId, setClientId] = useState<number | null>(
    siteProp?.user_id ? Number(siteProp.user_id) : null,
  );
  const [customers, setCustomers] = useState<any[]>([]);
  const [custLoading, setCustLoading] = useState(true);
  const [pickClient, setPickClient] = useState(false);
  const [clientQ, setClientQ] = useState("");
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rates, setRates] = useState<any[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);

  // 1) all clients - called when the modal opens
  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const r = await apiGet("admin/get-customers");
        if (on) setCustomers(Array.isArray(r?.data) ? r.data : []);
      } catch {
      } finally {
        if (on) setCustLoading(false);
      }
    })();
    return () => {
      on = false;
    };
  }, []);

  // 2) charge rates - called when the modal opens
  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const r = await apiGet("get-chargerates");
        const list = Array.isArray(r?.data) ? [...r.data] : [];
        list.sort((a: any, b: any) => Number(a.level) - Number(b.level));
        if (on) setRates(list);
      } catch {
      } finally {
        if (on) setRatesLoading(false);
      }
    })();
    return () => {
      on = false;
    };
  }, []);

  // 3) selected client's details + sites
  useEffect(() => {
    if (!clientId) return;
    let on = true;
    setDetailLoading(true);
    (async () => {
      try {
        const r = await apiGet(`admin/customers-detail/${clientId}`);
        if (!on) return;
        const d = r?.data || {};
        const sites: any[] = Array.isArray(d.sites)
          ? d.sites
          : Array.isArray(d.customer?.sites)
          ? d.customer.sites
          : [];
        setDetail({ customer: d.customer || null, sites });
        // keep the roster site if it belongs to this client, else use the
        // client's first site
        setSite((cur: any) => {
          if (cur && Number(cur.user_id) === Number(clientId)) return cur;
          const f = sites[0];
          return f ? { ...f, user_id: f.user_id ?? clientId } : null;
        });
      } catch {
        if (on) setDetail({ customer: null, sites: [] });
      } finally {
        if (on) setDetailLoading(false);
      }
    })();
    return () => {
      on = false;
    };
  }, [clientId]);

  const stateCode = String(site?.state || "").toLowerCase();
  // outside Victoria the job uses the price-range flow (broadcast only)
  const adminPriceRange = !!stateCode && stateCode !== "vic";

  const [open, setOpen] = useState({
    ov: false,
    sc: true,
    dt: false,
    cr: false,
    as: false,
  });
  const toggle = (k: "ov" | "sc" | "dt" | "cr" | "as") =>
    setOpen((o) => ({ ...o, [k]: !o[k] }));

  // schedule comes from RosterScheduleBuilder (same as CreateJobScreen)
  const [schedules, setSchedules] = useState<DaySchedule[]>([]);

  const [category, setCategory] = useState("");
  const [other, setOther] = useState("");
  const [desc, setDesc] = useState("");
  const [docs, setDocs] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [filePaths, setFilePaths] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");

  const [method, setMethod] = useState<PostingMethod>("broadcast");
  const [staffId, setStaffId] = useState<number | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (adminPriceRange) {
      setMethod("broadcast");
      setStaffId(null);
    }
  }, [adminPriceRange]);

  const upload = async () => {
    try {
      const [file] = await pick({ type: [types.images, types.pdf] });
      if (!file) return;
      setUploading(true);
      let f: any = file;
      if (file.type?.startsWith("image/")) {
        try {
          const r = await ImageResizer.createResizedImage(
            file.uri,
            1024,
            1024,
            "JPEG",
            75,
            0,
          );
          f = {
            ...file,
            uri: r.uri,
            name: file.name || `image_${Date.now()}.jpg`,
            type: "image/jpeg",
          };
        } catch {}
      }
      const up: any = await uploadFile(f);
      const fp = up?.url || up?.path || up?.file || "";
      if (fp) {
        setFilePaths([fp]);
        setFileName(file.name || "Document");
      } else setError("Upload failed. Please try again.");
    } catch (e: any) {
      if (/cancel/i.test(String(e?.code || e?.message || ""))) return;
      setError("Upload failed. Only images and PDF files are allowed.");
    } finally {
      setUploading(false);
    }
  };

  const num = (v: string) => (/^\d{1,2}$/.test(v.trim()) ? Number(v) : NaN);

  const submit = async () => {
    if (posting) return;
    setError(null);

    const jobType = category === "others" ? other.trim() : category;
    if (!category) return setError("Please select a job type.");
    if (!jobType) return setError("Please enter the job type.");
    if (!desc.trim()) return setError("Job description is required.");
    if (!site) return setError("Please select a site.");
    if (!site?.address) return setError("This site has no address.");
    if (!site?.user_id) return setError("This site has no client (user_id).");
    if (method === "assign" && !adminPriceRange && !staffId)
      return setError("Please select a staff member to assign.");

    const built: {
      date: Date;
      startTime: Date;
      endTime: Date;
      guardsCount: number;
    }[] = [];
    for (const day of schedules) {
      for (const sh of day?.shifts || []) {
        const st = new Date(sh.startTime);
        let en = new Date(sh.endTime);
        if (isNaN(st.getTime()) || isNaN(en.getTime()))
          return setError("Please set a valid time for every shift.");
        if (en.getTime() <= st.getTime())
          en = new Date(en.getTime() + 86400000);
        if ((en.getTime() - st.getTime()) / 3600000 < 4)
          return setError("Each shift must be at least 4 hours long.");
        built.push({
          date: day.date,
          startTime: st,
          endTime: en,
          guardsCount: Math.max(1, Number(sh.guardsCount || 1)),
        });
      }
    }
    if (!built.length) return setError("Please add at least one shift.");

    const toApiDateTime = (d: Date) =>
      `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(
        d.getHours(),
      )}:${p2(d.getMinutes())}:00`;
    const toLocalIso = (d: Date) =>
      `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(
        d.getHours(),
      )}:${p2(d.getMinutes())}`;

    const JOB_REGION = "metro";
    const jobLevel = calcJobLevel(jobType);

    setPosting(true);
    try {
      const fetchEstimate = async () => {
        let min = 0,
          max = 0,
          segmented = false;
        try {
          const calc = await apiPost("calculate-job-amount", {
            region: JOB_REGION,
            shifts: built.map((b) => ({
              start_time: toApiDateTime(b.startTime),
              end_time: toApiDateTime(b.endTime),
              number_of_guards: b.guardsCount,
              region: JOB_REGION,
            })),
            state: stateCode,
          });
          const r = calc?.data || calc || {};
          min = Number(r.min_amount ?? r.min_price ?? r.min ?? 0);
          max = Number(r.max_amount ?? r.max_price ?? r.max ?? 0);
          segmented = !!(r.is_segmented ?? r.segmented ?? false);
        } catch {}
        return { min, max, segmented };
      };

      let financials: any = null;
      let contractorInvoice = 1;
      let paymentOption: string | null = "full";
      let estLow = 0;
      let estHigh = 0;

      if (adminPriceRange) {
        const est = await fetchEstimate();
        estLow = parseFloat(est.min.toFixed(2));
        estHigh = parseFloat(est.max.toFixed(2));
        paymentOption = null;
      } else {
        try {
          financials = await calcAdminFinancials(built, jobLevel);
        } catch {
          contractorInvoice = 0;
          const est = await fetchEstimate();
          financials = {
            estimated_min: parseFloat(est.min.toFixed(2)),
            estimated_max: parseFloat(est.max.toFixed(2)),
            is_segmented: est.segmented,
          };
        }
      }

      const payload: any = {
        region: JOB_REGION,
        user_id: String(site.user_id),
        title: jobType,
        job_type: jobType,
        description: desc.trim(),
        address: site.address,
        coordinates: String(site.coordinates || ""),
        state: stateCode || "open",
        posting_type: adminPriceRange ? "broadcast" : method,
        assigned_staff_id:
          !adminPriceRange && method === "assign" ? staffId : null,
        shifts: built.map((b) => ({
          start: toLocalIso(b.startTime),
          end: toLocalIso(b.endTime),
          numberOfGuards: b.guardsCount,
          region: JOB_REGION,
        })),
        job_level: jobLevel,
        payment_option: paymentOption,
        job_location_state: stateCode,
        is_document: docs.length > 0,
        document_list: filePaths,
        document_types: docs,
        job_instruction: desc.trim(),
        ...(adminPriceRange
          ? { estimated_price_low: estLow, estimated_price_high: estHigh }
          : {}),
        payment_intent_id: "admin_override_no_payment",
        contractor_invoice: contractorInvoice,
        financials,
      };

      const response = await postJob(payload);
      Toast.show({
        type: "success",
        text1: "Job Posted!",
        text2: response?.message || "Job posted successfully.",
      });
      onDone();
    } catch (e: any) {
      setError(
        apiErr(e, e?.message || "Failed to post job. Please try again."),
      );
    } finally {
      setPosting(false);
    }
  };

  const OvRow = ({ k, v }: { k: string; v: string }) => (
    <View style={rs.infoRow}>
      <Text
        style={[
          rs.infoLabel,
          { width: 100, fontWeight: "600", color: COLORS.textSecondary },
        ]}
      >
        {k}
      </Text>
      <View style={{ flex: 1, alignItems: "flex-end" }}>
        <Text style={rs.infoVal}>{v || "N/A"}</Text>
      </View>
    </View>
  );

  const firstDate = schedules[0]?.date || date;
  const totalDays = schedules.length;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeModalView style={styles.safe}>
        <View style={[styles.actHeader, { alignItems: "flex-start" }]}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.actTitle, { fontSize: 20 }]}>Create Job</Text>
            <Text
              style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 4 }}
            >
              Post a job for this site as admin. Client and location are filled
              from the roster.
            </Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{ padding: 16, gap: 14 }}
        >
          {!!error && (
            <View style={rs.errBox}>
              <AlertTriangle size={16} color="#F87171" />
              <Text style={rs.errText}>{error}</Text>
            </View>
          )}

          <AddSection
            title="Overview"
            subtitle="Confirm the pre-filled site, client and date before adding job details."
            open={open.ov}
            onToggle={() => toggle("ov")}
          >
            <View style={styles.block}>
              <Text style={styles.sectionTitle2}>Prefilled job overview</Text>
              <OvRow k="Client" v={detail?.customer?.name || owner} />
              <OvRow k="Email" v={detail?.customer?.email} />
              <OvRow k="Site / Location" v={site?.site_name} />

              <OvRow k="Address" v={site?.address} />
              <OvRow
                k="Job date"
                v={
                  totalDays > 1
                    ? `${totalDays} days`
                    : `${fmtLong(firstDate)} ${firstDate.getFullYear()}`
                }
              />
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setOpen((o) => ({ ...o, dt: true }))}
              >
                <OvRow
                  k="Job type"
                  v={
                    (category === "others" ? other.trim() : category) ||
                    "Static Security"
                  }
                />
              </TouchableOpacity>
            </View>
          </AddSection>

          <AddSection
            title="Schedule"
            subtitle="Set the date, time and guard coverage for the job."
            open={open.sc}
            onToggle={() => toggle("sc")}
          >
            <RosterScheduleBuilder initialDate={date} onChange={setSchedules} />
          </AddSection>

          <AddSection
            title="Details"
            subtitle="Add job type, description and attachments."
            open={open.dt}
            onToggle={() => toggle("dt")}
          >
            <View style={styles.block}>
              <Text style={rs.fieldLabel}>
                Job Type <Text style={{ color: "#F87171" }}>*</Text>
              </Text>
              <View style={rs.chipWrap}>
                {ADD_CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c}
                    onPress={() => setCategory(c)}
                    style={[rs.selChip, category === c && rs.selChipOn]}
                  >
                    <Text
                      style={[
                        rs.selChipText,
                        category === c && { color: "#050807" },
                      ]}
                    >
                      {c === "others" ? "Others" : c}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {category === "others" && (
                <TextInput
                  style={[rs.input, { minHeight: 0, marginTop: 10 }]}
                  value={other}
                  onChangeText={setOther}
                  placeholder="Enter job type"
                  placeholderTextColor={COLORS.textMuted}
                />
              )}
            </View>

            <View style={styles.block}>
              <Text style={rs.fieldLabel}>
                Select documents (if applicable)
              </Text>
              {ADD_DOCS.map((d) => {
                const on = docs.includes(d.value);
                return (
                  <View key={d.value} style={rs.docRow}>
                    <Text style={rs.docLabel}>{d.label} Required?</Text>
                    <Text style={[rs.docYesNo, on && { color: COLORS.lime }]}>
                      {on ? "Yes" : "No"}
                    </Text>
                    <Switch
                      value={on}
                      onValueChange={(v) =>
                        setDocs((a) =>
                          v ? [...a, d.value] : a.filter((x) => x !== d.value),
                        )
                      }
                      trackColor={{ false: "#3A4543", true: COLORS.primary }}
                      thumbColor="#fff"
                    />
                  </View>
                );
              })}
            </View>

            <View style={styles.block}>
              <Text style={rs.fieldLabel}>
                Job instruction document{" "}
                <Text style={{ color: COLORS.textMuted, fontWeight: "400" }}>
                  (if applicable)
                </Text>
              </Text>
              <TouchableOpacity
                style={rs.uploadBox}
                onPress={upload}
                disabled={uploading}
                activeOpacity={0.8}
              >
                {uploading ? (
                  <ActivityIndicator color={COLORS.lime} />
                ) : (
                  <UploadCloud size={26} color={COLORS.lime} />
                )}
                <Text
                  style={{ color: "#fff", fontWeight: "700", marginTop: 6 }}
                >
                  {fileName ? fileName : "Tap to upload file"}
                </Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
                  PNG, JPG, PDF
                </Text>
              </TouchableOpacity>
              {filePaths.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setFilePaths([]);
                    setFileName("");
                  }}
                >
                  <Text
                    style={{ color: "#F87171", fontSize: 12, marginTop: 8 }}
                  >
                    Remove file
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.block}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text style={rs.fieldLabel}>
                  Job details description{" "}
                  <Text style={{ color: "#F87171" }}>*</Text>
                </Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                  {desc.length} / 500
                </Text>
              </View>
              <TextInput
                style={[rs.input, { marginTop: 8 }]}
                value={desc}
                onChangeText={setDesc}
                maxLength={500}
                placeholder="Briefly describe the responsibilities and any specific tasks..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                textAlignVertical="top"
              />
            </View>
          </AddSection>

          <AddSection
            title="Assignment Options"
            subtitle="Broadcast job or assign to specific staff."
            open={open.as}
            onToggle={() => toggle("as")}
          >
            <AdminPostSection
              assignDisabled={adminPriceRange}
              method={method}
              onMethodChange={setMethod}
              staffId={staffId}
              onStaffChange={setStaffId}
              posting={posting}
              onPost={submit}
              onBack={onClose}
            />
          </AddSection>
        </ScrollView>
      </SafeModalView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { color: COLORS.textMuted, textAlign: "center", marginTop: 40 },

  hero: {
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 24,
    padding: 14,
    gap: 12,
    overflow: "hidden",
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  heroTitle: { color: "#fff", fontSize: 20, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 1 },
  statsRow: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
    borderRadius: 14,
    paddingVertical: 8,
    alignItems: "center",
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  statValue: { color: "#fff", fontSize: 17, fontWeight: "800", marginTop: 2 },
  navRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  rangePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  rangeText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  todayBtn: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.lime,
  },
  todayText: { color: "#050807", fontWeight: "800", fontSize: 12 },

  toolRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  searchInput: { flex: 1, color: "#fff", fontSize: 14, paddingVertical: 0 },
  toggle: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  toggleItem: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9 },
  toggleActive: { backgroundColor: COLORS.primary },
  toggleText: { color: COLORS.textSecondary, fontWeight: "700", fontSize: 12 },

  legendRow: { height: 44, marginTop: 8, flexGrow: 0, flexShrink: 0 },
  legendChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  legendChipText: { fontSize: 12, fontWeight: "700" },

  tHeadRow: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tSiteHead: {
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRightWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tSiteHeadText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  tDayHead: {
    alignItems: "center",
    paddingVertical: 10,
    borderRightWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tDayDow: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },
  tDayNum: { color: "#fff", fontSize: 22, fontWeight: "800" },

  tRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tSiteCell: {
    padding: 12,
    borderRightWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 6,
  },
  tSiteName: { color: "#fff", fontSize: 14, fontWeight: "800" },
  tOwnerRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  tOwnerText: { color: COLORS.textMuted, fontSize: 11, flex: 1 },
  tTotalChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(166,190,78,0.12)",
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
  },
  tTotalChipText: { color: COLORS.lime, fontSize: 11, fontWeight: "700" },

  tCell: {
    padding: 6,
    gap: 6,
    borderRightWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tShift: { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 8 },
  tShiftTime: { color: "#fff", fontSize: 12, fontWeight: "800" },
  tShiftWho: { color: "rgba(255,255,255,0.92)", fontSize: 11, marginTop: 2 },
  whoRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  tShiftCancelled: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.5)",
  },
  tCancelTop: { flexDirection: "row", alignItems: "center", gap: 4 },
  strike: { textDecorationLine: "line-through" },
  banBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  tCancelBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  xCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    color: "#fff",
    fontSize: 11,
    fontStyle: "italic",
    fontWeight: "600",
    flex: 1,
  },
  tagRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  tagIcon: {
    width: 18,
    height: 18,
    borderRadius: 5,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  tagText: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 9,
    fontWeight: "700",
    flex: 1,
  },
  actTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  actTag: { color: COLORS.lime, fontSize: 13, fontWeight: "700" },
  tAddBox: {
    height: 84,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  tAddText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600" },

  vSiteCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    overflow: "hidden",
  },
  vSiteHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: "rgba(8,127,114,0.16)",
  },
  vDayRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  vDateCol: {
    width: 62,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingVertical: 10,
    gap: 1,
    borderRightWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  vDayNum: { color: "#fff", fontSize: 20, fontWeight: "800" },
  vMonText: { color: COLORS.textMuted, fontSize: 10, fontWeight: "600" },
  vShiftCol: { flex: 1, padding: 8, gap: 8 },
  vAddBox: {
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },

  tFooter: { flexDirection: "row", backgroundColor: "#0B1220", height: 52 },
  tFootLabelCell: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  tFootLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  tFootGrand: { color: "#fff", fontSize: 16, fontWeight: "800" },
  tFootCell: {
    alignItems: "center",
    justifyContent: "center",
    borderLeftWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  tFootText: { color: "#fff", fontSize: 13, fontWeight: "700" },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  popCaption: { alignItems: "center", maxWidth: 300 },
  popCaptionTitle: { color: "#fff", fontSize: 14, fontWeight: "800" },
  popCaptionSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
    textAlign: "center",
  },
  popBar: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    borderRadius: 18,
    backgroundColor: "#13203A",
  },
  popBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },

  actHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 15,
  },
  actTitle: { color: "#fff", fontSize: 20, fontWeight: "800" },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  actInfo: {
    margin: 10,
    marginBottom: 0,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  actSite: { color: "#fff", fontSize: 15, fontWeight: "800" },
  actMeta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  actTime: {
    color: COLORS.lime,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 0,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "transparent",
  },
  tabText: { fontSize: 11.5, fontWeight: "700" },

  sectionTitle: { color: "#fff", fontSize: 14, fontWeight: "800" },
  sectionTitle2: { color: "#fff", fontSize: 14, fontWeight: "800" },
  block: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
  },
  blockHead: {
    color: COLORS.lime,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  label: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 5,
    textTransform: "capitalize",
  },
  value: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 3 },
  picBox: {
    height: 120,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: "rgba(255,255,255,0.03)",
    marginTop: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    marginTop: 8,
  },
  mapBtnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
});

const rs = StyleSheet.create({
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  linkText: { color: COLORS.lime, fontSize: 12, fontWeight: "700" },
  listItem: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  listItemOn: {
    borderColor: COLORS.lime,
    backgroundColor: "rgba(166,190,78,0.10)",
  },
  listItemTitle: { color: "#fff", fontWeight: "700", fontSize: 14 },
  listItemSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  secWrap: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    overflow: "hidden",
  },
  secHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    backgroundColor: "rgba(8,127,114,0.16)",
  },
  secTitle: { color: "#fff", fontSize: 16, fontWeight: "800" },
  secSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  modeToggle: {
    flexDirection: "row",
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 11,
  },
  modeBtnOn: { backgroundColor: COLORS.lime },
  modeText: { color: COLORS.textSecondary, fontWeight: "800", fontSize: 13 },
  rangeBox: {
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  dayCard: {
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  dayTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  tile: {
    width: 54,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  tileMon: {
    width: "100%",
    textAlign: "center",
    backgroundColor: "#0B1220",
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
    paddingVertical: 3,
  },
  tileDay: {
    color: "#0B1220",
    fontSize: 22,
    fontWeight: "800",
    paddingVertical: 4,
  },
  dayName: { color: "#fff", fontSize: 17, fontWeight: "800" },
  shiftBox: {
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  shiftLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  shiftLbl: { color: COLORS.textSecondary, fontSize: 13 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    overflow: "hidden",
  },
  stepBtn: {
    width: 34,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  stepVal: {
    color: "#fff",
    fontWeight: "800",
    minWidth: 32,
    textAlign: "center",
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  docLabel: { flex: 1, color: "#fff", fontSize: 13, fontWeight: "600" },
  docYesNo: { color: COLORS.textMuted, fontSize: 12, fontWeight: "800" },
  uploadBox: {
    marginTop: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 22,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(166,190,78,0.5)",
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  selChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  selChipOn: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  selChipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  addShiftRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  addShiftBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.5)",
  },
  sheet: {
    width: 312,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  sheetHead: { padding: 16, gap: 5 },
  sheetTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  sheetIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(166,190,78,0.15)",
  },
  sheetTitle: { flex: 1, color: "#fff", fontSize: 15, fontWeight: "800" },
  metaWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaPillText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: "600",
  },
  sheetBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sheetWho: { flex: 1, color: "#fff", fontSize: 12, fontWeight: "700" },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: "800" },
  menu: { paddingVertical: 4, paddingHorizontal: 12 },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 6,
  },
  menuRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  menuIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  menuLabel: { color: "#fff", fontSize: 14, fontWeight: "700", flex: 1 },
  breakHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  holHead: {
    backgroundColor: "rgba(255,236,150,0.20)",
    borderBottomWidth: 3,
    borderBottomColor: "#F0A04B",
    paddingHorizontal: 3,
  },
  holCell: { backgroundColor: "rgba(255,236,150,0.08)" },
  holRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 3,
    marginTop: 2,
  },
  holText: {
    color: "#F0A04B",
    fontSize: 10,
    fontWeight: "800",
    flexShrink: 1,
    textAlign: "center",
  },
  sumCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderLeftWidth: 4,
    borderLeftColor: "#337A6C",
    borderRadius: 14,
    padding: 16,
    gap: 6,
  },
  sumLine: { color: "#fff", fontSize: 15 },
  sumKey: { color: COLORS.lime, fontWeight: "800" },

  dlgTitle: { flex: 1, color: "#fff", fontSize: 20, fontWeight: "800" },
  dlgClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
  },

  dangerBtn: {
    backgroundColor: "#E0524F",
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    minWidth: 130,
    alignItems: "center",
  },
  selLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  opt: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  optText: { color: "#fff", fontSize: 15, flex: 1 },
  optId: { color: COLORS.textMuted, fontSize: 11 },
  fieldHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    marginBottom: 6,
  },
  fieldLabel: { color: "#fff", fontWeight: "700", fontSize: 10 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  timeBox: {
    width: 40,
    height: 40,
    textAlign: "center",
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
  },
  colon: { color: COLORS.textMuted, fontSize: 18, fontWeight: "800" },
  cancelBtn: {
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
  },
  profile: { alignItems: "center", paddingVertical: 14, gap: 2 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#337A6C",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  avatarText: { color: "#fff", fontSize: 26, fontWeight: "800" },
  profName: { color: "#fff", fontSize: 16, fontWeight: "800" },
  profSite: { color: COLORS.textMuted, fontSize: 12 },
  infoTab: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
  },
  cardName: { color: "#fff", fontSize: 12.5, fontWeight: "800" },
  cardEmail: { color: COLORS.textSecondary, fontSize: 10, marginTop: 2 },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  infoLabel: { color: "#ccc", fontWeight: "800", fontSize: 12.5, width: 120 },
  infoVal: { color: COLORS.textSecondary, fontSize: 10, textAlign: "right" },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  allHead: { flexDirection: "row", alignItems: "center" },
  totalText: { color: "#34C88A", fontWeight: "800", fontSize: 13 },
  jobCard: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 4 },
  jobDate: { color: "#fff", fontWeight: "800", fontSize: 14 },
  jobTime: { color: "#fff", fontWeight: "800", fontSize: 20 },
  jobSite: { color: COLORS.textSecondary, fontSize: 13, marginBottom: 4 },
  noteCard: {
    backgroundColor: "rgba(52,200,138,0.12)",
    borderLeftWidth: 3,
    borderLeftColor: "#4CAF68",
    borderRadius: 10,
    padding: 14,
  },
  noteText: { color: "#fff", fontSize: 14 },
  noteEmpty: {
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 14,
  },
  input: {
    minHeight: 100,
    color: "#fff",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
  },
  greenBtn: {
    alignSelf: "flex-end",
    backgroundColor: "#3F8F5A",
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 8,
    minWidth: 110,
    alignItems: "center",
  },
  greenBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  errBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(248,113,113,0.12)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.5)",
    borderRadius: 10,
    padding: 12,
  },
  errText: { color: "#F87171", flex: 1, fontSize: 13 },
  prevCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
  },
  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  num: {
    minWidth: 34,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  numText: { fontWeight: "800", fontSize: 13 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },
  metaText: { color: COLORS.textSecondary, fontSize: 13, marginRight: 6 },
  snippet: { color: COLORS.textMuted, fontSize: 12 },
  chip: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipText: { fontSize: 11, fontWeight: "800" },
  detailsBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  detailsText: { fontWeight: "800", fontSize: 12 },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#3F8F5A",
    paddingVertical: 10,
    borderRadius: 10,
  },
  pdfText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  detailHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  banner: { borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  bannerText: { fontWeight: "800", fontSize: 14 },
  divider: { height: 1, backgroundColor: COLORS.cardBorder, marginVertical: 6 },
  kvRow: { flexDirection: "row", gap: 8, paddingVertical: 3 },
  kvKey: { color: COLORS.textMuted, fontSize: 12, width: 100 },
  kvVal: { color: COLORS.textSecondary, fontSize: 13, flex: 1 },
  photoWrap: {
    marginRight: 10,
    marginTop: 8,
    alignItems: "center",
    width: 110,
  },
  photo: {
    width: 110,
    height: 90,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  photoTs: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 4,
    textAlign: "center",
  },
  sig: {
    width: 180,
    height: 90,
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: "#fff",
  },
  viewer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  viewerClose: {
    position: "absolute",
    top: 60,
    right: 20,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  dlgHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.background, // solid, not transparent
  },
  dlgFoot: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    backgroundColor: COLORS.background, // solid, not transparent
  },
  dropdown: {
    backgroundColor: COLORS.surface, // solid list background
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    overflow: "hidden",
    maxHeight: 280,
  },
});
