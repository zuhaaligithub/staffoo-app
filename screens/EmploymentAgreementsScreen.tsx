import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Linking,
  Modal,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import {
  ArrowLeft,
  ChevronDown,
  Check,
  Search,
  FileText,
  Send,
  X,
  PenTool,
  Wand2,
  Eraser,
} from "lucide-react-native";
import Svg, { Path, Text as SvgText } from "react-native-svg";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL, getAuthToken } from "../services/authApi";
import MyEmploymentAgreementScreen from "./MyEmploymentAgreementScreen";

const FILE_BASE_URL = `${String(BASE_URL).replace(/\/api\/?$/, "")}/storage`;
const FWIS_URL = `${FILE_BASE_URL}/statutory/fwis.pdf`;
const CEIS_URL = `${FILE_BASE_URL}/statutory/ceis.pdf`;
const PAGE_SIZE = 10;
const USER_STORAGE_KEYS = ["user", "userData", "authUser"];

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

type Staff = { id: number; name: string; email: string };
type Agreement = {
  id: number;
  user_id: number;
  agreement_number: string;
  employee_name: string;
  employee_email: string;
  status: string;
  employment_type?: string | null;
  classification_level?: number | string | null;
  commencement_date?: string | null;
  pdf_path?: string | null;
  signed_pdf_path?: string | null;
  fwis_attached?: boolean;
  ceis_attached?: boolean;
  employee_signed_at?: string | null;
  employer_signed_at?: string | null;
  created_at: string;
  user?: { id: number; name: string; email: string } | null;
};
type Row = { staff: Staff; agreement: Agreement | null };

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
const fmtDate = (iso?: string | null) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const humanize = (s?: string | null) =>
  String(s || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const statusKey = (a: Agreement | null): string => {
  if (!a) return "not_sent";
  const st = String(a.status || "").toLowerCase();
  if (st === "fully_executed" || a.employer_signed_at) return "fully_executed";
  if (st.includes("counter") || (a.employee_signed_at && !a.employer_signed_at))
    return "awaiting_countersignature";
  if (st === "pending_signature" || st === "" || st === "pending")
    return "pending_signature";
  return st;
};

const STATUS_META: Record<
  string,
  { label: string; bg: string; fg: string; border: string }
> = {
  not_sent: {
    label: "Not Sent",
    bg: "rgba(248,113,113,0.14)",
    fg: COLORS.danger,
    border: "rgba(248,113,113,0.32)",
  },
  pending_signature: {
    label: "Pending Employee Signature",
    bg: "rgba(245,166,35,0.15)",
    fg: COLORS.warning,
    border: "rgba(245,166,35,0.34)",
  },
  awaiting_countersignature: {
    label: "Awaiting Countersignature",
    bg: "rgba(75,158,245,0.16)",
    fg: COLORS.blue,
    border: "rgba(75,158,245,0.35)",
  },
  fully_executed: {
    label: "Fully Executed",
    bg: "rgba(52,200,138,0.15)",
    fg: COLORS.success,
    border: "rgba(52,200,138,0.34)",
  },
};

const metaFor = (key: string) =>
  STATUS_META[key] || {
    label: humanize(key),
    bg: "rgba(140,155,181,0.15)",
    fg: COLORS.slate,
    border: COLORS.cardBorder,
  };

const STAFF_FILTERS = [
  { key: "all", label: "All staff" },
  { key: "not_sent", label: "Not Sent" },
  { key: "pending_signature", label: "Pending Employee Signature" },
  { key: "awaiting_countersignature", label: "Awaiting Countersignature" },
  { key: "fully_executed", label: "Fully Executed" },
];

const AGREEMENT_FILTERS = [
  { key: "all", label: "All statuses" },
  { key: "pending_signature", label: "Pending Employee Signature" },
  { key: "awaiting_countersignature", label: "Awaiting Countersignature" },
  { key: "fully_executed", label: "Fully Executed" },
];

const storageUrl = (path?: string | null) => {
  if (!path) return null;
  return /^https?:\/\//i.test(path)
    ? path
    : `${FILE_BASE_URL}/${String(path).replace(/^\/+/, "")}`;
};
const agreementPdfUrl = (a: Agreement) =>
  storageUrl(a.signed_pdf_path || a.pdf_path);

const openUrl = (url: string | null) => {
  if (!url) {
    Alert.alert("PDF", "No PDF available.");
    return;
  }
  Linking.openURL(url).catch(() =>
    Alert.alert("Error", "Could not open this file."),
  );
};

// ───────────────────────────────────────────────────────────────
// Countersign modal (draw or auto-generate signature)
// ───────────────────────────────────────────────────────────────
export const CountersignModal = ({
  agreement,
  submitting,
  onClose,
  onSubmit,
}: {
  agreement: Agreement;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (p: { signature_name: string; signature_image: string }) => void;
}) => {
  const { height: winH } = useWindowDimensions();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"draw" | "auto">("draw");
  const [paths, setPaths] = useState<string[]>([]);
  const [current, setCurrent] = useState("");
  const [scrollOn, setScrollOn] = useState(true);
  const [size, setSize] = useState({ w: 300, h: 170 });
  const currentRef = useRef("");
  const svgRef = useRef<any>(null);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        currentRef.current = `M${x.toFixed(1)},${y.toFixed(1)}`;
        setCurrent(currentRef.current);
        setScrollOn(false);
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        currentRef.current += ` L${x.toFixed(1)},${y.toFixed(1)}`;
        setCurrent(currentRef.current);
      },
      onPanResponderRelease: () => {
        if (currentRef.current) {
          const done = currentRef.current;
          setPaths((p) => [...p, done]);
        }
        currentRef.current = "";
        setCurrent("");
        setScrollOn(true);
      },
    }),
  ).current;

  const submit = () => {
    const sigName = name.trim();
    if (!sigName) {
      Alert.alert("Signature Name", "Please enter your full name.");
      return;
    }
    if (mode === "draw" && paths.length === 0) {
      Alert.alert("Sign Here", "Please draw your signature.");
      return;
    }
    if (!svgRef.current?.toDataURL) {
      Alert.alert("Error", "Could not capture the signature.");
      return;
    }
    svgRef.current.toDataURL(
      (b64: string) =>
        onSubmit({
          signature_name: sigName,
          signature_image: `data:image/png;base64,${b64}`,
        }),
      { width: size.w * 2, height: size.h * 2 },
    );
  };

  const fontSize = Math.max(
    22,
    Math.min(52, (size.w - 24) / Math.max(name.trim().length * 0.55, 1)),
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.dialog}>
          <GradientBox
            colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.dialogHeader}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.dialogEyebrow}>COUNTERSIGN AGREEMENT</Text>
              <Text style={styles.dialogTitle} numberOfLines={1}>
                {agreement.agreement_number}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.dialogClose}
              onPress={() => !submitting && onClose()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={COLORS.text} />
            </TouchableOpacity>
          </GradientBox>

          <ScrollView
            style={{ maxHeight: Math.min(580, Math.round(winH * 0.7)) }}
            contentContainerStyle={styles.dialogBody}
            scrollEnabled={scrollOn}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.csNotice}>
              <Text style={styles.csIntro}>
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>
                  {agreement.employee_name || agreement.user?.name}
                </Text>{" "}
                has signed. Countersign below as Director / Operations Manager
                to fully execute this agreement. The completed copy (with FWIS +
                CEIS) will be emailed automatically and marked as{" "}
                <Text style={{ color: COLORS.success, fontWeight: "700" }}>
                  Fully Executed
                </Text>
                .
              </Text>
            </View>

            <Text style={styles.inputLabel}>Signature Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Enter full name"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <View style={styles.signHeader}>
              <Text style={[styles.inputLabel, { marginBottom: 0 }]}>
                Sign Here
              </Text>
              <View style={styles.modeToggle}>
                <TouchableOpacity
                  style={[styles.modeBtn, mode === "draw" && styles.modeActive]}
                  onPress={() => setMode("draw")}
                >
                  <PenTool
                    size={13}
                    color={
                      mode === "draw" ? COLORS.background : COLORS.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.modeText,
                      mode === "draw" && styles.modeTextActive,
                    ]}
                  >
                    Draw
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeBtn, mode === "auto" && styles.modeActive]}
                  onPress={() => setMode("auto")}
                >
                  <Wand2
                    size={13}
                    color={
                      mode === "auto" ? COLORS.background : COLORS.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.modeText,
                      mode === "auto" && styles.modeTextActive,
                    ]}
                  >
                    Auto-Generate
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View
              style={styles.pad}
              onLayout={(e) =>
                setSize({
                  w: e.nativeEvent.layout.width,
                  h: e.nativeEvent.layout.height,
                })
              }
              {...(mode === "draw" ? pan.panHandlers : {})}
            >
              <Svg
                ref={svgRef}
                width={size.w}
                height={size.h}
                pointerEvents="none"
              >
                {mode === "draw" ? (
                  <>
                    {paths.map((d, i) => (
                      <Path
                        key={i}
                        d={d}
                        stroke={COLORS.background}
                        strokeWidth={2.5}
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                    {!!current && (
                      <Path
                        d={current}
                        stroke={COLORS.background}
                        strokeWidth={2.5}
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </>
                ) : (
                  !!name.trim() && (
                    <SvgText
                      x={size.w / 2}
                      y={size.h / 2 + fontSize / 3}
                      fill={COLORS.background}
                      fontSize={fontSize}
                      fontStyle="italic"
                      fontFamily={Platform.select({
                        ios: "Snell Roundhand",
                        default: "cursive",
                      })}
                      textAnchor="middle"
                    >
                      {name.trim()}
                    </SvgText>
                  )
                )}
              </Svg>

              {mode === "draw" && paths.length === 0 && !current && (
                <Text style={styles.padHint} pointerEvents="none">
                  Draw your signature here
                </Text>
              )}
              {mode === "auto" && !name.trim() && (
                <Text style={styles.padHint} pointerEvents="none">
                  Type your name above to generate a signature
                </Text>
              )}
            </View>

            {mode === "draw" && (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={() => {
                  setPaths([]);
                  setCurrent("");
                }}
              >
                <Eraser size={14} color={COLORS.textSecondary} />
                <Text style={styles.clearText}>Clear Signature</Text>
              </TouchableOpacity>
            )}

            <View style={styles.dialogButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={submitting}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                onPress={submit}
                disabled={submitting}
                activeOpacity={0.85}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.text} />
                ) : (
                  <Text style={styles.primaryText}>Countersign & Execute</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ───────────────────────────────────────────────────────────────
// Screen
// ───────────────────────────────────────────────────────────────
function AdminEmploymentAgreementsScreen({ navigation }: { navigation: any }) {
  const [tab, setTab] = useState<"staff" | "all">("staff");
  const [staff, setStaff] = useState<Staff[]>([]);
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);

  const [adminId, setAdminId] = useState<number | null>(null);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [csTarget, setCsTarget] = useState<Agreement | null>(null);
  const [countersigning, setCountersigning] = useState(false);

  const api = async (method: string, path: string, body?: object | null) => {
    const token = await getAuthToken();
    const init: any = {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    };
    let res = await fetch(`${BASE_URL}/admin/${path}`, init);
    if (res.status === 404) res = await fetch(`${BASE_URL}/${path}`, init);
    const json = await res.json().catch(() => null);
    return { ok: res.ok && json?.success !== false, json };
  };

  const loadAdminId = useCallback(async () => {
    try {
      const uid = Number(await AsyncStorage.getItem("@user_id"));
      if (uid) {
        setAdminId(uid);
        return;
      }
    } catch {}
    for (const key of USER_STORAGE_KEYS) {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) continue;
        const u = JSON.parse(raw);
        const id = Number(u?.id ?? u?.user?.id);
        if (id) {
          setAdminId(id);
          return;
        }
      } catch {}
    }
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      setError(null);

      const sr = await api("GET", "get-staffoo-staff?per_page=1000");
      if (!sr.ok) {
        setError(sr.json?.message || "Failed to load staff");
        return;
      }
      const staffList: any[] = Array.isArray(sr.json?.data?.data)
        ? sr.json.data.data
        : [];
      setStaff(
        staffList.map((s) => ({
          id: Number(s.id),
          name: String(s.name ?? ""),
          email: String(s.email ?? ""),
        })),
      );

      let pageNo = 1;
      let last = 1;
      const all: Agreement[] = [];
      do {
        const ar = await api("GET", `employment-agreements?page=${pageNo}`);
        if (!ar.ok) {
          setError(ar.json?.message || "Failed to load agreements");
          return;
        }
        const d = ar.json?.data;
        if (Array.isArray(d?.data)) all.push(...d.data);
        last = Number(d?.last_page) || 1;
        pageNo += 1;
      } while (pageNo <= last);
      setAgreements(all);
    } catch (e) {
      console.log("EMPLOYMENT AGREEMENTS ERROR:", e);
      setError("Failed to load employment agreements");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAdminId();
    fetchAll();
  }, [loadAdminId, fetchAll]);

  useEffect(() => {
    setFilter("all");
    setFilterOpen(false);
  }, [tab]);

  useEffect(() => {
    setPage(1);
  }, [tab, search, filter]);

  const staffRows: Row[] = useMemo(() => {
    const latest = new Map<number, Agreement>();
    for (const a of agreements) {
      const prev = latest.get(a.user_id);
      if (!prev || a.id > prev.id) latest.set(a.user_id, a);
    }
    return staff.map((s) => ({
      staff: s,
      agreement: latest.get(s.id) ?? null,
    }));
  }, [staff, agreements]);

  const q = search.trim().toLowerCase();

  const visibleStaff = staffRows.filter((r) => {
    if (
      q &&
      !r.staff.name.toLowerCase().includes(q) &&
      !r.staff.email.toLowerCase().includes(q)
    )
      return false;
    return filter === "all" || statusKey(r.agreement) === filter;
  });

  const visibleAgreements = agreements
    .filter((a) => {
      const name = (a.employee_name || a.user?.name || "").toLowerCase();
      const email = (a.employee_email || a.user?.email || "").toLowerCase();
      if (
        q &&
        !name.includes(q) &&
        !email.includes(q) &&
        !a.agreement_number.toLowerCase().includes(q)
      )
        return false;
      return filter === "all" || statusKey(a) === filter;
    })
    .sort((a, b) => b.id - a.id);

  const total =
    tab === "staff" ? visibleStaff.length : visibleAgreements.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const filters = tab === "staff" ? STAFF_FILTERS : AGREEMENT_FILTERS;

  const sendAgreement = async (userId: number) => {
    if (!adminId) {
      Alert.alert("Error", "Could not identify the logged-in admin.");
      return;
    }
    try {
      setSendingId(userId);
      const r = await api("POST", `staff/${userId}/employment-agreement/send`, {
        admin_id: adminId,
      });
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to send agreement.");
        return;
      }
      Toast.show({
        type: "success",
        text1: r.json?.message || "Employment agreement sent.",
      });
      await fetchAll();
    } catch (e) {
      console.log("SEND AGREEMENT ERROR:", e);
      Alert.alert("Error", "Failed to send agreement.");
    } finally {
      setSendingId(null);
    }
  };

  const submitCountersign = async (p: {
    signature_name: string;
    signature_image: string;
  }) => {
    if (!csTarget) return;
    if (!adminId) {
      Alert.alert("Error", "Could not identify the logged-in admin.");
      return;
    }
    try {
      setCountersigning(true);
      const r = await api(
        "POST",
        `employment-agreement/${csTarget.id}/countersign`,
        {
          admin_id: adminId,
          signature_name: p.signature_name,
          signature_image: p.signature_image,
        },
      );
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to countersign.");
        return;
      }
      Toast.show({
        type: "success",
        text1: r.json?.message || "Agreement fully executed.",
      });
      setCsTarget(null);
      await fetchAll();
    } catch (e) {
      console.log("COUNTERSIGN ERROR:", e);
      Alert.alert("Error", "Failed to countersign.");
    } finally {
      setCountersigning(false);
    }
  };

  const Badge = ({ k }: { k: string }) => {
    const m = metaFor(k);
    return (
      <View
        style={[styles.badge, { backgroundColor: m.bg, borderColor: m.border }]}
      >
        <Text style={[styles.badgeText, { color: m.fg }]} numberOfLines={2}>
          {m.label}
        </Text>
      </View>
    );
  };

  const Links = ({
    a,
    showStatutory = true,
  }: {
    a: Agreement;
    showStatutory?: boolean;
  }) => (
    <>
      {!!agreementPdfUrl(a) && (
        <TouchableOpacity
          style={styles.docChip}
          onPress={() => openUrl(agreementPdfUrl(a))}
          hitSlop={6}
        >
          <Text style={styles.link}>View PDF</Text>
        </TouchableOpacity>
      )}
      {showStatutory && a.fwis_attached !== false && (
        <TouchableOpacity
          style={styles.docChip}
          onPress={() => openUrl(FWIS_URL)}
          hitSlop={6}
        >
          <Text style={styles.link}>FWIS</Text>
        </TouchableOpacity>
      )}
      {showStatutory && a.ceis_attached !== false && (
        <TouchableOpacity
          style={styles.docChip}
          onPress={() => openUrl(CEIS_URL)}
          hitSlop={6}
        >
          <Text style={styles.link}>CEIS</Text>
        </TouchableOpacity>
      )}
    </>
  );

  const SendBtn = ({
    userId,
    label,
    accent = "teal",
  }: {
    userId: number;
    label: string;
    accent?: "teal" | "lime";
  }) => {
    const busy = sendingId === userId;
    const isLime = accent === "lime";
    return (
      <TouchableOpacity
        style={[
          styles.outlineBtn,
          isLime && styles.limeOutlineBtn,
          busy && { opacity: 0.6 },
        ]}
        onPress={() => sendAgreement(userId)}
        disabled={busy}
        activeOpacity={0.85}
      >
        {busy ? (
          <ActivityIndicator
            size="small"
            color={isLime ? COLORS.lime : COLORS.primaryLight}
          />
        ) : (
          <>
            <Send
              size={14}
              color={isLime ? COLORS.lime : COLORS.primaryLight}
            />
            <Text
              style={[styles.outlineText, isLime && styles.limeOutlineText]}
            >
              {label}
            </Text>
          </>
        )}
      </TouchableOpacity>
    );
  };

  const CountersignBtn = ({ a }: { a: Agreement }) => (
    <TouchableOpacity
      style={styles.dangerBtn}
      onPress={() => setCsTarget(a)}
      activeOpacity={0.85}
    >
      <PenTool size={14} color={COLORS.danger} />
      <Text style={styles.dangerText}>Countersign</Text>
    </TouchableOpacity>
  );

  const renderStaff = ({ staff: s, agreement: a }: Row) => {
    const k = statusKey(a);
    return (
      <View key={s.id} style={styles.card}>
        <View style={styles.nameStatusRow}>
          <View style={styles.nameEmailCol}>
            <Text style={styles.name} numberOfLines={1}>
              {s.name}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {s.email}
            </Text>
          </View>
          <Badge k={k} />
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.actions}>
          {k === "not_sent" && (
            <SendBtn userId={s.id} label="Send Agreement" accent="lime" />
          )}

          {k === "pending_signature" && a && (
            <SendBtn userId={s.id} label="Resend / Send Again" />
          )}

          {k === "fully_executed" && a && (
            <SendBtn userId={s.id} label="Send Again" />
          )}

          {k === "awaiting_countersignature" && a && <CountersignBtn a={a} />}

          {!!a && <Links a={a} showStatutory={false} />}
        </View>
      </View>
    );
  };

  const renderAgreement = (a: Agreement) => {
    const k = statusKey(a);
    return (
      <View key={a.id} style={styles.card}>
        <View style={styles.agrTopRow}>
          <Text style={styles.agrNo}>{a.agreement_number}</Text>
          <Badge k={k} />
        </View>

        <View style={styles.nameStatusRow}>
          <View style={styles.nameEmailCol}>
            <Text style={styles.name} numberOfLines={1}>
              {a.employee_name || a.user?.name}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {a.employee_email || a.user?.email}
            </Text>
          </View>
        </View>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>CATEGORY</Text>
            <Text style={styles.metaValue}>
              {humanize(a.employment_type) || "-"}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>CLASSIFICATION</Text>
            <Text style={styles.metaValue}>
              {a.classification_level ? `Level ${a.classification_level}` : "-"}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>COMMENCEMENT</Text>
            <Text style={styles.metaValue}>{fmtDate(a.commencement_date)}</Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.actions}>
          <Links a={a} showStatutory={true} />
          {k === "pending_signature" && (
            <TouchableOpacity
              style={styles.docChip}
              onPress={() => sendAgreement(a.user_id)}
              disabled={sendingId === a.user_id}
              hitSlop={6}
            >
              {sendingId === a.user_id ? (
                <ActivityIndicator size="small" color={COLORS.primaryLight} />
              ) : (
                <Text style={styles.link}>Resend</Text>
              )}
            </TouchableOpacity>
          )}
          {k === "awaiting_countersignature" && <CountersignBtn a={a} />}
        </View>
      </View>
    );
  };

  const pageItems =
    tab === "staff"
      ? visibleStaff.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
      : visibleAgreements.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAll();
            }}
            tintColor={COLORS.primaryLight}
            colors={[COLORS.primaryLight, COLORS.lime]}
          />
        }
      >
        <GradientBox
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={COLORS.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>WORKFORCE COMPLIANCE</Text>
              <Text style={styles.heroTitle} numberOfLines={1}>
                Employment Agreements
              </Text>
            </View>
            {!loading && (
              <View style={styles.heroCountPill}>
                <Text style={styles.heroCountText}>{total}</Text>
              </View>
            )}
          </View>
        </GradientBox>

        <View style={styles.segment}>
          {(
            [
              ["staff", "Active Staff"],
              ["all", "All Employment Agreements"],
            ] as const
          ).map(([key, label]) => (
            <TouchableOpacity
              key={key}
              style={[styles.segmentBtn, tab === key && styles.segmentActive]}
              onPress={() => setTab(key)}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.segmentText,
                  tab === key && styles.segmentTextActive,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === "staff" && (
          <View style={styles.helpCard}>
            <Text style={styles.help}>
              Sending is one click — every field (name, address, licence, etc.)
              is pulled automatically from the employee's registration data.
              Category of Employment defaults to Casual; the employee confirms
              or changes it themselves on the signing page before they sign.
            </Text>
          </View>
        )}

        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name, email, or agreement #..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            autoCapitalize="none"
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={8}>
              <X size={15} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterWrap}>
          <TouchableOpacity
            style={[
              styles.filterBtn,
              filter !== "all" && styles.filterBtnActive,
            ]}
            onPress={() => setFilterOpen((v) => !v)}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.filterText,
                filter !== "all" && { color: COLORS.lime },
              ]}
            >
              {filters.find((f) => f.key === filter)?.label}
            </Text>
            <ChevronDown
              size={16}
              color={filter !== "all" ? COLORS.lime : COLORS.textSecondary}
            />
          </TouchableOpacity>
          {filterOpen && (
            <View style={styles.filterMenu}>
              {filters.map((f) => {
                const selected = filter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[
                      styles.option,
                      selected && { backgroundColor: COLORS.limeGlow },
                    ]}
                    onPress={() => {
                      setFilter(f.key);
                      setFilterOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selected && { color: COLORS.lime, fontWeight: "700" },
                      ]}
                    >
                      {f.label}
                    </Text>
                    {selected && <Check size={16} color={COLORS.lime} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primaryLight} />
            <Text style={styles.centerText}>Loading...</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                fetchAll();
              }}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : total === 0 ? (
          <View style={styles.center}>
            <View style={styles.emptyIconBox}>
              <FileText size={26} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.centerText}>
              {tab === "staff" ? "No staff found." : "No agreements found."}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.list}>
              {tab === "staff"
                ? (pageItems as Row[]).map(renderStaff)
                : (pageItems as Agreement[]).map(renderAgreement)}
            </View>

            <View style={styles.footerBar}>
              <Text style={styles.showing}>
                Showing{" "}
                <Text style={{ color: COLORS.text, fontWeight: "700" }}>
                  {from}–{to}
                </Text>{" "}
                of{" "}
                <Text style={{ color: COLORS.lime, fontWeight: "700" }}>
                  {total}
                </Text>{" "}
                {tab === "staff" ? "staff" : "agreements"}
              </Text>
              <View style={styles.pager}>
                <TouchableOpacity
                  style={[styles.pageBtn, page <= 1 && { opacity: 0.35 }]}
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <Text style={styles.pageBtnText}>Previous</Text>
                </TouchableOpacity>
                <Text style={styles.pageInfo}>
                  Page {page} of {pages}
                </Text>
                <TouchableOpacity
                  style={[styles.pageBtn, page >= pages && { opacity: 0.35 }]}
                  disabled={page >= pages}
                  onPress={() => setPage((p) => Math.min(pages, p + 1))}
                >
                  <Text style={styles.pageBtnText}>Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {csTarget && (
        <CountersignModal
          key={csTarget.id}
          agreement={csTarget}
          submitting={countersigning}
          onClose={() => !countersigning && setCsTarget(null)}
          onSubmit={submitCountersign}
        />
      )}
    </SafeAreaView>
  );
}

export default function EmploymentAgreementsScreen(props: { navigation: any }) {
  const [userType, setUserType] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      let t = (await AsyncStorage.getItem("@user_type")) || "";
      if (!t) {
        for (const k of USER_STORAGE_KEYS) {
          try {
            const raw = await AsyncStorage.getItem(k);
            const u = raw ? JSON.parse(raw) : null;
            if (u?.user_type) {
              t = u.user_type;
              break;
            }
          } catch {}
        }
      }
      setUserType(
        String(t || "admin")
          .toLowerCase()
          .trim(),
      );
    })();
  }, []);

  if (userType === null) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <ActivityIndicator
          size="large"
          color={COLORS.primaryLight}
          style={{ marginTop: 120 }}
        />
      </View>
    );
  }
  return userType === "staff" ? (
    <MyEmploymentAgreementScreen {...props} />
  ) : (
    <AdminEmploymentAgreementsScreen {...props} />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 44 },

  hero: {
    marginHorizontal: 14,
    marginTop: Platform.OS === "android" ? 18 : 8,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTop: { flexDirection: "row", alignItems: "center" },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  heroEyebrow: {
    color: COLORS.lime,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 2,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroCountPill: {
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    marginLeft: 10,
  },
  heroCountText: {
    color: COLORS.lime,
    fontSize: 12.5,
    fontWeight: "800",
  },

  segment: {
    flexDirection: "row",
    marginHorizontal: 14,
    marginTop: 14,
    padding: 4,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  segmentBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  segmentActive: {
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  segmentText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: "700",
  },
  segmentTextActive: {
    color: COLORS.text,
    fontWeight: "800",
  },

  helpCard: {
    marginHorizontal: 14,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.lime,
  },
  help: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 18,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 14,
    marginTop: 12,
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 11,
  },

  filterWrap: { marginHorizontal: 14, marginTop: 10, zIndex: 5 },
  filterBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  filterBtnActive: {
    backgroundColor: COLORS.limeGlow,
    borderColor: "rgba(166,190,78,0.40)",
  },
  filterText: { color: COLORS.text, fontSize: 12.5, fontWeight: "700" },
  filterMenu: {
    marginTop: 6,
    alignSelf: "stretch",
    backgroundColor: COLORS.cardElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.cardBorder,
  },
  optionText: { color: COLORS.text, fontSize: 13.5 },

  list: { paddingHorizontal: 14, marginTop: 14, gap: 12 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 16,
  },
  agrTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 10,
  },
  agrNo: {
    color: COLORS.lime,
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },

  nameStatusRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  nameEmailCol: {
    flex: 1,
    minWidth: 0,
  },
  name: { color: COLORS.text, fontSize: 15.5, fontWeight: "800" },
  email: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 3 },

  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  metaItem: { flex: 1, minWidth: 85 },
  metaLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  metaValue: { color: COLORS.text, fontSize: 13, fontWeight: "700" },

  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
    maxWidth: 165,
  },
  badgeText: { fontSize: 10, fontWeight: "800", textAlign: "center" },

  cardDivider: {
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginVertical: 12,
  },

  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: "rgba(8,127,114,0.16)",
  },
  outlineText: {
    color: COLORS.primaryLight,
    fontWeight: "800",
    fontSize: 12.5,
  },
  limeOutlineBtn: {
    borderColor: "rgba(166,190,78,0.45)",
    backgroundColor: COLORS.limeGlow,
  },
  limeOutlineText: {
    color: COLORS.lime,
  },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.40)",
    backgroundColor: "rgba(248,113,113,0.12)",
  },
  dangerText: { color: COLORS.danger, fontWeight: "800", fontSize: 12.5 },
  docChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  link: {
    color: COLORS.primaryLight,
    fontWeight: "700",
    fontSize: 12.5,
  },

  footerBar: {
    marginHorizontal: 14,
    marginTop: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  showing: {
    color: COLORS.textMuted,
    fontSize: 12.5,
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  pageBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  pageBtnText: {
    color: COLORS.primaryLight,
    fontWeight: "800",
    fontSize: 13,
  },
  pageInfo: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "600" },

  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
    marginHorizontal: 14,
    marginTop: 14,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  emptyIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(8,127,114,0.14)",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  centerText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: "600",
  },
  errorText: {
    color: COLORS.danger,
    fontWeight: "700",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  retryText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },

  // Countersign modal
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.88)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  dialog: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  dialogEyebrow: {
    color: COLORS.lime,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 2,
  },
  dialogTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  dialogClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogBody: { padding: 18 },
  csNotice: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 12,
    marginBottom: 16,
  },
  csIntro: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 19,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  signHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    marginBottom: 10,
  },
  modeToggle: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  modeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  modeActive: { backgroundColor: COLORS.lime },
  modeText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  modeTextActive: { color: COLORS.background, fontWeight: "800" },
  pad: {
    height: 170,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    backgroundColor: "#F4F7F6",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  padHint: {
    position: "absolute",
    color: "#7E8F8B",
    fontSize: 14.5,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  clearBtn: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  clearText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  dialogButtons: { flexDirection: "row", gap: 12, marginTop: 20 },
  cancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  cancelText: {
    color: COLORS.textSecondary,
    fontWeight: "800",
    fontSize: 13.5,
  },
  primaryBtn: {
    flex: 1.6,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  primaryText: { color: COLORS.text, fontWeight: "800", fontSize: 13.5 },
});
