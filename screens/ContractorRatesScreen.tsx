import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  RefreshControl,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Image,
} from "react-native";
import { CommonActions, useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
  X,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Shield,
  Zap,
  History as HistoryIcon,
  Eye,
  XCircle,
  RotateCcw,
  LogOut,
  FolderOpen,
  Pencil,
  Save,
  ArrowLeft,
  Check,
  Sparkles,
  PenTool,
  ClipboardCheck,
  FileSignature,
} from "lucide-react-native";
import SignatureScreen from "react-native-signature-canvas";
import { WebView } from "react-native-webview";
// Resource Partner & Subcontractor Agreement – same text as the Policies screen
import { POLICY_CONTENT } from "./policyContent";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { BASE_URL } from "../services/authApi";
import Toast from "react-native-toast-message";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardAlt: "#0A0F0E",
  cardBorder: "rgba(148, 163, 184, 0.14)",
  primary: "#129082",
  primaryDark: "#00877E",
  primaryGlow: "rgba(18,144,130,0.18)",
  primaryBorder: "rgba(18,144,130,0.3)",
  text: "#FFFFFF",
  textSecondary: "#9AA9A6",
  textMuted: "#5B7086",
  success: "#34C88A",
  successBg: "rgba(52,200,138,0.12)",
  successBorder: "rgba(52,200,138,0.35)",
  danger: "#F87171",
  dangerBg: "rgba(248,88,88,0.12)",
  dangerBorder: "rgba(248,88,88,0.35)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.12)",
  warningBorder: "rgba(245,166,35,0.35)",
  info: "#5B9DFF",
  infoBg: "rgba(91,157,255,0.12)",
  infoBorder: "rgba(91,157,255,0.3)",
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

const CARD_SHADOW = {
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.28,
  shadowRadius: 10,
  elevation: 4,
};

// Rows shown in the "Summary of Proposed Rates" table on the sign step
const SUMMARY_SLOTS: {
  label: string;
  time: string;
  metro: string;
  reg: string;
}[] = [
  {
    label: "Mon–Fri Day",
    time: "06:00–18:00",
    metro: "metro_mon_fri_day",
    reg: "reg_mon_fri_day",
  },
  {
    label: "Mon–Fri Night",
    time: "18:00–06:00",
    metro: "metro_mon_fri_night",
    reg: "reg_mon_fri_night",
  },
  { label: "Saturday", time: "", metro: "metro_sat", reg: "reg_sat" },
  { label: "Sunday", time: "", metro: "metro_sun", reg: "reg_sun" },
  { label: "Public Holiday", time: "", metro: "metro_pub", reg: "reg_pub" },
];

const STATE_FULL_NAME: Record<string, string> = {
  vic: "Victoria",
  qld: "Queensland",
  nsw: "New South Wales",
  sa: "South Australia",
  wa: "Western Australia",
  tas: "Tasmania",
  act: "Australian Capital Territory",
  nt: "Northern Territory",
  punjab: "Punjab",
};

type RateRow = {
  label: string;
  time: string;
  metro: string | number;
  regional: string | number;
};

type RateFieldKey =
  | "metro_mon_fri_day"
  | "reg_mon_fri_day"
  | "metro_mon_fri_night"
  | "reg_mon_fri_night"
  | "metro_sat"
  | "reg_sat"
  | "metro_sun"
  | "reg_sun"
  | "metro_pub"
  | "reg_pub";

type RateFormShape = Record<RateFieldKey, string>;

type TopTab = "active" | "history";

// A state's rate can be in one of these places at any time
type StateRateStatus = "active" | "pending" | "draft" | "rejected" | "missing";

const emptyRateForm = (): RateFormShape => ({
  metro_mon_fri_day: "",
  reg_mon_fri_day: "",
  metro_mon_fri_night: "",
  reg_mon_fri_night: "",
  metro_sat: "",
  reg_sat: "",
  metro_sun: "",
  reg_sun: "",
  metro_pub: "",
  reg_pub: "",
});

const mapRecordToRateForm = (record: any): RateFormShape => ({
  metro_mon_fri_day: String(record?.def_metro_mon_to_fri_day_rate ?? ""),
  reg_mon_fri_day: String(record?.def_reg_mon_to_fri_day_rate ?? ""),
  metro_mon_fri_night: String(record?.def_metro_mon_to_fri_night_rate ?? ""),
  reg_mon_fri_night: String(record?.def_reg_mon_to_fri_night_rate ?? ""),
  metro_sat: String(record?.def_metro_sat_day_rate ?? ""),
  reg_sat: String(record?.def_reg_sat_day_rate ?? ""),
  metro_sun: String(record?.def_metro_sun_day_rate ?? ""),
  reg_sun: String(record?.def_reg_sun_day_rate ?? ""),
  metro_pub: String(record?.def_metro_pub_holi_day_rate ?? ""),
  reg_pub: String(record?.def_reg_pub_holi_day_rate ?? ""),
});

const isFieldFilled = (value: string) => {
  if (value === undefined || value === null || value.trim() === "")
    return false;
  const n = parseFloat(value);
  return !isNaN(n) && n >= 0;
};

const getMissingFields = (form: RateFormShape): RateFieldKey[] =>
  (Object.keys(form) as RateFieldKey[]).filter(
    (key) => !isFieldFilled(form[key]),
  );

const isRateFormComplete = (form: RateFormShape) =>
  getMissingFields(form).length === 0;

const cloneRatesMap = (
  map: Record<string, RateFormShape>,
): Record<string, RateFormShape> => {
  const clone: Record<string, RateFormShape> = {};
  Object.keys(map).forEach((key) => {
    clone[key] = { ...map[key] };
  });
  return clone;
};

const areRatesEqual = (a: RateFormShape, b: RateFormShape) =>
  (Object.keys(a) as RateFieldKey[]).every((key) => {
    const av = isFieldFilled(a[key]) ? parseFloat(a[key]) : null;
    const bv = isFieldFilled(b[key]) ? parseFloat(b[key]) : null;
    return av === bv;
  });

export default function ContractorRatesScreen() {
  const navigation = useNavigation();
  const [showFinishCTA, setShowFinishCTA] = useState(false);
  const completeToastShownRef = useRef(false);

  // ----- Core / auth -----
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ratesList, setRatesList] = useState<any[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [userId, setUserId] = useState<number | string | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [finishedThisSession, setFinishedThisSession] = useState(false);
  const finishedHydratedRef = useRef(false);

  const getFinishedKey = (uid: number | string | null) =>
    uid ? `@contractor_rates_finished_${uid}` : null;

  const [topTab, setTopTab] = useState<TopTab>("active");
  const [selectedStateTab, setSelectedStateTab] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [viewModalVisible, setViewModalVisible] = useState(false);
  const [viewModalData, setViewModalData] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingExit, setSavingExit] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [wizardStates, setWizardStates] = useState<string[]>([]);
  const [wizardIndex, setWizardIndex] = useState(0);
  const [stateRates, setStateRates] = useState<Record<string, RateFormShape>>(
    {},
  );

  const [originalStateRates, setOriginalStateRates] = useState<
    Record<string, RateFormShape>
  >({});
  const [originalStateStatuses, setOriginalStateStatuses] = useState<
    Record<string, StateRateStatus>
  >({});
  const [isSubmitMode, setIsSubmitMode] = useState(false);
  const [submitModeItem, setSubmitModeItem] = useState<any>(null);
  const [modalMode, setModalMode] = useState<"request" | "update" | "draft">(
    "request",
  );

  // ----- Step 2: Review & Sign -----
  const [modalStep, setModalStep] = useState<"rates" | "sign">("rates");
  const [signatoryName, setSignatoryName] = useState("");
  const [autoName, setAutoName] = useState(""); // debounced name for auto-generate
  const [signatureMode, setSignatureMode] = useState<"draw" | "auto">("draw");
  const [drawnSignature, setDrawnSignature] = useState<string | null>(null);
  const [autoSignature, setAutoSignature] = useState<string | null>(null);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [modalScrollEnabled, setModalScrollEnabled] = useState(true);
  const [termsModalVisible, setTermsModalVisible] = useState(false);
  const signaturePadRef = useRef<any>(null);
  const modalScrollRef = useRef<ScrollView>(null);

  // Auto-generate always follows the (editable) name, which starts as the
  // logged-in user's name
  useEffect(() => {
    const t = setTimeout(() => setAutoName(signatoryName.trim()), 400);
    return () => clearTimeout(t);
  }, [signatoryName]);

  useEffect(() => {
    setAutoSignature(null);
  }, [autoName]);

  const finalSignature =
    signatureMode === "draw" ? drawnSignature : autoSignature;
  const canSubmitSigned =
    agreeTerms && !!signatoryName.trim() && !!finalSignature;

  const resetSignState = () => {
    setModalStep("rates");
    setSignatoryName("");
    setAutoName("");
    setSignatureMode("draw");
    setDrawnSignature(null);
    setAutoSignature(null);
    setAgreeTerms(false);
    setIsDrawing(false);
    setModalScrollEnabled(true);
    setTermsModalVisible(false);
  };

  /** Name of the logged-in user (used to pre-fill the signatory + auto signature) */
  const getLoggedInName = async (): Promise<string> => {
    const join = (o: any) =>
      [o?.first_name, o?.last_name].filter(Boolean).join(" ");
    try {
      const userStr = await AsyncStorage.getItem("user");
      const u = userStr ? JSON.parse(userStr) : null;
      const full =
        u?.name || join(u) || userProfile?.name || join(userProfile) || "";
      return String(full).trim();
    } catch {
      return String(userProfile?.name || join(userProfile) || "").trim();
    }
  };

  const fetchRates = useCallback(async () => {
    try {
      const userStr = await AsyncStorage.getItem("user");
      if (!userStr) throw new Error("User not found");

      const user = JSON.parse(userStr);
      const uid = user?.id;
      if (!uid) throw new Error("User ID not found");

      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) throw new Error("No token");

      setUserId(uid);
      setAuthToken(token);

      const profileRes = await axios.get(`${BASE_URL}/user-edit/${uid}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      setUserProfile(profileRes.data?.data);

      const res = await axios.get(`${BASE_URL}/get-contractor-rates/${uid}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const list = res.data?.data;
      const rates = Array.isArray(list) ? list : [];
      setRatesList(rates);
      return { uid, token };
    } catch (err: any) {
      console.error("get-contractor-rates error:", err);
      Toast.show({
        type: "error",
        text1: "Failed to load rates",
        text2: err?.response?.data?.message || err.message,
        position: "top",
      });
      setRatesList([]);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(
    async (overrideUid?: number | string, overrideToken?: string) => {
      try {
        setHistoryLoading(true);

        let uid = overrideUid || userId;
        let token = overrideToken || authToken;

        if (!uid || !token) {
          const userStr = await AsyncStorage.getItem("user");
          const t = await AsyncStorage.getItem("@auth_token");

          if (userStr) uid = JSON.parse(userStr)?.id;
          token = t;

          if (uid) setUserId(uid);
          if (token) setAuthToken(token);
        }

        if (!uid || !token) throw new Error("Authentication error");

        const headers = {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        };

        const res = await axios.get(`${BASE_URL}/charge-rate-requests`, {
          params: { user_id: uid },
          headers,
        });

        const list = res.data?.data;
        const merged = Array.isArray(list) ? list : [];

        // Newest first
        merged.sort((a: any, b: any) => {
          const da = new Date(
            a.created_at || a.submitted_at || a.date || 0,
          ).getTime();
          const db = new Date(
            b.created_at || b.submitted_at || b.date || 0,
          ).getTime();
          return db - da;
        });

        setHistoryList(merged);
      } catch (err: any) {
        console.error("charge-rate-requests error:", err);
        Toast.show({
          type: "error",
          text1: "Failed to load request history",
          text2: err?.response?.data?.message || err.message,
          position: "top",
        });
        setHistoryList([]);
      } finally {
        setHistoryLoading(false);
      }
    },
    [userId, authToken],
  );

  useEffect(() => {
    (async () => {
      const res = await fetchRates();
      if (res?.uid) {
        const key = getFinishedKey(res.uid);
        if (key) {
          const finishedFlag = await AsyncStorage.getItem(key);
          if (finishedFlag === "true") {
            setFinishedThisSession(true);
          }
        }
      }

      finishedHydratedRef.current = true;

      if (res) {
        fetchHistory(res.uid, res.token);
      } else {
        fetchHistory();
      }
    })();
  }, []);

  const handleTopTabPress = (tab: TopTab) => {
    setTopTab(tab);
    if (tab === "history") {
      fetchHistory();
    }
  };

  useEffect(() => {
    if (!finishedHydratedRef.current || !userId) return;

    const key = getFinishedKey(userId);
    if (!key) return;

    AsyncStorage.setItem(key, finishedThisSession ? "true" : "false");
  }, [finishedThisSession, userId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([fetchRates(), fetchHistory()]);
    } finally {
      setRefreshing(false);
    }
  }, [fetchRates, fetchHistory]);

  const formatMoney = (val: any) => {
    if (val === undefined || val === null || val === "") return "—";
    const num = parseFloat(String(val));
    if (isNaN(num)) return "—";
    return `$${num.toFixed(2)}`;
  };

  const getStateLabel = (code: string) => {
    if (!code) return "—";
    const key = code.toLowerCase().trim();
    return STATE_FULL_NAME[key] || key.toUpperCase();
  };

  const formatDate = (value: any) => {
    if (!value) return "—";
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString("en-AU", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const buildRowsForRate = (rate: any): RateRow[] => {
    if (!rate) return [];
    return [
      {
        label: "Mon–Fri Day",
        time: "06:00 – 18:00",
        metro: rate.def_metro_mon_to_fri_day_rate,
        regional: rate.def_reg_mon_to_fri_day_rate,
      },
      {
        label: "Mon–Fri Night",
        time: "18:00 – 06:00",
        metro: rate.def_metro_mon_to_fri_night_rate,
        regional: rate.def_reg_mon_to_fri_night_rate,
      },
      {
        label: "Saturday",
        time: "All day",
        metro: rate.def_metro_sat_day_rate,
        regional: rate.def_reg_sat_day_rate,
      },
      {
        label: "Sunday",
        time: "All day",
        metro: rate.def_metro_sun_day_rate,
        regional: rate.def_reg_sun_day_rate,
      },
      {
        label: "Public Holiday",
        time: "All day",
        metro: rate.def_metro_pub_holi_day_rate,
        regional: rate.def_reg_pub_holi_day_rate,
      },
    ];
  };

  const sortedRatesList = useMemo(
    () =>
      [...ratesList].sort((a, b) =>
        getStateLabel(String(a.state || "")).localeCompare(
          getStateLabel(String(b.state || "")),
        ),
      ),
    [ratesList],
  );

  const getAllowedStateCodes = (): string[] => {
    if (!userProfile) return [];

    if (userProfile.states_allowed) {
      try {
        const parsed = JSON.parse(userProfile.states_allowed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .map((code: string) => String(code).toLowerCase().trim())
            .filter(Boolean);
        }
      } catch {
        const code = String(userProfile.states_allowed).toLowerCase().trim();
        if (code) return [code];
      }
    }

    if (userProfile.state) {
      const code = String(userProfile.state).toLowerCase().trim();
      if (code) return [code];
    }

    return [];
  };

  const getActiveRateForState = useCallback(
    (code: string) =>
      ratesList.find(
        (r) => String(r.state || "").toLowerCase() === code.toLowerCase(),
      ),
    [ratesList],
  );

  const hasRatesForState = useCallback(
    (code: string) => !!getActiveRateForState(code),
    [getActiveRateForState],
  );

  // Most recent history record for a state (drafts / pending / rejected)
  const getLatestHistoryForState = useCallback(
    (code: string) =>
      historyList.find(
        (r) => String(r.state || "").toLowerCase() === code.toLowerCase(),
      ),
    [historyList],
  );

  const getStateRateStatus = useCallback(
    (code: string): StateRateStatus => {
      const activeRate = getActiveRateForState(code);
      if (!activeRate) {
        const latest = getLatestHistoryForState(code);
        if (!latest) return "missing";
        if (Number(latest.is_submitted) === 0) return "draft";
        const s = String(latest.status || "pending").toLowerCase();
        if (s === "rejected") return "rejected";
        return "pending";
      }

      return "active";
    },
    [ratesList, getLatestHistoryForState, getActiveRateForState],
  );
  const allowedCodesForBadge = getAllowedStateCodes();

  const attentionStates = allowedCodesForBadge.filter(
    (c) => getStateRateStatus(c) !== "active",
  );
  const missingStatesCount = attentionStates.length;
  const allStatesComplete =
    allowedCodesForBadge.length > 0 && missingStatesCount === 0;

  const STATUS_TAB_ORDER: Record<StateRateStatus, number> = {
    missing: 0,
    draft: 1,
    pending: 2,
    rejected: 3,
    active: 4,
  };
  const sortedStateTabs = useMemo(
    () =>
      [...allowedCodesForBadge].sort((a, b) => {
        const orderA = STATUS_TAB_ORDER[getStateRateStatus(a)] ?? 99;
        const orderB = STATUS_TAB_ORDER[getStateRateStatus(b)] ?? 99;
        if (orderA !== orderB) return orderA - orderB;
        return getStateLabel(a).localeCompare(getStateLabel(b));
      }),
    [allowedCodesForBadge.join(","), ratesList, historyList],
  );

  const missingStates = useMemo(
    () =>
      allowedCodesForBadge.filter((c) => getStateRateStatus(c) === "missing"),
    [allowedCodesForBadge.join(","), ratesList, historyList],
  );

  const hasMissingRates = missingStates.length > 0;

  const STATUS_BADGE_META: Record<
    StateRateStatus,
    { label: string; color: string; bg: string }
  > = {
    missing: { label: "Missing", color: "#fff", bg: COLORS.danger },
    draft: { label: "Draft", color: "#fff", bg: COLORS.textMuted },
    pending: { label: "Pending", color: "#fff", bg: COLORS.warning },
    rejected: { label: "Rejected", color: "#fff", bg: COLORS.danger },
    active: { label: "Active", color: "#fff", bg: COLORS.success },
  };

  useEffect(() => {
    if (allowedCodesForBadge.length === 0) {
      if (selectedStateTab !== null) setSelectedStateTab(null);
      return;
    }
    const stillValid =
      !!selectedStateTab && allowedCodesForBadge.includes(selectedStateTab);
    if (!stillValid) {
      const firstMissing = sortedStateTabs.find(
        (c) => getStateRateStatus(c) === "missing",
      );
      setSelectedStateTab(
        firstMissing ||
          attentionStates[0] ||
          sortedStateTabs[0] ||
          allowedCodesForBadge[0],
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    allowedCodesForBadge.join(","),
    attentionStates.join(","),
    sortedStateTabs.join(","),
  ]);

  const buildInitialRatesForCodes = (
    codes: string[],
  ): Record<string, RateFormShape> => {
    const initial: Record<string, RateFormShape> = {};
    codes.forEach((code) => {
      // 1) Prefer active/approved rate
      const active = getActiveRateForState(code);
      if (active) {
        initial[code] = mapRecordToRateForm(active);
        return;
      }
      const latest = getLatestHistoryForState(code);
      if (latest) {
        initial[code] = mapRecordToRateForm(latest);
        return;
      }
      initial[code] = emptyRateForm();
    });
    return initial;
  };

  const openRequestModal = () => {
    const codes = getAllowedStateCodes();
    if (codes.length === 0) {
      Toast.show({
        type: "error",
        text1: "No state assigned",
        text2: "Contact your admin to assign a state before requesting rates.",
        position: "top",
      });
      return;
    }

    const order = codes;

    const initial = buildInitialRatesForCodes(order);
    order.forEach((code) => {
      if (getStateRateStatus(code) === "missing") {
        initial[code] = emptyRateForm();
      }
    });

    const statuses: Record<string, StateRateStatus> = {};
    order.forEach((code) => {
      statuses[code] = getStateRateStatus(code);
    });

    setStateRates(initial);
    setOriginalStateRates(cloneRatesMap(initial));
    setOriginalStateStatuses(statuses);
    setWizardStates(order);

    const firstAttentionIndex = order.findIndex(
      (c) => statuses[c] !== "active",
    );
    setWizardIndex(firstAttentionIndex >= 0 ? firstAttentionIndex : 0);

    setAdminNotes("");
    setModalMode("request");
    setModalVisible(true);
  };

  const openSingleStateModal = (code: string, clearRates = false) => {
    const normalized = code.toLowerCase();

    if (!clearRates && getStateRateStatus(normalized) === "missing") {
      clearRates = true;
    }

    const status = getStateRateStatus(normalized);
    const isDraft = status === "draft";
    const allCodes = getAllowedStateCodes();
    const statesToEdit = allCodes.includes(normalized)
      ? [normalized, ...allCodes.filter((c) => c !== normalized)]
      : [normalized, ...allCodes];

    const initial = buildInitialRatesForCodes(statesToEdit);
    if (clearRates) {
      initial[normalized] = emptyRateForm();
    }

    const statuses: Record<string, StateRateStatus> = {};
    statesToEdit.forEach((c) => {
      statuses[c] = getStateRateStatus(c);
    });

    setStateRates(initial);
    setOriginalStateRates(cloneRatesMap(initial));
    setOriginalStateStatuses(statuses);
    setWizardStates(statesToEdit);
    setWizardIndex(0);

    setAdminNotes("");
    setModalMode(isDraft ? "draft" : "update");
    setIsSubmitMode(false);
    setSubmitModeItem(null);
    setModalVisible(true);
  };

  const openResubmitModal = (item: any) => {
    const code = String(item?.state || "").toLowerCase();
    if (!code) return;
    openSingleStateModal(code, false);
  };
  const openSubmitModal = (item: any) => {
    const clickedCode = String(item?.state || "").toLowerCase();
    if (!clickedCode) return;
    const allDraftStates = historyList
      .filter((h) => Number(h.is_submitted) === 0)
      .map((h) => String(h.state || "").toLowerCase())
      .filter(Boolean);
    const uniqueDraftStates = [...new Set(allDraftStates)];
    const statesToEdit = uniqueDraftStates.includes(clickedCode)
      ? [clickedCode, ...uniqueDraftStates.filter((c) => c !== clickedCode)]
      : [clickedCode, ...uniqueDraftStates];

    const initial: Record<string, RateFormShape> = {};
    statesToEdit.forEach((code) => {
      const historyItem =
        historyList.find(
          (h) =>
            String(h.state || "").toLowerCase() === code &&
            Number(h.is_submitted) === 0,
        ) || item;

      initial[code] = mapRecordToRateForm(historyItem);
    });

    const statuses: Record<string, StateRateStatus> = {};
    statesToEdit.forEach((code) => {
      statuses[code] = "draft";
    });

    setStateRates(initial);
    setOriginalStateRates(cloneRatesMap(initial));
    setOriginalStateStatuses(statuses);
    setWizardStates(statesToEdit);
    setWizardIndex(0);
    setAdminNotes(
      item?.review_note ||
        item?.notes ||
        item?.admin_note ||
        item?.admin_notes ||
        "",
    );

    setIsSubmitMode(true);
    setSubmitModeItem(item);
    setModalVisible(true);
  };

  const activeWizardState = wizardStates[wizardIndex] || "";
  const isLastWizardState = wizardIndex === wizardStates.length - 1;
  const activeRates = stateRates[activeWizardState] || emptyRateForm();
  const activeStateComplete = isRateFormComplete(activeRates);

  // Update Rates: Review & Sign stays disabled until at least one rate differs
  // from the rates the modal opened with
  const hasRateChanges = wizardStates.some(
    (code) =>
      !areRatesEqual(
        originalStateRates[code] || emptyRateForm(),
        stateRates[code] || emptyRateForm(),
      ),
  );
  const reviewBlockedNoChange = modalMode === "update" && !hasRateChanges;

  const updateStateField = (field: RateFieldKey, value: string) => {
    if (!activeWizardState) return;
    setStateRates((prev) => ({
      ...prev,
      [activeWizardState]: {
        ...(prev[activeWizardState] || emptyRateForm()),
        [field]: value,
      },
    }));
  };

  const goToWizardState = (index: number) => {
    if (index > wizardIndex) return;
    setWizardIndex(index);
  };

  const handleNextState = () => {
    if (!activeStateComplete) return;
    setWizardIndex((i) => Math.min(i + 1, wizardStates.length - 1));
  };

  const handleCloseModal = () => {
    resetSignState();
    setModalVisible(false);
    setIsSubmitMode(false);
    setSubmitModeItem(null);
    setOriginalStateRates({});
    setOriginalStateStatuses({});
    setModalMode("request");
  };

  const getChangedWizardStates = () =>
    wizardStates.filter((code) => {
      const wasApproved = originalStateStatuses[code] === "active";
      if (!wasApproved) return true;
      const original = originalStateRates[code] || emptyRateForm();
      const current = stateRates[code] || emptyRateForm();
      return !areRatesEqual(original, current);
    });

  /** "Review & Sign" → validates the rates and opens step 2 */
  const handleReviewAndSign = async () => {
    if (reviewBlockedNoChange) return;
    if (wizardStates.length === 0) {
      Toast.show({
        type: "error",
        text1: "No state selected",
        text2: "Select at least one state to continue.",
        position: "top",
      });
      return;
    }
    const changed = getChangedWizardStates();
    if (changed.length === 0) {
      Toast.show({
        type: "error",
        text1: "No changes to save",
        text2: "Update at least one state's rates before continuing.",
        position: "top",
      });
      return;
    }
    const allComplete = changed.every((code) =>
      isRateFormComplete(stateRates[code] || emptyRateForm()),
    );
    if (!allComplete) {
      Toast.show({
        type: "error",
        text1: "Incomplete information",
        text2: "Please complete every field for each updated state first.",
        position: "top",
      });
      return;
    }

    if (!signatoryName.trim()) {
      setSignatoryName(await getLoggedInName());
    }
    setModalStep("sign");
    setTimeout(
      () => modalScrollRef.current?.scrollTo({ y: 0, animated: false }),
      50,
    );
  };

  const submitRatesRequest = async (isSubmitted: 0 | 1) => {
    if (wizardStates.length === 0) {
      Toast.show({
        type: "error",
        text1: "No state selected",
        text2: "Select at least one state to continue.",
        position: "top",
      });
      return;
    }

    const changedStates = getChangedWizardStates();

    if (changedStates.length === 0) {
      Toast.show({
        type: "error",
        text1: "No changes to save",
        text2: "Update at least one state's rates before continuing.",
        position: "top",
      });
      return;
    }

    const allComplete = changedStates.every((code) =>
      isRateFormComplete(stateRates[code] || emptyRateForm()),
    );
    if (isSubmitted === 1 && !allComplete) {
      Toast.show({
        type: "error",
        text1: "Incomplete information",
        text2:
          "Please complete every field for each updated state before submitting.",
        position: "top",
      });
      return;
    }

    if (isSubmitted === 1) {
      if (!signatoryName.trim()) {
        Toast.show({
          type: "error",
          text1: "Full legal name required",
          text2: "Enter the signatory's full legal name.",
          position: "top",
        });
        return;
      }
      if (!finalSignature) {
        Toast.show({
          type: "error",
          text1: "Signature required",
          text2: "Please draw or auto-generate your signature.",
          position: "top",
        });
        return;
      }
      if (!agreeTerms) {
        Toast.show({
          type: "error",
          text1: "Terms not accepted",
          text2: "Please accept the Terms & Conditions to submit.",
          position: "top",
        });
        return;
      }
    }

    const setBusy = isSubmitted === 1 ? setSubmitting : setSavingExit;

    try {
      setBusy(true);

      const token = authToken || (await AsyncStorage.getItem("@auth_token"));
      const userStr = await AsyncStorage.getItem("user");

      if (!userStr || !token) throw new Error("Authentication error");

      const user = JSON.parse(userStr);

      const toNum = (v: string) => {
        const n = parseFloat(v);
        return isNaN(n) ? 0 : n;
      };
      const nowIso = new Date().toISOString();
      // Acknowledgement + signature fields (only when submitting for review)
      const signing =
        isSubmitted === 1
          ? {
              is_acknowledged: 1,
              agree_terms: 1,
              acknowledged_at: nowIso,
              signed_at: nowIso,
              signature_name: signatoryName.trim(),
              signature: finalSignature,
              signature_image: finalSignature,
            }
          : {};

      const rates = changedStates.map((stateCode) => {
        const r = stateRates[stateCode] || emptyRateForm();
        const base: Record<string, any> = {
          title: `${getStateLabel(stateCode)} My Charge Rates`,
          state: stateCode,
          def_metro_mon_to_fri_day_rate: toNum(r.metro_mon_fri_day),
          def_reg_mon_to_fri_day_rate: toNum(r.reg_mon_fri_day),
          def_metro_mon_to_fri_night_rate: toNum(r.metro_mon_fri_night),
          def_reg_mon_to_fri_night_rate: toNum(r.reg_mon_fri_night),
          def_metro_sat_day_rate: toNum(r.metro_sat),
          def_reg_sat_day_rate: toNum(r.reg_sat),
          def_metro_sat_night_rate: toNum(r.metro_sat),
          def_reg_sat_night_rate: toNum(r.reg_sat),
          def_metro_sun_day_rate: toNum(r.metro_sun),
          def_reg_sun_day_rate: toNum(r.reg_sun),
          def_metro_sun_night_rate: toNum(r.metro_sun),
          def_reg_sun_night_rate: toNum(r.reg_sun),
          def_metro_pub_holi_day_rate: toNum(r.metro_pub),
          def_reg_pub_holi_day_rate: toNum(r.reg_pub),
          def_metro_pub_holi_night_rate: toNum(r.metro_pub),
          def_reg_pub_holi_night_rate: toNum(r.reg_pub),
        };
        if (isSubmitted !== 1) return base;

        // Same values without the "def_" prefix, as the web app sends them
        const plain: Record<string, any> = {};
        Object.keys(base).forEach((k) => {
          if (k.startsWith("def_")) plain[k.slice(4)] = base[k];
        });
        return {
          ...base,
          ...plain,
          is_submitted: 1,
          user_id: user?.id,
          contractor_id: user?.id,
          notes: adminNotes,
          reason: adminNotes,
          ...signing,
        };
      });

      const payload = {
        user_id: user?.id,
        ...(isSubmitted === 1 ? { contractor_id: user?.id } : {}),
        rates,
        notes: adminNotes,
        ...(isSubmitted === 1 ? { reason: adminNotes } : {}),
        is_submitted: isSubmitted,
        ...signing,
      };

      await axios.post(`${BASE_URL}/request-charge-rate`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });

      if (isSubmitted === 1) {
        Toast.show({
          type: "success",
          text1: "Request Submitted",
          text2: "Your rate update request has been sent for admin review.",
          position: "top",
        });
      } else {
        Toast.show({
          type: "info",
          text1: "Progress saved",
          text2:
            "Your draft has been saved. Reopen this screen anytime to finish and submit.",
          position: "top",
        });
      }

      const closedWizardStates = wizardStates;

      resetSignState();
      setModalVisible(false);
      setStateRates({});
      setOriginalStateRates({});
      setOriginalStateStatuses({});
      setWizardStates([]);
      setWizardIndex(0);
      setAdminNotes("");
      setIsSubmitMode(false);
      setSubmitModeItem(null);
      await Promise.all([fetchRates(), fetchHistory()]);
      if (closedWizardStates.length === 1) {
        setSelectedStateTab(closedWizardStates[0]);
      }
      if (isSubmitted === 1) {
        setTopTab("history");
      } else {
        setTopTab("active");
      }
    } catch (err: any) {
      const apiMessage =
        err?.response?.data?.message ||
        err?.response?.data?.errors?.state?.[0] ||
        err?.response?.data?.errors?.rates?.[0] ||
        err?.message ||
        "Something went wrong";

      Toast.show({
        type: "error",
        text1: isSubmitted === 1 ? "Submission Failed" : "Save Failed",
        text2: apiMessage,
        position: "top",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAndExit = () => submitRatesRequest(0);
  const handleRequestSubmit = () => submitRatesRequest(1);
  const handleBackPress = () => {
    navigation.dispatch(
      CommonActions.navigate({
        name: "MainTabs",
        params: { screen: "Profile" },
      }),
    );
  };

  const wasCompleteRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (loading || historyLoading) {
      setShowFinishCTA(false);
      return;
    }

    // Already active → never show Finish CTA
    const isUserActive =
      userProfile?.is_active === true || userProfile?.is_active === 1;

    if (isUserActive) {
      setShowFinishCTA(false);
      wasCompleteRef.current = true;
      return;
    }

    const hasAllowedStates = allowedCodesForBadge.length > 0;
    const hasRateRecords = ratesList.length > 0;
    const ratesFullyComplete =
      hasAllowedStates && hasRateRecords && allStatesComplete;

    if (!ratesFullyComplete) {
      setShowFinishCTA(false);
      wasCompleteRef.current = false;
      completeToastShownRef.current = false;
      if (finishedThisSession) {
        setFinishedThisSession(false);
      }
      return;
    }

    if (finishedThisSession) {
      setShowFinishCTA(false);
      wasCompleteRef.current = true;
      return;
    }

    setShowFinishCTA(true);

    if (wasCompleteRef.current === false && !completeToastShownRef.current) {
      completeToastShownRef.current = true;
      setTopTab("active");
      Toast.show({
        type: "info",
        text1: "Rates complete",
        text2: "Please click on Finish to activate your profile.",
        position: "top",
        visibilityTime: 5000,
      });
    }

    wasCompleteRef.current = true;
  }, [
    loading,
    historyLoading,
    allStatesComplete,
    allowedCodesForBadge.length,
    ratesList.length,
    finishedThisSession,
    userProfile?.is_active, // ← added dependency
  ]);

  const handleFinishPress = () => {
    setFinishedThisSession(true); // triggers persist after hydration
    setShowFinishCTA(false);
    navigation.dispatch(
      CommonActions.navigate({
        name: "MainTabs",
        params: { screen: "Profile" },
      }),
    );
  };

  const openViewModal = (item: any) => {
    setViewModalData(item);
    setViewModalVisible(true);
  };

  const getDisplayStatus = (item: any): StateRateStatus => {
    if (Number(item?.is_submitted) === 0) return "draft";
    const s = String(item?.status || "pending").toLowerCase();
    if (s === "approved") return "active";
    if (s === "rejected") return "rejected";
    return "pending";
  };

  const statusPillColors = (status: StateRateStatus) => {
    if (status === "active")
      return { color: COLORS.success, bg: COLORS.successBg };
    if (status === "rejected")
      return { color: COLORS.danger, bg: COLORS.dangerBg };
    if (status === "draft")
      return { color: COLORS.textMuted, bg: COLORS.cardAlt };
    return { color: COLORS.warning, bg: COLORS.warningBg };
  };

  const statusIcon = (status: StateRateStatus) => {
    if (status === "active") return CheckCircle2;
    if (status === "rejected") return XCircle;
    if (status === "draft") return Save;
    return Clock;
  };

  const statusLabel = (status: StateRateStatus) => {
    if (status === "active") return "Approved";
    if (status === "rejected") return "Rejected";
    if (status === "draft") return "Draft";
    return "Pending";
  };

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={COLORS.primary}
      colors={[COLORS.primary]}
    />
  );

  const requestButtonLabel =
    missingStatesCount > 0 ? "Request Rates" : "Update Rates";

  const renderSelectedStateCard = () => {
    if (!selectedStateTab) return null;

    const status = getStateRateStatus(selectedStateTab);
    const stateLabel = getStateLabel(selectedStateTab);
    if (status === "active") {
      const rate = getActiveRateForState(selectedStateTab);
      if (!rate) {
        return renderMissingCard(selectedStateTab, stateLabel);
      }
      const rows = buildRowsForRate(rate);
      return (
        <View style={styles.tableCard}>
          <View style={styles.tableHeader}>
            <View style={styles.tableHeaderLeft}>
              <View style={styles.clockIcon}>
                <Clock size={18} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tableTitle}>{stateLabel} Rates</Text>
                <Text style={styles.tableSub}>Approved charge rates</Text>
              </View>
              <View
                style={[styles.stateStatusPill, styles.stateStatusPillActive]}
              >
                <Text
                  style={[
                    styles.stateStatusPillText,
                    { color: COLORS.success },
                  ]}
                >
                  Active
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.colHeader}>
            <Text style={[styles.colHeaderText, { flex: 1.4 }]}>Time Slot</Text>
            <Text
              style={[styles.colHeaderText, { width: 90, textAlign: "right" }]}
            >
              Metro
            </Text>
            <Text
              style={[styles.colHeaderText, { width: 90, textAlign: "right" }]}
            >
              Regional
            </Text>
          </View>

          {rows.map((row, idx, arr) => (
            <View
              key={row.label}
              style={[
                styles.rateRow,
                idx % 2 === 1 && styles.rateRowAlt,
                idx === arr.length - 1 && { borderBottomWidth: 0 },
              ]}
            >
              <View style={{ flex: 1.4 }}>
                <Text style={styles.rateLabel}>{row.label}</Text>
                <Text style={styles.rateTime}>{row.time}</Text>
              </View>
              <Text style={[styles.rateValue, { width: 90 }]}>
                {formatMoney(row.metro)}
              </Text>
              <Text
                style={[styles.rateValue, { width: 90, color: COLORS.info }]}
              >
                {formatMoney(row.regional)}
              </Text>
            </View>
          ))}

          <TouchableOpacity
            style={styles.updateRatesBtn}
            onPress={() => openSingleStateModal(selectedStateTab)}
            activeOpacity={0.85}
          >
            <Pencil size={14} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.updateRatesBtnText}>Update Rates</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (status === "draft" || status === "pending" || status === "rejected") {
      const record = getLatestHistoryForState(selectedStateTab);
      const rows = buildRowsForRate(record);
      const hasRateValues = rows.some(
        (row) =>
          isFieldFilled(String(row.metro ?? "")) ||
          isFieldFilled(String(row.regional ?? "")),
      );

      const meta =
        status === "rejected"
          ? { label: "Rejected", color: COLORS.danger, bg: COLORS.dangerBg }
          : status === "pending"
          ? { label: "Pending", color: COLORS.warning, bg: COLORS.warningBg }
          : { label: "Draft", color: COLORS.textMuted, bg: COLORS.cardAlt };

      const noteText =
        status === "rejected"
          ? "This request was rejected by the admin team. Please review and resubmit."
          : status === "pending"
          ? "Your request is currently awaiting review by the admin team."
          : "You have an unsubmitted draft. Continue editing to submit it for review.";

      return (
        <View style={styles.tableCard}>
          <View style={styles.tableHeader}>
            <View style={styles.tableHeaderLeft}>
              <View style={[styles.clockIcon, { backgroundColor: meta.bg }]}>
                <Clock size={18} color={meta.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tableTitle}>{stateLabel} Rates</Text>
                <Text style={styles.tableSub}>
                  Rates added but not approved yet
                </Text>
              </View>
              <View
                style={[styles.stateStatusPill, { backgroundColor: meta.bg }]}
              >
                <Text
                  style={[styles.stateStatusPillText, { color: meta.color }]}
                >
                  {meta.label}
                </Text>
              </View>
            </View>
          </View>

          {hasRateValues && (
            <>
              <View style={styles.colHeader}>
                <Text style={[styles.colHeaderText, { flex: 1.4 }]}>
                  Time Slot
                </Text>
                <Text
                  style={[
                    styles.colHeaderText,
                    { width: 90, textAlign: "right" },
                  ]}
                >
                  Metro
                </Text>
                <Text
                  style={[
                    styles.colHeaderText,
                    { width: 90, textAlign: "right" },
                  ]}
                >
                  Regional
                </Text>
              </View>

              {rows.map((row, idx, arr) => (
                <View
                  key={row.label}
                  style={[
                    styles.rateRow,
                    idx % 2 === 1 && styles.rateRowAlt,
                    idx === arr.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={{ flex: 1.4 }}>
                    <Text style={styles.rateLabel}>{row.label}</Text>
                    <Text style={styles.rateTime}>{row.time}</Text>
                  </View>
                  <Text style={[styles.rateValue, { width: 90 }]}>
                    {formatMoney(row.metro)}
                  </Text>
                  <Text
                    style={[
                      styles.rateValue,
                      { width: 90, color: COLORS.info },
                    ]}
                  >
                    {formatMoney(row.regional)}
                  </Text>
                </View>
              ))}
            </>
          )}

          <View style={styles.stateCardPendingNote}>
            <Clock
              size={14}
              color={COLORS.textSecondary}
              style={{ marginRight: 6 }}
            />
            <Text style={styles.stateCardPendingNoteText}>{noteText}</Text>
          </View>

          {(status === "draft" || status === "rejected") && (
            <View style={styles.stateCardActionRow}>
              <TouchableOpacity
                style={styles.stateCardActionBtn}
                onPress={() =>
                  status === "draft"
                    ? openSingleStateModal(selectedStateTab)
                    : openResubmitModal(record)
                }
                activeOpacity={0.85}
              >
                {status === "draft" ? (
                  <Pencil size={15} color="#fff" style={{ marginRight: 8 }} />
                ) : (
                  <RotateCcw
                    size={15}
                    color="#fff"
                    style={{ marginRight: 8 }}
                  />
                )}
                <Text style={styles.stateCardActionBtnText}>
                  {status === "draft" ? "Continue Draft" : "Resubmit"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      );
    }

    // Truly missing — no rate has ever been entered for this state.
    return renderMissingCard(selectedStateTab, stateLabel);
  };

  const renderMissingCard = (stateCode: string, stateLabel: string) => {
    return (
      <View style={styles.emptyStateCardInline}>
        <View style={styles.emptyIconWrap}>
          <FolderOpen size={36} color={COLORS.textMuted} />
        </View>
        <Text style={styles.emptyTitle}>No Rates Assigned</Text>
        <Text style={styles.emptyDescription}>
          You currently do not have any active rates assigned for {stateLabel}.
          Please submit a request.
        </Text>
        <TouchableOpacity
          style={styles.emptyRequestButton}
          onPress={() => openRequestModal()}
          activeOpacity={0.85}
        >
          <Send size={15} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.emptyRequestButtonText}>Request Rate Update</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* ───────────────── Header ───────────────── */}
      <LinearGradient
        colors={[COLORS.heroBg1, COLORS.heroBg2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.heroInner}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              onPress={handleBackPress}
              style={styles.backBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <ChevronLeft size={16} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>My Charge Rates</Text>
          </View>

          <Text style={styles.headerSub}>
            View your approved charge rates by state, including metro and
            regional rates.
          </Text>

          <View style={styles.topTabsRow}>
            <TouchableOpacity
              style={[
                styles.topTabBtn,
                topTab === "active" && styles.topTabBtnActive,
              ]}
              onPress={() => handleTopTabPress("active")}
              activeOpacity={0.85}
            >
              <Zap
                size={13}
                color={
                  topTab === "active" ? COLORS.primary : COLORS.textSecondary
                }
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.topTabBtnText,
                  topTab === "active" && styles.topTabBtnTextActive,
                ]}
              >
                Active Rates
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.topTabBtn,
                topTab === "history" && styles.topTabBtnActive,
              ]}
              onPress={() => handleTopTabPress("history")}
              activeOpacity={0.85}
            >
              <HistoryIcon
                size={13}
                color={
                  topTab === "history" ? COLORS.primary : COLORS.textSecondary
                }
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.topTabBtnText,
                  topTab === "history" && styles.topTabBtnTextActive,
                ]}
              >
                Archived History
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* ───────────────── Body ───────────────── */}
      {loading || historyLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading rates...</Text>
        </View>
      ) : (
        <>
          {/* Missing rates alert */}
          {hasMissingRates && topTab === "active" && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                marginHorizontal: 16,
                marginTop: 14,
                backgroundColor: COLORS.dangerBg,
                borderWidth: 1,
                borderColor: COLORS.dangerBorder,
                borderRadius: 14,
                paddingVertical: 12,
                paddingHorizontal: 14,
                gap: 10,
              }}
            >
              <AlertCircle
                size={18}
                color={COLORS.danger}
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: COLORS.text,
                    marginBottom: 2,
                  }}
                >
                  {missingStates.length === 1
                    ? "1 state has no rates"
                    : `${missingStates.length} states have no rates`}
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    color: COLORS.textSecondary,
                    lineHeight: 17,
                  }}
                >
                  {missingStates.map((c) => getStateLabel(c)).join(", ")} —
                  please fill the rates for{" "}
                  {missingStates.length === 1 ? "this state" : "these states"}.
                </Text>
              </View>
            </View>
          )}

          {/* State chips */}
          {topTab === "active" && allowedCodesForBadge.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.stateChipsRow}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
            >
              {sortedStateTabs.map((code) => {
                const status = getStateRateStatus(code);
                const isSelected = code === selectedStateTab;
                const meta = STATUS_BADGE_META[status];
                const isActiveStatus = status === "active";
                return (
                  <View key={code} style={styles.stateChipWrapper}>
                    <TouchableOpacity
                      style={[
                        styles.stateChip,
                        isSelected && styles.stateChipSelected,
                      ]}
                      activeOpacity={0.85}
                      onPress={() => setSelectedStateTab(code)}
                    >
                      <MapPin
                        size={13}
                        color={
                          isSelected ? COLORS.primary : COLORS.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.stateChipText,
                          isSelected && styles.stateChipTextSelected,
                        ]}
                      >
                        {getStateLabel(code)}
                      </Text>
                    </TouchableOpacity>
                    {meta && (
                      <View
                        style={[
                          styles.stateChipBadgeAbsolute,
                          {
                            backgroundColor: meta.bg,
                            flexDirection: "row",
                            alignItems: "center",
                          },
                        ]}
                      >
                        {isActiveStatus ? (
                          <CheckCircle2
                            size={10}
                            color="#fff"
                            style={{ marginRight: 3 }}
                          />
                        ) : null}
                        <Text style={styles.stateChipBadgeText}>
                          {meta.label}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          )}

          {/* Finish CTA */}
          {showFinishCTA && topTab === "active" && (
            <View style={styles.completionBanner}>
              <View style={styles.completionBannerLeft}>
                <CheckCircle2 size={18} color={COLORS.success} />
                <Text style={styles.completionBannerText}>
                  All required charge rates are set. Click Finish to activate
                  your profile.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.finishBtn}
                onPress={handleFinishPress}
                activeOpacity={0.85}
              >
                <Text style={styles.finishBtnText}>Finish</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Main scroll content */}
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{ paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={COLORS.primary}
                colors={[COLORS.primary]}
              />
            }
          >
            {/* ══════════ Active Rates tab ══════════ */}
            {topTab === "active" && (
              <>
                {allowedCodesForBadge.length === 0 ? (
                  <View style={styles.emptyStateCardInline}>
                    <View style={styles.emptyIconWrap}>
                      <FolderOpen size={28} color={COLORS.textMuted} />
                    </View>
                    <Text style={styles.emptyTitle}>No states assigned</Text>
                    <Text style={styles.emptyDescription}>
                      Contact your admin to assign a state before requesting
                      rates.
                    </Text>
                  </View>
                ) : selectedStateTab ? (
                  (() => {
                    const status = getStateRateStatus(selectedStateTab);
                    const activeRate = getActiveRateForState(selectedStateTab);
                    const latest = getLatestHistoryForState(selectedStateTab);
                    const rows =
                      status === "active" && activeRate
                        ? buildRowsForRate(activeRate)
                        : latest
                        ? buildRowsForRate(latest)
                        : [];

                    if (status === "missing") {
                      return (
                        <View style={styles.emptyStateCardInline}>
                          <View style={styles.emptyIconWrap}>
                            <FolderOpen size={28} color={COLORS.textMuted} />
                          </View>
                          <Text style={styles.emptyTitle}>No rates yet</Text>
                          <Text style={styles.emptyDescription}>
                            {getStateLabel(selectedStateTab)} has no charge
                            rates. Please add them to continue.
                          </Text>
                          <TouchableOpacity
                            style={styles.emptyRequestButton}
                            onPress={() =>
                              openSingleStateModal(selectedStateTab, true)
                            }
                            activeOpacity={0.85}
                          >
                            <Send
                              size={15}
                              color="#fff"
                              style={{ marginRight: 8 }}
                            />
                            <Text style={styles.emptyRequestButtonText}>
                              Add Rates
                            </Text>
                          </TouchableOpacity>
                        </View>
                      );
                    }

                    return (
                      <View style={styles.tableCard}>
                        <View style={styles.tableHeader}>
                          <View style={styles.tableHeaderLeft}>
                            <View style={styles.clockIcon}>
                              <Clock size={18} color={COLORS.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.tableTitle}>
                                {getStateLabel(selectedStateTab)}
                              </Text>
                              <Text style={styles.tableSub}>
                                {status === "active"
                                  ? "Approved charge rates"
                                  : status === "draft"
                                  ? "Draft — not yet submitted"
                                  : status === "pending"
                                  ? "Pending admin review"
                                  : "Rejected — please resubmit"}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.stateStatusPill,
                                {
                                  backgroundColor:
                                    STATUS_BADGE_META[status]?.bg ||
                                    COLORS.textMuted,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.stateStatusPillText,
                                  { color: "#fff" },
                                ]}
                              >
                                {STATUS_BADGE_META[status]?.label || status}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.colHeader}>
                          <Text style={[styles.colHeaderText, { flex: 1.4 }]}>
                            TIME SLOT
                          </Text>
                          <Text
                            style={[
                              styles.colHeaderText,
                              { width: 90, textAlign: "right" },
                            ]}
                          >
                            METRO
                          </Text>
                          <Text
                            style={[
                              styles.colHeaderText,
                              { width: 90, textAlign: "right" },
                            ]}
                          >
                            REGIONAL
                          </Text>
                        </View>

                        {rows.map((row, idx) => (
                          <View
                            key={`${row.label}-${idx}`}
                            style={[
                              styles.rateRow,
                              idx % 2 === 1 && styles.rateRowAlt,
                            ]}
                          >
                            <View style={{ flex: 1.4 }}>
                              <Text style={styles.rateLabel}>{row.label}</Text>
                              <Text style={styles.rateTime}>{row.time}</Text>
                            </View>
                            <Text style={[styles.rateValue, { width: 90 }]}>
                              {formatMoney(row.metro)}
                            </Text>
                            <Text style={[styles.rateValue, { width: 90 }]}>
                              {formatMoney(row.regional)}
                            </Text>
                          </View>
                        ))}

                        {status === "active" && (
                          <TouchableOpacity
                            style={styles.updateRatesBtn}
                            onPress={() =>
                              openSingleStateModal(selectedStateTab, false)
                            }
                            activeOpacity={0.85}
                          >
                            <Pencil
                              size={15}
                              color="#fff"
                              style={{ marginRight: 8 }}
                            />
                            <Text style={styles.updateRatesBtnText}>
                              Update Rates
                            </Text>
                          </TouchableOpacity>
                        )}

                        {status === "draft" && latest && (
                          <View style={styles.stateCardActionRow}>
                            <TouchableOpacity
                              style={styles.stateCardActionBtn}
                              onPress={() => openSubmitModal(latest)}
                              activeOpacity={0.85}
                            >
                              <Send
                                size={15}
                                color="#fff"
                                style={{ marginRight: 8 }}
                              />
                              <Text style={styles.stateCardActionBtnText}>
                                Continue & Submit
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        {status === "rejected" && latest && (
                          <View style={styles.stateCardActionRow}>
                            <TouchableOpacity
                              style={styles.stateCardActionBtn}
                              onPress={() => openResubmitModal(latest)}
                              activeOpacity={0.85}
                            >
                              <RotateCcw
                                size={15}
                                color="#fff"
                                style={{ marginRight: 8 }}
                              />
                              <Text style={styles.stateCardActionBtnText}>
                                Resubmit
                              </Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        {status === "pending" && (
                          <View style={styles.stateCardPendingNote}>
                            <Clock
                              size={16}
                              color={COLORS.warning}
                              style={{ marginRight: 8 }}
                            />
                            <Text style={styles.stateCardPendingNoteText}>
                              Your rate request is under review by the admin
                              team.
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })()
                ) : null}
              </>
            )}

            {/* ══════════ History tab ══════════ */}
            {topTab === "history" && (
              <>
                {historyList.length === 0 ? (
                  <View style={styles.emptyStateCardInline}>
                    <View style={styles.emptyIconWrap}>
                      <HistoryIcon size={28} color={COLORS.textMuted} />
                    </View>
                    <Text style={styles.emptyTitle}>No history yet</Text>
                    <Text style={styles.emptyDescription}>
                      Rate requests you submit will appear here.
                    </Text>
                  </View>
                ) : (
                  historyList.map((item, index) => {
                    const status = getDisplayStatus(item);
                    const pill = statusPillColors(status);
                    const Icon = statusIcon(status);
                    return (
                      <View
                        key={item.id || `${item.state}-${index}`}
                        style={styles.historyRowCard}
                      >
                        <View style={styles.historyRowTop}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.historyRowState}>
                              {getStateLabel(String(item.state || ""))}
                            </Text>
                            <Text style={styles.historyRowDate}>
                              {formatDate(
                                item.created_at ||
                                  item.submitted_at ||
                                  item.date,
                              )}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.stateStatusPill,
                              { backgroundColor: pill.bg },
                            ]}
                          >
                            <View style={styles.stateStatusPillRow}>
                              <Icon
                                size={12}
                                color={pill.color}
                                style={{ marginRight: 4 }}
                              />
                              <Text
                                style={[
                                  styles.stateStatusPillText,
                                  { color: pill.color },
                                ]}
                              >
                                {statusLabel(status)}
                              </Text>
                            </View>
                          </View>
                        </View>

                        {(item.notes ||
                          item.admin_note ||
                          item.admin_notes) && (
                          <Text style={styles.historyRowNote} numberOfLines={2}>
                            {item.notes || item.admin_note || item.admin_notes}
                          </Text>
                        )}

                        <View style={styles.historyRowActions}>
                          <TouchableOpacity
                            style={styles.historyViewBtn}
                            onPress={() => openViewModal(item)}
                            activeOpacity={0.85}
                          >
                            <Eye
                              size={13}
                              color={COLORS.primary}
                              style={{ marginRight: 6 }}
                            />
                            <Text style={styles.historyViewBtnText}>View</Text>
                          </TouchableOpacity>

                          {status === "rejected" && (
                            <TouchableOpacity
                              style={styles.historyResubmitBtn}
                              onPress={() => openResubmitModal(item)}
                              activeOpacity={0.85}
                            >
                              <RotateCcw
                                size={13}
                                color="#fff"
                                style={{ marginRight: 6 }}
                              />
                              <Text style={styles.historyResubmitBtnText}>
                                Resubmit
                              </Text>
                            </TouchableOpacity>
                          )}

                          {status === "draft" && (
                            <TouchableOpacity
                              style={styles.historyEditBtn}
                              onPress={() => openSubmitModal(item)}
                              activeOpacity={0.85}
                            >
                              <Send
                                size={13}
                                color="#fff"
                                style={{ marginRight: 6 }}
                              />
                              <Text style={styles.historyEditBtnText}>
                                Submit
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </>
            )}
          </ScrollView>
        </>
      )}

      {/* ───────────────── Request / Update Rates Modal ───────────────── */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={handleCloseModal}
      >
        <KeyboardAvoidingBase>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <LinearGradient
                colors={[COLORS.heroBg1, COLORS.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.modalHeader}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.stepPill}>
                    {modalStep === "rates" ? (
                      <ClipboardCheck size={12} color={COLORS.primary} />
                    ) : (
                      <FileSignature size={12} color={COLORS.primary} />
                    )}
                    <Text style={styles.stepPillText}>
                      {modalStep === "rates"
                        ? "STEP 1 OF 2: RATE SPECIFICATION"
                        : "STEP 2 OF 2: RATE AGREEMENT & SIGNATURE"}
                    </Text>
                  </View>
                  <Text style={styles.modalTitle}>
                    {modalStep === "sign"
                      ? "Acknowledge & Sign Rate Request"
                      : modalMode === "draft"
                      ? "Continue Draft"
                      : modalMode === "update"
                      ? "Update Rates"
                      : "Request Charge Rates"}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {modalStep === "sign"
                      ? "Review your proposed rates, provide your digital signature, and submit for admin approval."
                      : wizardStates.length > 1
                      ? `State ${wizardIndex + 1} of ${wizardStates.length}`
                      : "Enter charge rates for your state below."}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={handleCloseModal}
                  style={styles.closeBtn}
                >
                  <X size={18} color="#fff" />
                </TouchableOpacity>
              </LinearGradient>

              {modalStep === "rates" ? (
                <ScrollView
                  style={styles.modalScroll}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.stateSelectCard}>
                    <View style={styles.stateSelectHeader}>
                      <View style={styles.stateSelectHeaderLeft}>
                        <MapPin size={14} color={COLORS.primary} />
                        <Text style={styles.stateSelectTitle}>
                          SELECT STATE
                        </Text>
                      </View>
                    </View>

                    {wizardStates.length > 0 && (
                      <View style={styles.stateSegmentRow}>
                        {wizardStates.map((code, i) => {
                          const isActive = i === wizardIndex;
                          const isReached = i <= wizardIndex;
                          return (
                            <TouchableOpacity
                              key={code}
                              style={[
                                styles.stateSegment,
                                isActive && styles.stateSegmentActive,
                                !isReached && styles.stateSegmentDisabled,
                              ]}
                              disabled={!isReached}
                              onPress={() => goToWizardState(i)}
                              activeOpacity={0.85}
                            >
                              <MapPin
                                size={13}
                                color={isActive ? "#FFFFFF" : COLORS.textMuted}
                                style={{ marginRight: 4 }}
                              />
                              <Text
                                style={[
                                  styles.stateSegmentText,
                                  isActive && styles.stateSegmentTextActive,
                                ]}
                              >
                                {getStateLabel(code)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}

                    <Text style={styles.editingStateNote}>
                      {activeWizardState
                        ? `You are currently editing rates for ${getStateLabel(
                            activeWizardState,
                          )}`
                        : "Select a state to begin"}
                    </Text>
                  </View>

                  {activeWizardState ? (
                    <View style={styles.formRatesContainer}>
                      <RateInputCard
                        title="Mon–Fri Day"
                        time="06:00–18:00"
                        metroValue={activeRates.metro_mon_fri_day}
                        regValue={activeRates.reg_mon_fri_day}
                        onMetroChange={(v) =>
                          updateStateField("metro_mon_fri_day", v)
                        }
                        onRegChange={(v) =>
                          updateStateField("reg_mon_fri_day", v)
                        }
                      />
                      <RateInputCard
                        title="Mon–Fri Night"
                        time="18:00–06:00"
                        metroValue={activeRates.metro_mon_fri_night}
                        regValue={activeRates.reg_mon_fri_night}
                        onMetroChange={(v) =>
                          updateStateField("metro_mon_fri_night", v)
                        }
                        onRegChange={(v) =>
                          updateStateField("reg_mon_fri_night", v)
                        }
                      />
                      <RateInputCard
                        title="Saturday"
                        time="All day"
                        metroValue={activeRates.metro_sat}
                        regValue={activeRates.reg_sat}
                        onMetroChange={(v) => updateStateField("metro_sat", v)}
                        onRegChange={(v) => updateStateField("reg_sat", v)}
                      />
                      <RateInputCard
                        title="Sunday"
                        time="All day"
                        metroValue={activeRates.metro_sun}
                        regValue={activeRates.reg_sun}
                        onMetroChange={(v) => updateStateField("metro_sun", v)}
                        onRegChange={(v) => updateStateField("reg_sun", v)}
                      />
                      <RateInputCard
                        title="Public Holiday"
                        time="All day"
                        metroValue={activeRates.metro_pub}
                        regValue={activeRates.reg_pub}
                        onMetroChange={(v) => updateStateField("metro_pub", v)}
                        onRegChange={(v) => updateStateField("reg_pub", v)}
                      />
                    </View>
                  ) : null}

                  {isLastWizardState && (
                    <View style={styles.formSection}>
                      <Text style={styles.formSectionTitle}>
                        Notes for Admin (Optional)
                      </Text>
                      <TextInput
                        style={styles.textArea}
                        placeholder="Tell the admin why you're requesting these rate changes..."
                        placeholderTextColor={COLORS.textMuted}
                        multiline
                        numberOfLines={4}
                        value={adminNotes}
                        onChangeText={setAdminNotes}
                      />
                    </View>
                  )}
                </ScrollView>
              ) : (
                <ScrollView
                  ref={modalScrollRef}
                  style={styles.modalScroll}
                  scrollEnabled={modalScrollEnabled}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {/* Declaration */}
                  <View style={styles.declarationCard}>
                    <View style={styles.declarationHeader}>
                      <Shield size={16} color={COLORS.success} />
                      <Text style={styles.declarationTitle}>
                        Contractor Rate Acknowledgement & Declaration
                      </Text>
                    </View>
                    <Text style={styles.declarationText}>
                      I, the undersigned authorized representative, hereby
                      submit and acknowledge the proposed charge rates detailed
                      below. I understand and agree that upon review and
                      approval by Staffoo Admin, these acknowledged rates will
                      take effect on my account.
                    </Text>
                  </View>

                  {/* Summary of proposed rates */}
                  <View style={styles.summaryCard}>
                    <View style={styles.summaryHeaderRow}>
                      <View style={styles.summaryIconBox}>
                        <ClipboardCheck size={18} color={COLORS.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.summaryTitle}>
                          Summary of Proposed Rates
                        </Text>
                        <Text style={styles.summarySub}>
                          Review your requested hourly rates before
                          acknowledging and signing
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.editRatesBtn}
                        onPress={() => setModalStep("rates")}
                        activeOpacity={0.85}
                      >
                        <Pencil size={12} color={COLORS.textSecondary} />
                        <Text style={styles.editRatesBtnText}>Edit Rates</Text>
                      </TouchableOpacity>
                    </View>

                    {getChangedWizardStates().map((code) => {
                      const r = stateRates[code] || emptyRateForm();
                      return (
                        <View key={code} style={styles.summaryStateBox}>
                          <View style={styles.summaryStateHeader}>
                            <View style={styles.summaryStateLeft}>
                              <MapPin size={14} color={COLORS.text} />
                              <Text style={styles.summaryStateName}>
                                {getStateLabel(code)}
                              </Text>
                            </View>
                            <View style={styles.summaryProposedPill}>
                              <HistoryIcon size={11} color={COLORS.primary} />
                              <Text style={styles.summaryProposedText}>
                                Proposed
                              </Text>
                            </View>
                          </View>

                          <View style={styles.summaryTableHead}>
                            <Text
                              style={[styles.summaryHeadText, { flex: 1.3 }]}
                            >
                              TIME SLOT
                            </Text>
                            <Text
                              style={[
                                styles.summaryHeadText,
                                styles.summaryCenter,
                              ]}
                            >
                              METRO
                            </Text>
                            <Text
                              style={[
                                styles.summaryHeadText,
                                styles.summaryCenter,
                              ]}
                            >
                              REGIONAL
                            </Text>
                          </View>

                          {SUMMARY_SLOTS.map((slot, idx) => (
                            <View
                              key={slot.label}
                              style={[
                                styles.summaryRow,
                                idx === SUMMARY_SLOTS.length - 1 && {
                                  borderBottomWidth: 0,
                                },
                              ]}
                            >
                              <View style={{ flex: 1.3 }}>
                                <Text style={styles.summarySlotLabel}>
                                  {slot.label}
                                </Text>
                                {!!slot.time && (
                                  <Text style={styles.summarySlotTime}>
                                    {slot.time}
                                  </Text>
                                )}
                              </View>
                              <View style={styles.summaryCenter}>
                                <View style={styles.summaryMetroPill}>
                                  <Text style={styles.summaryMetroText}>
                                    {formatMoney((r as any)[slot.metro])}
                                  </Text>
                                </View>
                              </View>
                              <View style={styles.summaryCenter}>
                                <View style={styles.summaryRegPill}>
                                  <Text style={styles.summaryRegText}>
                                    {formatMoney((r as any)[slot.reg])}
                                  </Text>
                                </View>
                              </View>
                            </View>
                          ))}
                        </View>
                      );
                    })}

                    {!!adminNotes.trim() && (
                      <View style={styles.summaryNotesBox}>
                        <Text style={styles.summaryNotesText}>
                          <Text style={{ fontWeight: "800" }}>
                            Notes for Admin:{" "}
                          </Text>
                          {adminNotes.trim()}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Authorized digital signature */}
                  <View style={styles.signCard}>
                    <View style={styles.signTitleRow}>
                      <FileSignature size={16} color={COLORS.text} />
                      <Text style={styles.signTitle}>
                        Authorized Digital Signature
                      </Text>
                      <Text style={styles.reqStar}> *</Text>
                    </View>

                    <Text style={styles.signLabel}>
                      Full Legal Name (Signatory){" "}
                      <Text style={styles.reqStar}>*</Text>
                    </Text>
                    <TextInput
                      style={styles.signNameInput}
                      placeholder="Full legal name"
                      placeholderTextColor={COLORS.textMuted}
                      value={signatoryName}
                      onChangeText={setSignatoryName}
                      autoCapitalize="words"
                    />

                    <View style={styles.signModeRow}>
                      <Text style={styles.signLabel}>
                        Sign Here <Text style={styles.reqStar}>*</Text>
                      </Text>
                      <View style={styles.signToggle}>
                        <TouchableOpacity
                          style={[
                            styles.signToggleBtn,
                            signatureMode === "draw" &&
                              styles.signToggleBtnActive,
                          ]}
                          onPress={() => setSignatureMode("draw")}
                          activeOpacity={0.85}
                        >
                          <PenTool
                            size={13}
                            color={
                              signatureMode === "draw"
                                ? "#fff"
                                : COLORS.textSecondary
                            }
                          />
                          <Text
                            style={[
                              styles.signToggleText,
                              signatureMode === "draw" &&
                                styles.signToggleTextActive,
                            ]}
                          >
                            Draw
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.signToggleBtn,
                            signatureMode === "auto" &&
                              styles.signToggleBtnActive,
                          ]}
                          onPress={() => setSignatureMode("auto")}
                          activeOpacity={0.85}
                        >
                          <Sparkles
                            size={13}
                            color={
                              signatureMode === "auto"
                                ? "#fff"
                                : COLORS.textSecondary
                            }
                          />
                          <Text
                            style={[
                              styles.signToggleText,
                              signatureMode === "auto" &&
                                styles.signToggleTextActive,
                            ]}
                          >
                            Auto-Generate
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Draw pad (stays mounted so the drawing is kept) */}
                    <View
                      style={[
                        styles.signPad,
                        signatureMode !== "draw" && { display: "none" },
                      ]}
                    >
                      <SignatureScreen
                        ref={signaturePadRef}
                        onBegin={() => {
                          setIsDrawing(true);
                          setModalScrollEnabled(false);
                        }}
                        onEnd={() => {
                          setModalScrollEnabled(true);
                          signaturePadRef.current?.readSignature();
                        }}
                        onOK={(sig: string) => {
                          setDrawnSignature(sig);
                          setIsDrawing(false);
                        }}
                        onClear={() => {
                          setDrawnSignature(null);
                          setIsDrawing(false);
                        }}
                        autoClear={false}
                        descriptionText=""
                        clearText=" "
                        confirmText=" "
                        webStyle={`
                        * { box-sizing: border-box; }
                        html, body { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: transparent; }
                        .m-signature-pad { position: absolute; inset: 0; box-shadow: none; border: none; background: transparent; }
                        .m-signature-pad--body { position: absolute; top: 0; left: 0; right: 0; bottom: 0; border: none; background: #ffffff; border-radius: 14px; }
                        canvas { width: 100% !important; height: 100% !important; border-radius: 14px; }
                        .m-signature-pad--footer { display: none !important; }
                      `}
                      />
                      {!drawnSignature && !isDrawing && (
                        <View
                          style={styles.signPlaceholder}
                          pointerEvents="none"
                        >
                          <Text style={styles.signPlaceholderText}>
                            Draw your signature here with your finger
                          </Text>
                        </View>
                      )}
                      {!!drawnSignature && (
                        <TouchableOpacity
                          style={styles.signClearBtn}
                          onPress={() =>
                            signaturePadRef.current?.clearSignature()
                          }
                          activeOpacity={0.85}
                        >
                          <RotateCcw size={12} color={COLORS.danger} />
                          <Text style={styles.signClearText}>Clear</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Auto-generated signature from the signatory's name */}
                    {signatureMode === "auto" && (
                      <View style={[styles.signPad, styles.signAutoPad]}>
                        {autoSignature ? (
                          <Image
                            source={{ uri: autoSignature }}
                            style={styles.signAutoImage}
                            resizeMode="contain"
                          />
                        ) : autoName ? (
                          <ActivityIndicator color={COLORS.primary} />
                        ) : (
                          <Text style={styles.signPlaceholderText}>
                            Enter your full legal name to auto-generate your
                            signature
                          </Text>
                        )}
                      </View>
                    )}

                    {!!autoName && (
                      <AutoSignatureRenderer
                        key={autoName}
                        name={autoName}
                        onGenerated={setAutoSignature}
                      />
                    )}

                    <TouchableOpacity
                      style={styles.termsRow}
                      onPress={() => setAgreeTerms((v) => !v)}
                      activeOpacity={0.85}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          agreeTerms && styles.checkboxChecked,
                        ]}
                      >
                        {agreeTerms && <Check size={14} color="#fff" />}
                      </View>
                      <Text style={styles.termsText}>
                        I have read, understood, and agree to the{" "}
                        <Text
                          style={styles.termsLink}
                          onPress={() => setTermsModalVisible(true)}
                        >
                          Resource Partner Terms & Conditions
                        </Text>{" "}
                        <Text style={styles.reqStar}>*</Text>
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 20 }} />
                </ScrollView>
              )}

              {modalStep === "rates" ? (
                <View style={styles.modalFooter}>
                  <View style={styles.modalFooterNoteRow}>
                    <Shield
                      size={14}
                      color={COLORS.textMuted}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.modalFooterNote}>
                      Your request will be reviewed by the Staffoo admin team.
                    </Text>
                  </View>

                  {isLastWizardState ? (
                    <View style={styles.modalFooterButtonsRow}>
                      {!isSubmitMode && (
                        <TouchableOpacity
                          style={styles.saveExitBtn}
                          onPress={handleSaveAndExit}
                          activeOpacity={0.85}
                          disabled={savingExit || submitting}
                        >
                          {savingExit ? (
                            <ActivityIndicator
                              size="small"
                              color={COLORS.textSecondary}
                            />
                          ) : (
                            <>
                              <LogOut
                                size={15}
                                color={COLORS.textSecondary}
                                style={{ marginRight: 6 }}
                              />
                              <Text style={styles.saveExitBtnText}>
                                Save & Exit
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={[
                          styles.submitBtnModal,
                          (!activeStateComplete || reviewBlockedNoChange) && {
                            opacity: 0.5,
                          },
                          isSubmitMode && styles.submitBtnModalFull,
                        ]}
                        onPress={handleReviewAndSign}
                        disabled={
                          submitting ||
                          savingExit ||
                          !activeStateComplete ||
                          reviewBlockedNoChange
                        }
                        activeOpacity={0.85}
                      >
                        <Text style={styles.submitBtnText}>Review & Sign</Text>
                        <FileSignature
                          size={16}
                          color="#fff"
                          style={{ marginLeft: 8 }}
                        />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[
                        styles.nextStateBtn,
                        !activeStateComplete && { opacity: 0.5 },
                      ]}
                      onPress={handleNextState}
                      disabled={!activeStateComplete}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.nextStateBtnText}>Next State</Text>
                      <ChevronRight
                        size={17}
                        color="#fff"
                        style={{ marginLeft: 4 }}
                      />
                    </TouchableOpacity>
                  )}

                  {!activeStateComplete ? (
                    <Text style={styles.footerIncompleteHint}>
                      Fill in every field above to continue.
                    </Text>
                  ) : reviewBlockedNoChange && isLastWizardState ? (
                    <Text style={styles.footerIncompleteHint}>
                      Change at least one rate to enable Review & Sign.
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View style={styles.modalFooter}>
                  <View style={styles.modalFooterNoteRow}>
                    <Shield
                      size={14}
                      color={COLORS.textMuted}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={styles.modalFooterNote}>
                      {!signatoryName.trim()
                        ? "Enter your full legal name to enable submission."
                        : !finalSignature
                        ? "Please provide your signature above to enable submission."
                        : !agreeTerms
                        ? "Please accept the Terms & Conditions above to enable submission."
                        : "Your request will be reviewed by the Staffoo admin team."}
                    </Text>
                  </View>
                  <View style={styles.modalFooterButtonsRow}>
                    <TouchableOpacity
                      style={styles.saveExitBtn}
                      onPress={() => setModalStep("rates")}
                      activeOpacity={0.85}
                      disabled={submitting}
                    >
                      <ArrowLeft
                        size={15}
                        color={COLORS.textSecondary}
                        style={{ marginRight: 6 }}
                      />
                      <Text style={styles.saveExitBtnText}>
                        Back to Edit Rates
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.submitBtnModal,
                        (!canSubmitSigned || submitting) && { opacity: 0.5 },
                      ]}
                      onPress={handleRequestSubmit}
                      disabled={!canSubmitSigned || submitting}
                      activeOpacity={0.85}
                    >
                      {submitting ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <FileSignature
                            size={15}
                            color="#fff"
                            style={{ marginRight: 6 }}
                          />
                          <Text
                            style={[styles.submitBtnText, { fontSize: 12.5 }]}
                          >
                            Acknowledge, Sign & Submit
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {/* Resource Partner Terms & Conditions */}
              <Modal
                visible={termsModalVisible}
                animationType="slide"
                transparent
                onRequestClose={() => setTermsModalVisible(false)}
              >
                <View style={styles.tcOverlay}>
                  <View style={styles.tcBox}>
                    <LinearGradient
                      colors={[COLORS.heroBg1, COLORS.primary]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.tcHeader}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tcHeaderLabel}>
                          RESOURCE PARTNER TERMS & CONDITIONS
                        </Text>
                        <Text style={styles.tcHeaderTitle}>
                          {POLICY_CONTENT.contractor.title}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setTermsModalVisible(false)}
                        style={styles.closeBtn}
                      >
                        <X size={18} color="#fff" />
                      </TouchableOpacity>
                    </LinearGradient>

                    <ScrollView
                      style={{ flex: 1 }}
                      contentContainerStyle={styles.tcScrollContent}
                      showsVerticalScrollIndicator={false}
                    >
                      <Text style={styles.tcBrand}>STAFFOO PLATFORM</Text>
                      <Text style={styles.tcVersion}>
                        {POLICY_CONTENT.contractor.version}
                      </Text>
                      <Text style={styles.tcIntro}>
                        {POLICY_CONTENT.contractor.intro}
                      </Text>

                      {POLICY_CONTENT.contractor.sections.map(
                        (section, sIdx) => (
                          <View key={sIdx} style={styles.tcSection}>
                            <View style={styles.tcSectionHeader}>
                              <View style={styles.tcSectionAccent} />
                              <Text style={styles.tcSectionHeading}>
                                {section.heading}
                              </Text>
                            </View>
                            {section.items.map((item, iIdx) => (
                              <View key={iIdx} style={styles.tcItem}>
                                {item.title ? (
                                  <Text style={styles.tcItemTitle}>
                                    {item.title}
                                  </Text>
                                ) : null}
                                <Text style={styles.tcItemBody}>
                                  {item.body}
                                </Text>
                                {item.bullets?.map((bullet, bIdx) => (
                                  <View key={bIdx} style={styles.tcBulletRow}>
                                    <Text style={styles.tcBulletDot}>•</Text>
                                    <Text style={styles.tcBulletText}>
                                      {bullet}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            ))}
                          </View>
                        ),
                      )}

                      <Text style={styles.tcFooterText}>
                        Staffoo • Capital Services Pty Ltd (ABN 48 613 317 838)
                      </Text>
                    </ScrollView>

                    <View style={styles.tcFooter}>
                      <TouchableOpacity
                        style={styles.saveExitBtn}
                        onPress={() => setTermsModalVisible(false)}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.saveExitBtnText}>Close</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.submitBtnModal}
                        onPress={() => {
                          setAgreeTerms(true);
                          setTermsModalVisible(false);
                        }}
                        activeOpacity={0.85}
                      >
                        <Check
                          size={15}
                          color="#fff"
                          style={{ marginRight: 6 }}
                        />
                        <Text style={styles.submitBtnText}>I Agree</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </Modal>
            </View>
          </View>
        </KeyboardAvoidingBase>
      </Modal>

      {/* ───────────────── View Request Modal ───────────────── */}
      <Modal
        visible={viewModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setViewModalVisible(false)}
      >
        <View style={styles.viewModalOverlay}>
          <View style={styles.viewModalCard}>
            <LinearGradient
              colors={[COLORS.heroBg1, COLORS.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.viewModalHeader}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  width: "100%",
                }}
              >
                <Text
                  style={[styles.viewModalTitle, { flex: 1 }]}
                  numberOfLines={1}
                >
                  Requested Rates —{" "}
                  {getStateLabel(String(viewModalData?.state || ""))}
                </Text>

                <TouchableOpacity
                  style={styles.viewModalCloseBtn}
                  onPress={() => setViewModalVisible(false)}
                >
                  <X size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            </LinearGradient>

            <ScrollView
              style={styles.viewModalBody}
              contentContainerStyle={styles.viewModalBodyContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
              nestedScrollEnabled
            >
              <View style={styles.viewModalMetaRow}>
                {(() => {
                  const status = viewModalData
                    ? getDisplayStatus(viewModalData)
                    : "pending";
                  const pill = statusPillColors(status);
                  return (
                    <View
                      style={[
                        styles.viewModalStatusPill,
                        { backgroundColor: pill.bg },
                      ]}
                    >
                      <CheckCircle2 size={12} color={pill.color} />
                      <Text
                        style={[
                          styles.viewModalStatusPillText,
                          { color: pill.color },
                        ]}
                      >
                        {statusLabel(status)}
                      </Text>
                    </View>
                  );
                })()}
                <Text style={styles.viewModalSubmittedText}>
                  {viewModalData && Number(viewModalData.is_submitted) === 0
                    ? "Saved"
                    : "Submitted"}{" "}
                  on{" "}
                  {formatDate(
                    viewModalData?.created_at ||
                      viewModalData?.submitted_at ||
                      viewModalData?.date,
                  )}
                </Text>
              </View>

              {(viewModalData?.review_note ||
                viewModalData?.notes ||
                viewModalData?.admin_note ||
                viewModalData?.admin_notes) && (
                <View style={styles.viewModalNoteBox}>
                  <Text style={styles.viewModalNoteLabel}>
                    Admin Review Note
                  </Text>
                  <Text style={styles.viewModalNoteText}>
                    {viewModalData?.review_note ||
                      viewModalData?.notes ||
                      viewModalData?.admin_note ||
                      viewModalData?.admin_notes}
                  </Text>
                </View>
              )}

              <View style={styles.viewModalTable}>
                <View style={styles.viewModalTableHeaderRow}>
                  <Text
                    style={[styles.viewModalTableHeaderText, { flex: 1.4 }]}
                  >
                    Time Slot
                  </Text>
                  <Text
                    style={[
                      styles.viewModalTableHeaderText,
                      { width: 90, textAlign: "right" },
                    ]}
                  >
                    Metro ($)
                  </Text>
                  <Text
                    style={[
                      styles.viewModalTableHeaderText,
                      { width: 90, textAlign: "right" },
                    ]}
                  >
                    Regional ($)
                  </Text>
                </View>

                {buildRowsForRate(viewModalData).map((row, idx, arr) => (
                  <View
                    key={`${row.label}-${idx}`}
                    style={[
                      styles.viewModalTableRow,
                      idx === arr.length - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <View style={{ flex: 1.4 }}>
                      <Text style={styles.viewModalRowLabel}>{row.label}</Text>
                      <Text style={styles.viewModalRowTime}>{row.time}</Text>
                    </View>
                    <Text style={[styles.viewModalRowValueDark, { width: 90 }]}>
                      {formatMoney(row.metro)}
                    </Text>
                    <Text style={[styles.viewModalRowValueTeal, { width: 90 }]}>
                      {formatMoney(row.regional)}
                    </Text>
                  </View>
                ))}
              </View>

              {viewModalData &&
                getDisplayStatus(viewModalData) === "rejected" && (
                  <TouchableOpacity
                    style={styles.viewModalResubmitBtn}
                    onPress={() => {
                      setViewModalVisible(false);
                      openResubmitModal(viewModalData);
                    }}
                    activeOpacity={0.85}
                  >
                    <RotateCcw
                      size={15}
                      color="#fff"
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.viewModalResubmitBtnText}>
                      Resubmit This Request
                    </Text>
                  </TouchableOpacity>
                )}

              {viewModalData && getDisplayStatus(viewModalData) === "draft" && (
                <TouchableOpacity
                  style={styles.viewModalResubmitBtn}
                  onPress={() => {
                    setViewModalVisible(false);
                    openSubmitModal(viewModalData);
                  }}
                  activeOpacity={0.85}
                >
                  <Send size={15} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.viewModalResubmitBtnText}>Submit</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function KeyboardAvoidingBase({ children }: { children: React.ReactNode }) {
  if (Platform.OS === "ios") {
    return (
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {children}
      </KeyboardAvoidingView>
    );
  }
  return <View style={{ flex: 1 }}>{children}</View>;
}

/**
 * Draws the name in a handwriting style on a hidden canvas and returns it as a
 * transparent PNG data URL ("data:image/png;base64,...") – the same format the
 * drawn signature uses.
 */
function AutoSignatureRenderer({
  name,
  onGenerated,
}: {
  name: string;
  onGenerated: (dataUrl: string) => void;
}) {
  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body style="margin:0">
<canvas id="c" width="640" height="220"></canvas>
<script>
  var name = ${JSON.stringify(name)};
  var c = document.getElementById('c');
  var x = c.getContext('2d');
  var fonts = '"Snell Roundhand","Apple Chancery","Brush Script MT","Segoe Script","Dancing Script",cursive';
  var size = 96;
  x.font = 'italic ' + size + 'px ' + fonts;
  while (x.measureText(name).width > 590 && size > 26) {
    size -= 4;
    x.font = 'italic ' + size + 'px ' + fonts;
  }
  x.fillStyle = '#0b1b2b';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(name, 320, 110);
  window.ReactNativeWebView.postMessage(c.toDataURL('image/png'));
</script></body></html>`;

  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
    >
      <WebView
        originWhitelist={["*"]}
        source={{ html }}
        javaScriptEnabled
        scrollEnabled={false}
        style={{ width: 1, height: 1 }}
        onMessage={(e) => {
          const data = e.nativeEvent.data;
          if (data && data.startsWith("data:image/png")) onGenerated(data);
        }}
      />
    </View>
  );
}

type RateInputCardProps = {
  title: string;
  time: string;
  metroValue: string;
  regValue: string;
  onMetroChange: (v: string) => void;
  onRegChange: (v: string) => void;
};

function RateInputCard({
  title,
  time,
  metroValue,
  regValue,
  onMetroChange,
  onRegChange,
}: RateInputCardProps) {
  const metroMissing = !isFieldFilled(metroValue);
  const regMissing = !isFieldFilled(regValue);

  return (
    <View style={styles.rateInputCard}>
      <View style={styles.rateCardHeader}>
        <Text style={styles.rateCardTitle}>{title}</Text>
        <Text style={styles.rateCardTime}>{time}</Text>
      </View>

      <View style={styles.rateInputsRow}>
        <View
          style={[
            styles.rateInputBox,
            metroMissing && styles.rateInputBoxMissing,
          ]}
        >
          <Text style={styles.subInputLabel}>METRO</Text>
          <View style={styles.rateInputWithPrefix}>
            <Text style={styles.rateInputPrefix}>$</Text>
            <TextInput
              style={styles.textInputRate}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numeric"
              value={metroValue}
              onChangeText={onMetroChange}
            />
          </View>
        </View>

        <View
          style={[
            styles.rateInputBox,
            regMissing && styles.rateInputBoxMissing,
          ]}
        >
          <Text style={styles.subInputLabel}>REGIONAL</Text>
          <View style={styles.rateInputWithPrefix}>
            <Text style={styles.rateInputPrefix}>$</Text>
            <TextInput
              style={styles.textInputRate}
              placeholder="0.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numeric"
              value={regValue}
              onChangeText={onRegChange}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ── Step 2: Review & Sign ──
  stepPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginLeft: 15,
    marginTop: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.25)",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  stepPillText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  declarationCard: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  declarationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  declarationTitle: {
    flex: 1,
    color: COLORS.success,
    fontSize: 13,
    fontWeight: "800",
  },
  declarationText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 19,
  },
  summaryCard: {
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  summaryHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  summaryIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  summarySub: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  editRatesBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.cardAlt,
  },
  editRatesBtnText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  summaryStateBox: {
    marginTop: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.cardAlt,
    overflow: "hidden",
  },
  summaryStateHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  summaryStateLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  summaryStateName: { color: COLORS.text, fontSize: 13.5, fontWeight: "800" },
  summaryProposedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  summaryProposedText: {
    color: COLORS.primary,
    fontSize: 10.5,
    fontWeight: "700",
  },
  summaryTableHead: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  summaryHeadText: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  summaryCenter: { flex: 1, alignItems: "center" },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  summarySlotLabel: { color: COLORS.text, fontSize: 12.5, fontWeight: "700" },
  summarySlotTime: { color: COLORS.textMuted, fontSize: 10.5, marginTop: 1 },
  summaryMetroPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  summaryMetroText: { color: COLORS.success, fontSize: 12, fontWeight: "800" },
  summaryRegPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
  },
  summaryRegText: { color: COLORS.info, fontSize: 12, fontWeight: "800" },
  summaryNotesBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  summaryNotesText: { color: COLORS.textSecondary, fontSize: 12.5 },
  signCard: {
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  signTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  signTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  reqStar: { color: COLORS.danger, fontWeight: "800" },
  signLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  signNameInput: {
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
    marginBottom: 16,
  },
  signModeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  signToggle: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 12,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  signToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  signToggleBtnActive: { backgroundColor: COLORS.primary },
  signToggleText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: "700",
  },
  signToggleTextActive: { color: "#fff" },
  signPad: {
    height: 190,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  signAutoPad: { alignItems: "center", justifyContent: "center", padding: 12 },
  signAutoImage: { width: "100%", height: "100%" },
  signPlaceholder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  signPlaceholderText: {
    color: "#9AA9A6",
    fontSize: 12.5,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  signClearBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: "rgba(248,88,88,0.12)",
    borderWidth: 1,
    borderColor: "rgba(248,88,88,0.35)",
  },
  signClearText: { color: COLORS.danger, fontSize: 11, fontWeight: "700" },
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 16,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  termsText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 19,
  },
  termsLink: {
    color: COLORS.primary,
    fontWeight: "800",
    textDecorationLine: "underline",
  },

  // ── Resource Partner Terms & Conditions modal ──
  tcOverlay: {
    flex: 1,
    backgroundColor: "rgba(8,14,20,0.75)",
    justifyContent: "flex-end",
  },
  tcBox: {
    height: "90%",
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  tcHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    paddingBottom: 14,
  },
  tcHeaderLabel: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  tcHeaderTitle: { color: "#fff", fontSize: 15, fontWeight: "800" },
  tcScrollContent: { padding: 16, paddingBottom: 30 },
  tcBrand: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  tcVersion: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  tcIntro: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 20,
    marginTop: 12,
    marginBottom: 6,
  },
  tcSection: { marginTop: 18 },
  tcSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  tcSectionAccent: {
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
  },
  tcSectionHeading: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "800",
  },
  tcItem: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 12,
    marginBottom: 8,
  },
  tcItemTitle: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "700",
    marginBottom: 4,
  },
  tcItemBody: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 19 },
  tcBulletRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  tcBulletDot: { color: COLORS.primary, fontSize: 14, lineHeight: 19 },
  tcBulletText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 19,
  },
  tcFooterText: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 22,
  },
  tcFooter: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },

  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingTop: Platform.OS === "ios" ? 8 : 30,
    paddingBottom: 18,
    paddingHorizontal: 10,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroInner: {
    width: "100%",
    paddingHorizontal: 10,
    paddingBottom: Platform.OS === "ios" ? 25 : 0, // prevents tabs from hiding on iOS
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  scroll: {
    flex: 1,
  },

  // ---- Completion banner / Finish ----
  completionBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
  },
  completionBannerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  completionBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: COLORS.text,
    lineHeight: 18,
  },
  finishBtn: {
    backgroundColor: COLORS.success,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  finishBtnText: {
    color: "#fff",
    fontSize: 12.5,
    fontWeight: "800",
  },

  // ---- Top tabs (segmented, inside hero) ----
  topTabsRow: {
    flexDirection: "row",
    marginTop: 14,
    alignSelf: "flex-end",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 14,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  topTabBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  topTabBtnActive: {
    backgroundColor: COLORS.card,
  },
  topTabBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  topTabBtnTextActive: {
    color: COLORS.primary,
  },

  // ---- State tab bar (Active Rates tab) ----
  stateChipsRow: {
    marginTop: 12,
    maxHeight: 46,
  },

  historyRowCard: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
    ...CARD_SHADOW,
  },
  historyRowTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  historyRowState: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  historyRowDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  historyRowNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 10,
    lineHeight: 17,
  },
  historyRowActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 12,
  },
  historyViewBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  historyViewBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  historyResubmitBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.danger,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  historyResubmitBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  historyEditBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  historyEditBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },

  tableCard: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    ...CARD_SHADOW,
  },

  clockIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  tableTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: 0.2,
  },

  colHeader: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.cardAlt,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  colHeaderText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
    letterSpacing: 0.5,
  },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  rateRowAlt: {
    backgroundColor: COLORS.cardAlt,
  },
  rateLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  rateTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rateValue: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
    textAlign: "right",
  },

  // ---- Update Rates button in active card ----
  updateRatesBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 16,
    marginVertical: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
  },
  updateRatesBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  viewModalTitleContainer: { padding: 0 },
  // ---- Draft / Pending / Rejected card action row ----
  stateCardActionRow: {
    flexDirection: "row",
    padding: 14,
  },
  stateCardActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  stateCardActionBtnText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  stateCardPendingNote: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
  },
  stateCardPendingNoteText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(8,14,20,0.6)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: "94%",
    borderWidth: 1.5,
    borderColor: "#dddd",
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#fff",
    // marginBottom: 2,
    padding: 15,
  },
  modalSubtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.7)",
    marginLeft: 15,
    marginBottom: 10,
  },
  closeBtn: {
    width: 25,
    height: 25,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    marginRight: 15,
  },
  modalScroll: {
    flex: 1,
    padding: 5,
  },
  stateSelectCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 14,
    ...CARD_SHADOW,
  },
  stateSelectHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    flexWrap: "wrap",
    gap: 8,
  },
  stateSelectHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stateSelectTitle: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: 0.3,
  },

  editingStateNote: {
    fontSize: 10.5,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 9,
  },

  formSection: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 30,
    ...CARD_SHADOW,
  },
  formSectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginBottom: 5,
    letterSpacing: 0.4,
  },
  textArea: {
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    padding: 10,
    color: COLORS.text,
    fontSize: 12,
    textAlignVertical: "top",
    minHeight: 80,
    marginBottom: 10,
  },

  formRatesContainer: {
    marginBottom: 30,
    gap: 10,
  },
  rateInputCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    ...CARD_SHADOW,
  },
  rateCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  rateCardTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
    flexShrink: 1,
  },
  rateCardTime: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    marginLeft: 4,
    backgroundColor: COLORS.cardAlt,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
  },
  rateInputsRow: {
    flexDirection: "row",
    gap: 10,
  },
  rateInputBox: {
    flex: 1,
    backgroundColor: COLORS.cardAlt,
    borderRadius: 10,
    borderWidth: 1,
    height: 50,
    borderColor: "#464545dd",
    padding: 10,
  },
  rateInputBoxMissing: {
    borderColor: COLORS.dangerBorder,
  },
  subInputLabel: {
    fontSize: 8.5,
    fontWeight: "800",
    color: COLORS.textMuted,
    marginBottom: 2,
    letterSpacing: 0.3,
  },
  rateInputWithPrefix: {
    flexDirection: "row",
    alignItems: "center",
  },
  rateInputPrefix: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    marginRight: 3,
  },
  textInputRate: {
    flex: 1,
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
    padding: 0,
  },

  emptyStateContainer: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },

  emptyStateCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 22,
    paddingVertical: 30,
    alignItems: "center",
    ...CARD_SHADOW,
  },

  emptyStateCardInline: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 22,
    paddingVertical: 30,
    alignItems: "center",
    ...CARD_SHADOW,
  },

  emptyIconWrap: {
    width: 74,
    height: 74,
    borderRadius: 20,
    backgroundColor: COLORS.cardAlt,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
  },

  emptyDescription: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 330,
    marginBottom: 22,
  },

  emptyRequestButton: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
  },

  emptyRequestButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },

  backBtn: {
    width: 27,
    height: 27,
    borderRadius: 7,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  headerTitle: {
    flex: 1,
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },

  headerSub: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
  },
  tableHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  tableHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stateStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  stateStatusPillRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  stateStatusPillActive: {
    backgroundColor: COLORS.successBg,
  },
  stateStatusPillText: {
    fontSize: 10,
    fontWeight: "700",
  },
  tableSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  modalFooter: {
    padding: 16,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  modalFooterNoteRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  modalFooterNote: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
  modalFooterButtonsRow: {
    flexDirection: "row",
    gap: 10,
  },
  saveExitBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 24,
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  saveExitBtnText: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: "700",
  },
  submitBtnModal: {
    flex: 1.3,
    flexDirection: "row",
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  submitBtnModalFull: {
    flex: 1,
  },
  nextStateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    paddingVertical: 14,
  },
  nextStateBtnText: {
    color: "#fff",
    fontSize: 14.5,
    fontWeight: "800",
  },
  footerIncompleteHint: {
    fontSize: 11,
    color: COLORS.warning,
    marginTop: 10,
    textAlign: "center",
  },

  viewModalMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
    flexWrap: "wrap",
  },
  viewModalStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  viewModalStatusPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  viewModalSubmittedText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  viewModalNoteBox: {
    backgroundColor: COLORS.cardAlt,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  viewModalNoteLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 2,
  },
  viewModalNoteText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  viewModalTable: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  viewModalTableHeaderRow: {
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
    backgroundColor: COLORS.cardAlt,
  },
  viewModalTableHeaderText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
    letterSpacing: 0.4,
  },
  viewModalTableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  viewModalRowLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  viewModalRowTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  viewModalRowValueDark: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "right",
  },
  viewModalRowValueTeal: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primary,
    textAlign: "right",
  },
  viewModalResubmitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 16,
    marginBottom: 4,
  },
  viewModalResubmitBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },

  viewModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(8,14,20,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  viewModalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "85%",
    backgroundColor: COLORS.background,
    borderRadius: 20,
    overflow: "hidden",
    flexDirection: "column",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },

  viewModalBody: {
    flexGrow: 1,
    flexShrink: 1,
  },
  viewModalBodyContent: {
    padding: 18,
    paddingBottom: 24,
  },
  stateChipWrapper: {
    position: "relative",
    marginTop: 8,
    marginBottom: 4,
  },
  stateChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 6,
    ...CARD_SHADOW,
  },
  stateChipSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryGlow,
  },
  stateChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.text,
  },
  stateChipTextSelected: {
    color: COLORS.primary,
  },
  stateChipBadgeAbsolute: {
    position: "absolute",
    top: -8,
    right: -4,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    zIndex: 10,
    borderWidth: 1,
    borderColor: COLORS.background,
  },
  stateChipBadgeText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "800",
  },

  stateSegmentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    width: "100%",
    backgroundColor: COLORS.cardAlt,
    borderWidth: 1,
    borderColor: "#2a2a2add",
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },

  stateSegment: {
    width: "31.8%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderRadius: 7,
  },

  stateSegmentActive: {
    backgroundColor: COLORS.primary, // green/teal theme
    borderWidth: 1,
    borderColor: COLORS.primary,
    ...CARD_SHADOW,
  },

  stateSegmentTextActive: {
    color: "#FFFFFF", // white text
  },

  stateSegmentDisabled: {
    opacity: 0.45,
  },

  stateSegmentText: {
    flexShrink: 1,
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.textMuted,
    textAlign: "center",
  },

  viewModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: Platform.OS === "ios" ? 106 : undefined,
    position: Platform.OS === "ios" ? "relative" : undefined,
  },

  viewModalTitle: {
    flex: 1,
    color: "#fff",
    fontSize: Platform.OS === "ios" ? 14 : 17,
    fontWeight: "800",

    marginRight: Platform.OS === "ios" ? 5 : 10,
    paddingRight: Platform.OS === "ios" ? 50 : 0,
  },

  viewModalCloseBtn: {
    ...(Platform.OS === "ios"
      ? {
          position: "absolute",
          right: 26,
          // top: 11,
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: "rgba(255,255,255,0.25)",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10,
        }
      : {
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: "rgba(255,255,255,0.18)",
          alignItems: "center",
          justifyContent: "center",
        }),
  },
});
