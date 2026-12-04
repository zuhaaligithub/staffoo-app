import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Modal,
  Platform,
  Image,
  ActivityIndicator,
  Alert,
  TextInput,
  RefreshControl,
  Linking,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Picker } from "@react-native-picker/picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import FileViewer from "react-native-file-viewer";
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  User,
  MapPin,
  FileText,
  Building2,
  Timer,
  UserCircle,
  ShieldCheck,
  Search,
  Layers,
  CalendarDays,
  CreditCard,
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  AlertCircle,
  Check,
  Moon,
  Mail,
  Phone,
  Info,
  Hourglass,
  DollarSign,
  AlignLeft,
  FileCheck,
} from "lucide-react-native";

import BottomTab from "./BottomTab";
import BrandLoader from "./BrandLoader";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import Toast from "react-native-toast-message";
import {
  getContractorStaff,
  getUserTransactions,
  BASE_URL,
} from "../services/authApi";
import PDFGenerator from "./utils/PDFGenerator";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import { useFocusEffect } from "@react-navigation/native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.10)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.25)",
  primaryBorder: "rgba(18,144,130,0.25)",
  text: "#FFFFFF",
  textSecondary: "#9AA9A6",
  textMuted: "#6B7C79",
  success: "#34C88A",
  danger: "#F87171",
  dangerBg: "rgba(248,88,88,0.12)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.08)",
  purple: "#A78BFA",
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

interface Customer {
  id: number;
  name: string;
  email: string;
  phone: string;
  user_type: string;
  profile_image?: string | null;
}

interface Guard {
  id: number;
  name: string;
  email: string;
  phone: string;
  user_type: string;
  user_id?: number;
}

interface Shift {
  signinTime?: string;
  signoutTime?: string;
  signinLocation?: string;
  signoutLocation?: string;
  signinNotes?: string;
  signoutNotes?: string;
  assignedByName?: string;
  id: number;
  siteName: string;
  address?: string;
  siteRadius?: string;
  guard: string;
  description?: string;
  documents?: string[];
  guardData?: Guard;
  dayShort: string;
  dateStr: string;
  startTime: string;
  endTime: string;
  tag: string;
  jobStatus: string;
  hours: number;
  cardBackground: string;
  jobType?: string;
  jobAmount?: string;
  jobAmountRaw?: string | number | null; // job.job_amount (shown to admin)
  isAsap?: boolean;
  inPaysheet?: number;
  paymentStatus?: string;
  acceptedBy?: string | number | null;
  shiftPayable?: string;
  createdAt?: string;
  customer?: Customer;
  paymentIntentId?: string | null;
  contractorInvoice?: number; // 0 | 1
  rawStart?: string; // job.start exactly as the API sends it ("YYYY-MM-DD HH:mm")
  rawEnd?: string; // job.end exactly as the API sends it

  signin_lat?: number;
  signin_lng?: number;
  signout_lat?: number;
  signout_lng?: number;
  signout_location?: string;
}

interface Pagination {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  next_page_url?: string | null;
  prev_page_url?: string | null;
}

const STORAGE_KEYS = {
  rangeStart: "@weekly_roster_range_start",
  rangeEnd: "@weekly_roster_range_end",
  searchText: "@weekly_roster_search_text",
};

const loadPersistedRange = async (): Promise<{
  start: Date;
  end: Date;
} | null> => {
  try {
    const [startStr, endStr] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.rangeStart),
      AsyncStorage.getItem(STORAGE_KEYS.rangeEnd),
    ]);

    if (startStr && endStr) {
      const start = new Date(startStr);
      const end = new Date(endStr);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
        return { start, end };
      }
    }
  } catch (e) {
    console.log("Failed to load persisted range");
  }
  return null;
};

const getInitials = (name?: string): string => {
  if (!name) return "?";
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return parts[0][0].toUpperCase() + parts[parts.length - 1][0].toUpperCase();
};

const getDisplayTag = (
  jobStatus: string | null | undefined,
  acceptedBy: any,
  paymentStatus: string | null | undefined,
  currentUserType: string | null,
  contractorInvoice?: number | null,
): string => {
  const status = String(jobStatus || "")
    .toLowerCase()
    .trim();
  const pay = String(paymentStatus || "")
    .toLowerCase()
    .trim();

  const hasAccepted =
    acceptedBy !== null && acceptedBy !== undefined && acceptedBy !== "";

  // contractor_invoice === 1 → treat as normal pending / confirmed, never "waiting for payment"
  const isContractorInvoice = Number(contractorInvoice) === 1;

  if (!isContractorInvoice) {
    if (hasAccepted && pay === "not_required") {
      return "Job assigned – waiting for payment";
    }

    if (status === "pending" && hasAccepted) {
      return "Job assigned – waiting for payment";
    }
  }

  if (status === "pending") {
    return "Pending";
  }

  if (
    status === "confirmed" ||
    status === "accepted" ||
    status === "assigned"
  ) {
    return "Confirmed";
  }

  if (status === "completed" || status === "complete") {
    return "Completed";
  }

  if (!jobStatus) {
    return "—";
  }

  return String(jobStatus)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "2026-10-27 09:00" (job-details start / end) → Date (local) */
const parseJobDateTime = (raw?: string | null): Date | null => {
  if (!raw) return null;
  const m = String(raw).match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (m) {
    return new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
      0,
      0,
    );
  }
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

/** Date → "MM-DD-YYYY HH:mm" (the format update-roster-time expects) */
const formatRosterDateTime = (d: Date): string =>
  `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}-${d.getFullYear()} ${pad2(
    d.getHours(),
  )}:${pad2(d.getMinutes())}`;

const formatTime24 = (d: Date): string =>
  `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const formatDateDDMMYYYY = (d: Date): string =>
  `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;

const getWaitingForPaymentJobs = (list: Shift[]): Shift[] =>
  list.filter((s) => {
    const isWaiting = (s.tag || "")
      .toLowerCase()
      .includes("waiting for payment");
    const isContractorInvoice = Number(s.contractorInvoice) === 1;
    return isWaiting && !isContractorInvoice;
  });

const isWaitingForPaymentTag = (tag?: string | null): boolean =>
  (tag || "").toLowerCase().includes("waiting for payment");

/** Maximum length of a job when editing its times */
const MAX_JOB_HOURS = 12;

export default function WeeklyRosterScreen({ navigation }: any) {
  const [refreshing, setRefreshing] = useState(false);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [totalHours, setTotalHours] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userType, setUserType] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [showDateModal, setShowDateModal] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [shiftIndex, setShiftIndex] = useState(0);
  const [accepting, setAccepting] = useState(false);
  const [staffList, setStaffList] = useState<{ id: number; name: string }[]>(
    [],
  );
  const fetchRequestIdRef = useRef(0);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingPaymentJobs, setPendingPaymentJobs] = useState<Shift[]>([]);
  const paymentInProgressRef = useRef(false);

  const prevTagsRef = useRef<Map<number, string>>(new Map());

  const hasInitializedTagsRef = useRef(false);

  const [searchText, setSearchText] = useState("");
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [user, setUser] = useState<any>(null);
  const isRestrictedUser = userType === "staff" || userType === "customer";
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalJobs, setTotalJobs] = useState(0);
  const [showTransactionModal, setShowTransactionModal] = useState(false);
  const [shiftTransactions, setShiftTransactions] = useState<any[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  // ── Edit / Delete job ──
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [actionShift, setActionShift] = useState<Shift | null>(null);
  const [editDate, setEditDate] = useState<Date>(new Date());
  const [editStart, setEditStart] = useState<Date>(new Date());
  const [editEnd, setEditEnd] = useState<Date>(new Date());
  const [activePicker, setActivePicker] = useState<
    null | "date" | "start" | "end"
  >(null);
  const [savingEdit, setSavingEdit] = useState(false);
  // 'edit' = pick times, 'confirm' = review current vs new time, then call the API
  const [editStep, setEditStep] = useState<"edit" | "confirm">("edit");
  const [editBreakdown, setEditBreakdown] = useState<any | null>(null);
  const [editOriginal, setEditOriginal] = useState<{
    start: Date;
    end: Date;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Toast drawn INSIDE the modals (the global Toast renders behind a Modal)
  const [jobActionToast, setJobActionToast] = useState<{
    type: "error" | "success";
    text1: string;
    text2?: string;
  } | null>(null);
  const jobActionToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const currentDate = new Date();
  const getMonday = (d: Date) => {
    const nd = new Date(d);
    nd.setHours(0, 0, 0, 0);
    nd.setDate(nd.getDate() - nd.getDay() + (nd.getDay() === 0 ? -6 : 1));
    return nd;
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchShifts(1);
    } finally {
      setRefreshing(false);
    }
  };

  const [rangeStart, setRangeStart] = useState<Date>(() =>
    getMonday(currentDate),
  );
  const [rangeEnd, setRangeEnd] = useState<Date>(() => {
    const d = getMonday(currentDate);
    d.setDate(d.getDate() + 6);
    return d;
  });

  const [tempStart, setTempStart] = useState<Date>(rangeStart);
  const [tempEnd, setTempEnd] = useState<Date>(rangeEnd);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  useEffect(() => {
    if (showDateModal) {
      setTempStart(rangeStart);
      setTempEnd(rangeEnd);
    }
  }, [showDateModal]);

  const formatDateMMDDYYYY = (date: Date) =>
    `${(date.getMonth() + 1).toString().padStart(2, "0")}-${date
      .getDate()
      .toString()
      .padStart(2, "0")}-${date.getFullYear()}`;

  useFocusEffect(
    React.useCallback(() => {
      const now = new Date();
      const monday = getMonday(now);
      const sunday = new Date(monday);
      sunday.setDate(sunday.getDate() + 6);

      setRangeStart(monday);
      setRangeEnd(sunday);
      setSearchText("");
      setSelectedStaffId(null);

      setTempStart(monday);
      setTempEnd(sunday);
    }, []),
  );

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.searchText, searchText);
  }, [searchText]);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEYS.rangeStart, rangeStart.toISOString());
    AsyncStorage.setItem(STORAGE_KEYS.rangeEnd, rangeEnd.toISOString());
  }, [rangeStart, rangeEnd]);

  useEffect(() => {
    const loadFilters = async () => {
      const persisted = await loadPersistedRange();
      if (persisted) {
        setRangeStart(persisted.start);
        setRangeEnd(persisted.end);
      }

      const savedSearch = await AsyncStorage.getItem(STORAGE_KEYS.searchText);
      if (savedSearch !== null) {
        setSearchText(savedSearch);
      }
    };

    loadFilters();
  }, []);

  const formatDateDisplay = (date: Date) => {
    const dd = date.getDate().toString().padStart(2, "0");
    const mm = (date.getMonth() + 1).toString().padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const rangeDayCount = useMemo(() => {
    const diff = Math.round(
      (rangeEnd.getTime() - rangeStart.getTime()) / (1000 * 60 * 60 * 24),
    );
    return Math.max(diff + 1, 1);
  }, [rangeStart, rangeEnd]);

  const rangeLabel = useMemo(() => {
    return `${formatDateDisplay(rangeStart)} – ${formatDateDisplay(rangeEnd)}`;
  }, [rangeStart, rangeEnd]);

  const filteredShifts = useMemo(() => {
    if (!searchText.trim()) return shifts;
    const q = searchText.toLowerCase().trim();
    return shifts.filter((item) => {
      return (
        item.siteName?.toLowerCase().includes(q) ||
        item.address?.toLowerCase().includes(q) ||
        item.jobStatus?.toLowerCase().includes(q)
      );
    });
  }, [searchText, shifts]);

  const generateShiftPDF = async (shift: Shift) => {
    if (generatingPDF) return;
    setGeneratingPDF(true);
    try {
      const reportData = {
        siteName: shift.siteName || "N/A",
        siteAddress: shift.address || "N/A",
        guardName: shift.guard || "N/A",
        shiftStart:
          shift.dateStr && shift.startTime
            ? `${shift.dateStr} ${shift.startTime}`
            : shift.startTime || "N/A",
        shiftEnd:
          shift.dateStr && shift.endTime
            ? `${shift.dateStr} ${shift.endTime}`
            : shift.endTime || "N/A",
        totalHours: shift.hours || 0,
        jobStatus: shift.jobStatus || "confirmed",
        date: shift.dateStr || "",
        signinDetails: {
          signin_time: shift.signinTime || shift.startTime,
          signout_time: shift.signoutTime || shift.endTime,
          location: shift.signinLocation || shift.address || "N/A",
          signout_location: shift.signoutLocation || "N/A",
          signin_notes: shift.signinNotes || "N/A",
          signout_notes: shift.signoutNotes || "N/A",
        },
      };
      const filePath = await PDFGenerator.generateShiftReportPDF(reportData);
      if (!filePath || !filePath.endsWith(".pdf")) {
        throw new Error("PDF file path not returned");
      }
      Alert.alert(
        "✅ PDF Generated Successfully",
        `File saved as:\n${filePath.split("/").pop()}`,
        [
          {
            text: "Open PDF",
            onPress: async () => {
              try {
                await FileViewer.open(filePath, { showOpenWithDialog: true });
              } catch (err: any) {
                console.error("Open PDF Error:", err);
                Alert.alert(
                  "Cannot Open PDF",
                  "No PDF viewer found. You can open it from Downloads/Files app.",
                );
              }
            },
          },
          { text: "OK" },
        ],
      );

      Toast.show({
        type: "success",
        text1: "PDF Saved Successfully",
        text2: "Check Downloads / Files folder",
        position: "bottom",
      });
    } catch (error: any) {
      console.error("PDF Generation Error:", error);
      Alert.alert("PDF Error", error.message || "Failed to generate PDF");
      Toast.show({
        type: "error",
        text1: "PDF Generation Failed",
        text2: error.message || "Please try again",
        position: "bottom",
      });
    } finally {
      setGeneratingPDF(false);
    }
  };

  const fetchContractorStaff = async () => {
    try {
      setLoadingStaff(true);
      if (!user?.id) return;
      const res = await getContractorStaff(user.id);
      if (res?.success && Array.isArray(res.guards)) {
        setStaffList(res.guards);
      } else {
        setStaffList([]);
        Toast.show({
          type: "error",
          text1: "No staff found",
          position: "bottom",
        });
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Staff load error",
        text2: err.message || "Network issue",
        position: "bottom",
      });
    } finally {
      setLoadingStaff(false);
    }
  };

  const handleViewPaymentHistory = async (shiftId: number) => {
    setLoadingTransactions(true);
    try {
      const uid = await AsyncStorage.getItem("@user_id");

      if (!uid) {
        Toast.show({
          type: "error",
          text1: "Authentication error",
          text2: "User ID not found. Please log in again.",
          position: "bottom",
        });
        return;
      }

      const res = await getUserTransactions(Number(uid));
      if (res) {
        const txList = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : res?.data?.data || [];

        const filtered = txList.filter((tx: any) => {
          try {
            const parsedIds = JSON.parse(tx.job_roster_id || "[]");
            return (
              parsedIds.includes(shiftId) ||
              parsedIds.includes(String(shiftId)) ||
              parsedIds.includes(Number(shiftId))
            );
          } catch {
            return (
              tx.job_roster_id?.includes(String(shiftId)) ||
              tx.job_roster_id?.includes(`[${shiftId}]`)
            );
          }
        });

        setShiftTransactions(filtered);
        setShowTransactionModal(true);
      } else {
        Toast.show({
          type: "error",
          text1: "Failed to load transactions",
          position: "bottom",
        });
      }
    } catch (err: any) {
      Toast.show({
        type: "error",
        text1: "Error loading transactions",
        text2: err?.message || "Please try again",
        position: "bottom",
      });
    } finally {
      setLoadingTransactions(false);
    }
  };

  React.useEffect(() => {
    const fetchUser = async () => {
      const userStr = await AsyncStorage.getItem("user");
      if (userStr) {
        const loggedInUser = JSON.parse(userStr);
        setUser(loggedInUser);
        setIsActive(loggedInUser.profile_completion >= 100);
        setUserType(loggedInUser.user_type);
      }
    };
    fetchUser();
  }, []);

  const sortShiftsDesc = (list: Shift[]) =>
    [...list].sort((a, b) => {
      // 1. Newest created job first
      const createdA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const createdB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (createdB !== createdA) {
        return createdB - createdA;
      }

      // 2. Fallback: higher id = newer
      if (b.id !== a.id) {
        return b.id - a.id;
      }

      // 3. Fallback: later shift start time
      const timeA = new Date(
        `${a.dateStr.split("/").reverse().join("-")} ${a.startTime}`,
      ).getTime();
      const timeB = new Date(
        `${b.dateStr.split("/").reverse().join("-")} ${b.startTime}`,
      ).getTime();
      return timeB - timeA;
    });

  const mapJobToShift = (job: any, currentUserType: string | null): Shift => {
    const startDate = new Date(job.start);
    const endDate = new Date(job.end);

    return {
      id: job.id,
      signinTime: job.roster_activity?.signin_time || job.start,
      signoutTime: job.roster_activity?.signout_time || job.end,
      signinLocation: job.roster_activity?.signin_location || job.site?.address,
      signoutLocation: job.roster_activity?.signout_location || "",
      signinNotes: job.roster_activity?.signin_notes || "",
      signoutNotes: job.roster_activity?.signout_notes || "",

      signin_lat: job.roster_activity?.signin_lat,
      signin_lng: job.roster_activity?.signin_lng,
      signout_lat: job.roster_activity?.signout_lat,
      signout_lng: job.roster_activity?.signout_lng,

      siteName: job.site?.site_name || "Unnamed Site",
      address: job.site?.address || "",
      siteRadius: job.site?.signin_radius || "",

      description: job.description || job.site?.site_description || "",
      documents: job.document_list ? JSON.parse(job.document_list) : [],

      guard: job.guards?.name || "Unassigned",
      guardData: job.guards
        ? {
            id: job.guards.id,
            name: job.guards.name,
            email: job.guards.email,
            phone: job.guards.phone,
            user_type: job.guards.user_type,
            user_id: job.guards.user_id,
          }
        : undefined,

      assignedByName: job.contractor?.name,
      customer: job.customer
        ? {
            id: job.customer.id,
            name: job.customer.name,
            email: job.customer.email,
            phone: job.customer.phone,
            user_type: job.customer.user_type,
            profile_image: job.customer.profile_image || null,
          }
        : undefined,

      dayShort: DAYS[startDate.getDay()],

      dateStr: `${startDate.getDate().toString().padStart(2, "0")}/${(
        startDate.getMonth() + 1
      )
        .toString()
        .padStart(2, "0")}/${startDate.getFullYear()}`,

      startTime: startDate.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),

      endTime: endDate.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),

      tag: getDisplayTag(
        job.job_status,
        job.accepted_by,
        job.payment_status,
        currentUserType,
        job.contractor_invoice,
      ),

      jobStatus: job.job_status,
      hours: Number(job.hours || 0),
      cardBackground: "#fff",
      jobType: job.job_type,
      jobAmount: (() => {
        try {
          if (job.invoice_meta) {
            const meta =
              typeof job.invoice_meta === "string"
                ? JSON.parse(job.invoice_meta)
                : job.invoice_meta;
            if (
              meta?.total_payable !== undefined &&
              meta?.total_payable !== null &&
              !isNaN(Number(meta.total_payable))
            ) {
              return String(meta.total_payable);
            }
          }
        } catch {
          // ignore parse errors
        }
        // total_payable missing/null → do not show amount
        return undefined;
      })(),
      jobAmountRaw: job.job_amount ?? null,
      isAsap: job.asap === 1,
      inPaysheet: job.in_paysheet,
      paymentStatus: job.payment_status,
      acceptedBy: job.accepted_by,
      shiftPayable: job.shift_payable,
      createdAt: job.created_at,
      paymentIntentId: job.payment_intent_id || null,
      contractorInvoice: Number(job.contractor_invoice ?? 0),
      rawStart: job.start,
      rawEnd: job.end,

      signout_location: job.roster_activity?.signout_location,
    };
  };

  const detectAndAlertPaymentTransitions = (
    freshShifts: Shift[],
    currentUserType: string | null,
  ) => {
    if (currentUserType !== "customer") {
      freshShifts.forEach((s) => prevTagsRef.current.set(s.id, s.tag));
      hasInitializedTagsRef.current = true;
      return;
    }

    const transitioned: Shift[] = [];

    freshShifts.forEach((s) => {
      const prevTag = prevTagsRef.current.get(s.id);
      const isEligible = Number(s.contractorInvoice) !== 1;
      const nowWaiting = isWaitingForPaymentTag(s.tag) && isEligible;
      const wasWaiting = isWaitingForPaymentTag(prevTag);

      if (
        hasInitializedTagsRef.current &&
        nowWaiting &&
        !wasWaiting &&
        prevTag !== undefined // only trigger for jobs we already knew about (a real transition)
      ) {
        transitioned.push(s);
      }

      prevTagsRef.current.set(s.id, s.tag);
    });

    hasInitializedTagsRef.current = true;

    if (transitioned.length === 0) return;

    // Make sure the newly-transitioned jobs are present in the payment list
    // right away (the regular pendingPaymentJobs sync further down in
    // fetchShifts will also run, but this guarantees the modal has the
    // right content the instant it opens, with no flash of stale data).
    setPendingPaymentJobs((prev) => {
      const merged = [...transitioned, ...prev];
      const seen = new Set<number>();
      return merged.filter((j) => {
        if (seen.has(j.id)) return false;
        seen.add(j.id);
        return true;
      });
    });

    // Open the same "Waiting for Payment" modal immediately — no native Alert.
    setShowPaymentModal(true);

    Toast.show({
      type: "info",
      text1:
        transitioned.length === 1
          ? "Job assigned – payment required"
          : `${transitioned.length} jobs need payment`,
      text2: transitioned.map((j) => j.siteName).join(", "),
      position: "bottom",
    });
  };

  const fetchShifts = async (pageNum: number = 1, silent: boolean = false) => {
    const requestId = ++fetchRequestIdRef.current;

    try {
      if (!silent) {
        if (pageNum === 1) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
      }
      setError(null);

      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) throw new Error("No token");

      const userStr = await AsyncStorage.getItem("user");
      if (!userStr) throw new Error("No user");

      const loggedInUser = JSON.parse(userStr);
      const currentUserId = loggedInUser.id;
      const currentUserType = loggedInUser?.user_type || null;

      setUserType(currentUserType);

      const payload = {
        user_id: [currentUserId],
        page: pageNum,
        start: formatDateMMDDYYYY(rangeStart),
        end: formatDateMMDDYYYY(rangeEnd),
        roster_id: "1",
      };

      const res = await axios.post(`${BASE_URL}/job-details`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      });

      // Ignore stale response if a newer request has started
      if (requestId !== fetchRequestIdRef.current) {
        return;
      }

      const jobsData: any[] = Array.isArray(res.data?.data)
        ? res.data.data
        : [];

      const newShifts: Shift[] = jobsData.map((job) =>
        mapJobToShift(job, currentUserType),
      );

      // Detect Pending -> "waiting for payment" transitions and alert
      // immediately. Only meaningful on the page-1 snapshot (that's what
      // both the initial load and the background poll operate on).
      if (pageNum === 1) {
        detectAndAlertPaymentTransitions(newShifts, currentUserType);
      }

      if (pageNum === 1) {
        if (silent) {
          // Silent poll: update existing jobs, keep already loaded extra pages
          setShifts((prev) => {
            if (requestId !== fetchRequestIdRef.current) return prev;

            const freshById = new Map(newShifts.map((s) => [s.id, s]));
            const prevIds = new Set(prev.map((s) => s.id));

            // Refresh jobs we already have with latest API data
            const updatedExisting = prev.map((s) => freshById.get(s.id) ?? s);

            // Prepend any brand-new jobs from page 1 that were not in the list
            const brandNew = newShifts.filter((s) => !prevIds.has(s.id));

            const merged = sortShiftsDesc([...brandNew, ...updatedExisting]);
            setTotalHours(merged.reduce((sum, s) => sum + s.hours, 0));
            return merged;
          });

          // Do not auto-open payment modal on silent refresh (the Alert above
          // already notifies the user immediately if something transitioned)
          if (currentUserType === "customer") {
            setPendingPaymentJobs((prevPending) => {
              const waitingFromPage1 = getWaitingForPaymentJobs(newShifts);
              const page1Ids = new Set(newShifts.map((s) => s.id));
              const stillPendingOlder = prevPending.filter(
                (p) => !page1Ids.has(p.id),
              );
              const combined = [...waitingFromPage1, ...stillPendingOlder];
              // Deduplicate by id
              const seen = new Set<number>();
              return combined.filter((j) => {
                if (seen.has(j.id)) return false;
                seen.add(j.id);
                return true;
              });
            });
          }
        } else {
          // Full replace (initial load, pull-to-refresh, date range change)
          const sorted = sortShiftsDesc(newShifts);
          setShifts(sorted);
          setTotalHours(sorted.reduce((sum, s) => sum + s.hours, 0));

          if (currentUserType === "customer") {
            const waiting = getWaitingForPaymentJobs(sorted);
            setPendingPaymentJobs(waiting);
            setShowPaymentModal(waiting.length > 0);
          } else {
            setPendingPaymentJobs([]);
            setShowPaymentModal(false);
          }
        }
      } else {
        // Load more → append unique jobs only
        setShifts((prev) => {
          if (requestId !== fetchRequestIdRef.current) return prev;

          const existingIds = new Set(prev.map((s) => s.id));
          const unique = newShifts.filter((s) => !existingIds.has(s.id));
          const combined = sortShiftsDesc([...prev, ...unique]);
          setTotalHours(combined.reduce((sum, s) => sum + s.hours, 0));
          return combined;
        });

        // Keep the tag map fresh for load-more pages too, without triggering
        // alerts for jobs the user hasn't seen yet in the page-1 window.
        newShifts.forEach((s) => {
          if (!prevTagsRef.current.has(s.id)) {
            prevTagsRef.current.set(s.id, s.tag);
          }
        });
      }

      const pagination: Pagination | undefined = res.data?.pagination;
      if (pagination) {
        setLastPage(pagination.last_page || 1);
        setTotalJobs(pagination.total || 0);

        if (silent && pageNum === 1) {
          // Keep current page so Load More state is not reset
          // Do NOT setPage(1)
        } else {
          setPage(pagination.current_page || pageNum);
        }
      } else {
        if (!(silent && pageNum === 1)) {
          setPage(pageNum);
          setLastPage(pageNum);
          setTotalJobs((prev) =>
            pageNum === 1 ? newShifts.length : prev + newShifts.length,
          );
        }
      }
    } catch (err: any) {
      if (requestId === fetchRequestIdRef.current && !silent) {
        setError(err.message || "Failed to load shifts");
      }
    } finally {
      if (requestId === fetchRequestIdRef.current && !silent) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  const handleLoadMore = () => {
    if (loadingMore || loading) return;
    if (page >= lastPage) return;
    fetchShifts(page + 1);
  };

  useEffect(() => {
    fetchShifts(1);
  }, [rangeStart, rangeEnd]);

  useEffect(() => {
    if (userType === "contractor") {
      fetchContractorStaff();
    }
  }, [userType]);

  useEffect(() => {
    fetchShifts(1); // initial / range change
  }, [rangeStart, rangeEnd]);

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (intervalId) return;
      intervalId = setInterval(() => {
        fetchShifts(1, true); // silent — must NOT wipe load-more pages
      }, 20000);
    };

    const stopPolling = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    startPolling();

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        startPolling();
        if (paymentInProgressRef.current) {
          paymentInProgressRef.current = false;
        }
        fetchShifts(1, true);
      } else {
        stopPolling();
      }
    });

    return () => {
      stopPolling();
      subscription.remove();
    };
  }, [rangeStart, rangeEnd]);

  const navigateRange = (dir: "prev" | "next") => {
    const delta = (dir === "next" ? 1 : -1) * rangeDayCount;
    const newStart = new Date(rangeStart);
    newStart.setDate(newStart.getDate() + delta);
    const newEnd = new Date(rangeEnd);
    newEnd.setDate(newEnd.getDate() + delta);
    setRangeStart(newStart);
    setRangeEnd(newEnd);
  };

  const confirmRange = () => {
    if (tempEnd.getTime() < tempStart.getTime()) {
      Toast.show({
        type: "error",
        text1: "Invalid range",
        text2: "End date must be after start date",
        position: "bottom",
      });
      return;
    }
    setRangeStart(tempStart);
    setRangeEnd(tempEnd);
    setShowDateModal(false);
  };

  const openShiftModal = (shift: Shift) => {
    if (!shift) return;

    const idx = shifts.findIndex((s) => s.id === shift.id);
    setShiftIndex(idx >= 0 ? idx : 0);
    setSelectedShift(shift);
    setShowShiftModal(true);
  };

  const showJobActionToast = (
    type: "error" | "success",
    text1: string,
    text2?: string,
  ) => {
    if (jobActionToastTimerRef.current)
      clearTimeout(jobActionToastTimerRef.current);
    setJobActionToast({ type, text1, text2 });
    jobActionToastTimerRef.current = setTimeout(
      () => setJobActionToast(null),
      5000,
    );
  };

  const clearJobActionToast = () => {
    if (jobActionToastTimerRef.current)
      clearTimeout(jobActionToastTimerRef.current);
    jobActionToastTimerRef.current = null;
    setJobActionToast(null);
  };

  const getAuthConfig = async () => {
    const token = await AsyncStorage.getItem("@auth_token");
    if (!token) throw new Error("Session expired. Please log in again.");
    return {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    };
  };

  const getLoggedInUserId = async (): Promise<number> => {
    if (user?.id) return Number(user.id);
    const userStr = await AsyncStorage.getItem("user");
    const parsed = userStr ? JSON.parse(userStr) : null;
    if (!parsed?.id) throw new Error("User not found. Please log in again.");
    return Number(parsed.id);
  };

  const apiErrorMessage = (err: any, fallback: string) =>
    err?.response?.data?.message ||
    (err?.response?.data?.errors
      ? Object.values(err.response.data.errors).flat().join(", ")
      : "") ||
    err?.message ||
    fallback;

  // ── Edit job times ──
  const openEditModal = (shift: Shift) => {
    // Safety: only admin may edit job times
    if (userType !== "admin") return;
    const start =
      parseJobDateTime(shift.rawStart) ||
      parseJobDateTime(
        `${shift.dateStr.split("/").reverse().join("-")} ${shift.startTime}`,
      ) ||
      new Date();
    const end =
      parseJobDateTime(shift.rawEnd) ||
      parseJobDateTime(
        `${shift.dateStr.split("/").reverse().join("-")} ${shift.endTime}`,
      ) ||
      new Date(start.getTime() + 8 * 3600 * 1000);

    clearJobActionToast();
    setActionShift(shift);
    setEditDate(
      new Date(start.getFullYear(), start.getMonth(), start.getDate()),
    );
    setEditStart(start);
    setEditEnd(end);
    setEditOriginal({ start, end });
    setEditBreakdown(null);
    setEditStep("edit");
    setActivePicker(null);
    setShowEditModal(true);
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setShowEditModal(false);
    setEditStep("edit");
    setActivePicker(null);
    clearJobActionToast();
  };

  /** Start / end built from the picked date + times (end <= start → next day) */
  const getEditRange = () => {
    const s = new Date(editDate);
    s.setHours(editStart.getHours(), editStart.getMinutes(), 0, 0);
    const e = new Date(editDate);
    e.setHours(editEnd.getHours(), editEnd.getMinutes(), 0, 0);
    const endsNextDay = e.getTime() <= s.getTime();
    if (endsNextDay) e.setDate(e.getDate() + 1);
    const hours = (e.getTime() - s.getTime()) / 3600000;
    return { s, e, endsNextDay, hours };
  };

  /** Step 1 → validate (incl. max hours), call API (no confirm) for the breakdown, go to confirm step */
  const handleReviewEdit = async () => {
    if (!actionShift || savingEdit) return;

    const { s, e, hours } = getEditRange();
    if (
      editStart.getHours() === editEnd.getHours() &&
      editStart.getMinutes() === editEnd.getMinutes()
    ) {
      showJobActionToast(
        "error",
        "Invalid time",
        "Start time and end time cannot be the same.",
      );
      return;
    }
    if (hours <= 0) {
      showJobActionToast("error", "Invalid time", "Please check the times.");
      return;
    }
    if (hours > MAX_JOB_HOURS) {
      showJobActionToast(
        "error",
        "Time limit exceeded",
        `You cannot update job hours > ${MAX_JOB_HOURS} hrs.`,
      );
      return;
    }
    clearJobActionToast();
    setActivePicker(null);

    // 1st call: same API WITHOUT `confirm` → returns the payment breakdown
    try {
      setSavingEdit(true);
      const config = await getAuthConfig();
      const adminId = await getLoggedInUserId();

      const res = await axios.post(
        `${BASE_URL}/update-roster-time`,
        {
          id: actionShift.id,
          start: formatRosterDateTime(s),
          end: formatRosterDateTime(e),
          admin_id: adminId,
        },
        config,
      );

      if (res.data?.success === false) {
        throw new Error(res.data?.message || "Failed to check job times");
      }
      setEditBreakdown(res.data?.data ?? res.data ?? null);
      setEditStep("confirm");
    } catch (err: any) {
      showJobActionToast(
        "error",
        "Update failed",
        apiErrorMessage(err, "Could not update job times. Please try again."),
      );
    } finally {
      setSavingEdit(false);
    }
  };

  /** Step 2 → "Confirm & Update" calls update-roster-time again with confirm: 1 */
  const handleSaveEdit = async () => {
    if (!actionShift || savingEdit) return;

    const { s, e, hours } = getEditRange();
    if (hours > MAX_JOB_HOURS) {
      showJobActionToast(
        "error",
        "Time limit exceeded",
        `You cannot update job hours > ${MAX_JOB_HOURS} hrs.`,
      );
      setEditStep("edit");
      return;
    }
    if (
      editStart.getHours() === editEnd.getHours() &&
      editStart.getMinutes() === editEnd.getMinutes()
    ) {
      showJobActionToast(
        "error",
        "Invalid time",
        "Start time and end time cannot be the same.",
      );
      return;
    }
    if (hours <= 0) {
      showJobActionToast("error", "Invalid time", "Please check the times.");
      return;
    }

    try {
      setSavingEdit(true);
      const config = await getAuthConfig();
      const adminId = await getLoggedInUserId();

      const payload = {
        id: actionShift.id,
        start: formatRosterDateTime(s),
        end: formatRosterDateTime(e),
        admin_id: adminId,
        confirm: 1,
      };

      const res = await axios.post(
        `${BASE_URL}/update-roster-time`,
        payload,
        config,
      );

      if (res.data?.success === false) {
        throw new Error(res.data?.message || "Failed to update job times");
      }

      setShowEditModal(false);
      setEditStep("edit");
      setActivePicker(null);
      Toast.show({
        type: "success",
        text1: "Job times updated",
        position: "bottom",
      });
      fetchShifts(1, true);
    } catch (err: any) {
      showJobActionToast(
        "error",
        "Update failed",
        apiErrorMessage(err, "Could not update job times. Please try again."),
      );
    } finally {
      setSavingEdit(false);
    }
  };

  // ── Delete / cancel job ──
  const openDeleteModal = (shift: Shift) => {
    clearJobActionToast();
    setActionShift(shift);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setShowDeleteModal(false);
    clearJobActionToast();
  };

  const handleConfirmDelete = async () => {
    if (!actionShift || deleting) return;
    try {
      setDeleting(true);
      const config = await getAuthConfig();
      const userId = await getLoggedInUserId();

      const payload = { job_id: actionShift.id, user_id: userId };

      const res = await axios.post(
        `${BASE_URL}/payment/cancel`,
        payload,
        config,
      );

      if (res.data?.success === false) {
        throw new Error(res.data?.message || "Failed to delete job");
      }

      const deletedId = actionShift.id;
      setShifts((prev) => {
        const next = prev.filter((x) => x.id !== deletedId);
        setTotalHours(next.reduce((sum, x) => sum + x.hours, 0));
        return next;
      });
      setShowDeleteModal(false);
      Toast.show({
        type: "success",
        text1: "Job deleted",
        position: "bottom",
      });
      fetchShifts(1, true);
    } catch (err: any) {
      showJobActionToast(
        "error",
        "Delete failed",
        apiErrorMessage(err, "Could not delete the job. Please try again."),
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderJobActionToast = () =>
    jobActionToast ? (
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={clearJobActionToast}
        style={[
          styles.jobToast,
          {
            borderLeftColor:
              jobActionToast.type === "success"
                ? COLORS.success
                : COLORS.danger,
          },
        ]}
      >
        <Text style={styles.jobToastTitle}>{jobActionToast.text1}</Text>
        {jobActionToast.text2 ? (
          <Text style={styles.jobToastText}>{jobActionToast.text2}</Text>
        ) : null}
      </TouchableOpacity>
    ) : null;

  const toTitleCase = (text?: string) => {
    if (text === null || text === undefined) return "";
    const str = String(text).trim();
    if (!str) return "";
    return str
      .toLowerCase()
      .replace(/[_\-]+/g, " ")
      .split(/\s+/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const formatCreatedAt = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    try {
      const d = new Date(dateStr);
      const mm = (d.getMonth() + 1).toString().padStart(2, "0");
      const dd = d.getDate().toString().padStart(2, "0");
      const yyyy = d.getFullYear();
      const hh = d.getHours().toString().padStart(2, "0");
      const min = d.getMinutes().toString().padStart(2, "0");
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    } catch {
      return dateStr;
    }
  };

  // Admin details modal helpers
  const MONTH_NAMES = [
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
  const formatLongDateTime = (raw?: string) => {
    if (!raw) return "N/A";
    // API sends "YYYY-MM-DD HH:mm" — parse manually to avoid timezone shifts
    const m = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!m) return String(raw);
    return `${parseInt(m[3], 10)} ${MONTH_NAMES[parseInt(m[2], 10) - 1]} ${
      m[1]
    }, ${m[4]}:${m[5]}`;
  };
  const formatMoney = (v?: string | number | null) => {
    if (v === null || v === undefined || v === "" || isNaN(Number(v)))
      return "N/A";
    return `$${Number(v).toFixed(2)}`;
  };
  const formatDocName = (doc: string) =>
    String(doc)
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const handlePayNow = async (job: Shift) => {
    // Safety: never allow pay flow when contractor_invoice === 1
    if (Number(job.contractorInvoice) === 1) {
      Toast.show({
        type: "info",
        text1: "Payment not required",
        text2: "This job is handled via contractor invoice.",
        position: "bottom",
      });
      return;
    }

    if (!job?.paymentIntentId) {
      Toast.show({
        type: "error",
        text1: "Payment link not available",
        text2: "Please refresh and try again",
        position: "bottom",
      });
      return;
    }

    try {
      const canOpen = await Linking.canOpenURL(job.paymentIntentId);
      if (!canOpen) {
        Toast.show({
          type: "error",
          text1: "Cannot open payment link",
          position: "bottom",
        });
        return;
      }
      paymentInProgressRef.current = true;
      await Linking.openURL(job.paymentIntentId);
    } catch (err: any) {
      paymentInProgressRef.current = false;
      Toast.show({
        type: "error",
        text1: "Failed to open payment link",
        text2: err?.message || "Please try again",
        position: "bottom",
      });
    }
  };

  const getStatusDisplayLabel = (statusOrTag?: string | null) => {
    const s = (statusOrTag || "").toLowerCase();
    const isPaymentPending =
      s === "job assigned – waiting for payment" ||
      s.includes("waiting for payment") ||
      s.includes("payment pending");

    if (isPaymentPending && userType === "contractor") {
      return "Job Assigned – Payment Pending";
    }
    return statusOrTag || "";
  };

  const formatHoursToHHMM = (
    decimalHours: number | string | null | undefined,
  ): string => {
    const hours = Number(decimalHours) || 0;
    if (hours <= 0) return "0:00";

    const wholeHours = Math.floor(hours);
    const minutes = Math.round((hours - wholeHours) * 60);

    // Handle rounding overflow (e.g. 0.999 → 60 minutes)
    if (minutes === 60) {
      return `${wholeHours + 1}:00`;
    }

    return `${wholeHours}:${minutes.toString().padStart(2, "0")}`;
  };

  const getStatusPill = (statusOrTag: string) => {
    const s = (statusOrTag || "").toLowerCase();

    if (
      s === "job assigned – waiting for payment" ||
      s.includes("waiting for payment") ||
      s.includes("payment pending")
    ) {
      if (userType === "contractor") {
        return {
          bg: "#F59E0B33",
          text: "#F59E0B",
          solid: "#F59E0B",
        };
      }
      return {
        bg: "#EF444433",
        text: "#EF4444",
        solid: "#EF4444",
      };
    }

    switch (s) {
      case "pending":
        return {
          bg: "#F59E0B33",
          text: "#F59E0B",
          solid: "#F59E0B",
        };
      case "confirmed":
        return {
          bg: "#10B98133",
          text: "#10B981",
          solid: "#10B981",
        };
      case "completed":
      case "complete":
        return {
          bg: "#3B82F633",
          text: "#3B82F6",
          solid: "#3B82F6",
        };
      default:
        return {
          bg: "#6B728033",
          text: "#7B8B88",
          solid: "#7B8B88",
        };
    }
  };

  const showAssignedByForShift = (shift: Shift | null) =>
    !!(
      shift &&
      shift.guardData?.user_id &&
      shift.guardData.user_id > 1 &&
      shift.assignedByName
    );

  const DetailCard = ({
    icon,
    title,
    iconBg,
    children,
  }: {
    icon: React.ReactNode;
    title: string;
    iconBg: string;
    children: React.ReactNode;
  }) => (
    <View style={detailStyles.card}>
      <View style={detailStyles.cardHeader}>
        <View style={[detailStyles.iconCircle, { backgroundColor: iconBg }]}>
          {icon}
        </View>
        <Text style={detailStyles.cardTitle}>{title}</Text>
      </View>
      <View style={detailStyles.divider} />
      {children}
    </View>
  );

  const DetailRow = ({ label, value }: { label: string; value: string }) => (
    <View style={detailStyles.row}>
      <Text style={detailStyles.rowLabel}>{label}</Text>
      <Text style={detailStyles.rowValue}>{value}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.fixedHeader}>
        <LinearGradient
          colors={[COLORS.heroBg1, COLORS.heroBg2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroGlowDot} />
          <View style={styles.heroInner}>
            <View style={styles.heroTopRow}>
              <TouchableOpacity
                style={styles.heroBackBtn}
                onPress={() => navigation.navigate("Profile")}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <ChevronLeft size={20} color="#fff" />
              </TouchableOpacity>

              <View style={styles.heroTextContainer}>
                <Text style={styles.heroTitle} numberOfLines={1}>
                  Job Applications and Shifts
                </Text>

                <Text style={styles.heroSubtitle} numberOfLines={1}>
                  Viewing shifts for the selected date range
                </Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <View style={styles.statLabelRow}>
                  <CalendarDays size={12} color={COLORS.textSecondary} />
                  <Text style={styles.statLabel}>DATE RANGE</Text>
                </View>
                <Text style={styles.statValue} numberOfLines={2}>
                  {rangeLabel}
                </Text>
              </View>

              <View style={styles.statDivider} />

              <View style={styles.statBox}>
                <View style={styles.statLabelRow}>
                  <Layers size={12} color={COLORS.textSecondary} />
                  <Text style={styles.statLabel}>TOTAL SHIFTS</Text>
                </View>
                <Text style={styles.statValue}>
                  {totalJobs || filteredShifts.length}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
            progressBackgroundColor="#fff"
          />
        }
      >
        <View style={styles.searchContainer}>
          <View style={styles.searchInputWrap}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              placeholder="Search by site name or job status..."
              placeholderTextColor={COLORS.textMuted}
              value={searchText}
              onChangeText={setSearchText}
              style={styles.searchInput}
            />
          </View>
        </View>

        <View style={styles.weekNav}>
          <TouchableOpacity
            style={styles.weekArrow}
            onPress={() => navigateRange("prev")}
          >
            <ChevronLeft size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.datePill}
            onPress={() => setShowDateModal(true)}
            activeOpacity={0.85}
          >
            <Calendar
              size={16}
              color={COLORS.primary}
              style={{ marginRight: 6 }}
            />
            <Text
              style={styles.dateText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {rangeLabel}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.weekArrow}
            onPress={() => navigateRange("next")}
          >
            <ChevronRight size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <View style={styles.countBadge}>
            <Text style={styles.countText}>
              {totalJobs || filteredShifts.length}{" "}
              {(totalJobs || filteredShifts.length) === 1 ? "Shift" : "Shifts"}
            </Text>
          </View>
          <View>
            <Text style={styles.sectionSubTitle}>
              Total Hours: {formatHoursToHHMM(totalHours)}
            </Text>
          </View>
        </View>

        {/* Payment banner – only for contractor_invoice === 0 jobs */}
        {userType === "customer" && pendingPaymentJobs.length > 0 && (
          <TouchableOpacity
            style={styles.paymentBanner}
            onPress={() => setShowPaymentModal(true)}
            activeOpacity={0.85}
          >
            <View style={styles.paymentBannerLeft}>
              <View style={styles.paymentBannerIcon}>
                <Text style={{ fontSize: 16 }}>💳</Text>
              </View>
              <Text style={styles.paymentBannerText} numberOfLines={2}>
                {pendingPaymentJobs.length}{" "}
                {pendingPaymentJobs.length === 1 ? "job needs" : "jobs need"}{" "}
                payment
              </Text>
            </View>
            <Text style={styles.paymentBannerAction}>Review</Text>
          </TouchableOpacity>
        )}

        {loading ? (
          <View style={styles.center}>
            <BrandLoader size={64} />
            <Text style={styles.centerText}>Loading shifts…</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={[styles.centerText, { color: COLORS.danger }]}>
              {error}
            </Text>
          </View>
        ) : filteredShifts.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.centerText}>No shifts in this range</Text>
          </View>
        ) : (
          <View style={styles.cardList}>
            {filteredShifts.map((shift) => {
              const pill = getStatusPill(shift.tag || shift.jobStatus);
              const statusLower = (shift.jobStatus || "").toLowerCase().trim();
              const isCompleted =
                statusLower === "completed" || statusLower === "complete";
              const isCancelled =
                statusLower === "cancelled" || statusLower === "canceled";
              // Edit / Delete: only customers, and not for completed or cancelled jobs
              // Edit / Delete: customers and admins, and not for completed or cancelled jobs
              const canManage =
                (userType === "customer" || userType === "admin") &&
                !isCompleted &&
                !isCancelled;
              const isRpAssignment = showAssignedByForShift(shift);
              const isWaitingForPayment =
                (shift.tag || "")
                  .toLowerCase()
                  .includes("waiting for payment") &&
                Number(shift.contractorInvoice) !== 1;

              return (
                <View key={shift.id} style={styles.shiftCard}>
                  <View
                    style={[
                      styles.statusStrip,
                      { backgroundColor: pill.solid },
                    ]}
                  />

                  <View style={styles.siteCardInner}>
                    <View style={styles.cardTop}>
                      <Text style={styles.siteName} numberOfLines={1}>
                        {shift.siteName}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: pill.bg },
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: pill.solid },
                          ]}
                        />
                        <Text style={[styles.pillText, { color: pill.text }]}>
                          {getStatusDisplayLabel(shift.tag)}
                        </Text>
                      </View>
                    </View>

                    {shift.address ? (
                      <View style={styles.addressRow}>
                        <MapPin
                          size={12}
                          color={COLORS.textSecondary}
                          style={{ marginRight: 4 }}
                        />
                        <Text style={styles.addressText} numberOfLines={1}>
                          {shift.address}
                        </Text>
                      </View>
                    ) : null}

                    {/* Customer: show which Resource Partner accepted the job */}
                    {userType === "customer" && !!shift.assignedByName && (
                      <View style={styles.acceptedByPill}>
                        <Building2 size={13} color={COLORS.purple} />
                        <Text style={styles.acceptedByLabel}>Accepted by:</Text>
                        <Text style={styles.acceptedByName} numberOfLines={1}>
                          {toTitleCase(shift.assignedByName)}
                        </Text>
                      </View>
                    )}

                    <View style={styles.metaChipsRow}>
                      <View style={styles.metaChip}>
                        <CalendarDays size={11} color={COLORS.primary} />
                        <Text style={styles.metaChipText}>{shift.dateStr}</Text>
                      </View>
                      <View style={styles.metaChip}>
                        <Clock size={11} color={COLORS.primary} />
                        <Text style={styles.metaChipText}>
                          {shift.startTime} – {shift.endTime}
                        </Text>
                      </View>
                      <View style={styles.metaChip}>
                        <Timer size={11} color={COLORS.primary} />
                        <Text style={styles.metaChipText}>
                          {shift.hours} hours
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardDivider} />

                    <View style={styles.cardBottom}>
                      {userType === "staff" ? (
                        isRpAssignment ? (
                          <View style={styles.guardWrap}>
                            <View style={styles.guardAvatar}>
                              <Text style={styles.guardAvatarText}>
                                {getInitials(shift.assignedByName)}
                              </Text>
                            </View>
                            <View>
                              <Text style={styles.guardLabel}>
                                Assigned by Resource Partner
                              </Text>
                              <Text style={styles.guardName} numberOfLines={1}>
                                {toTitleCase(shift.assignedByName)}
                              </Text>
                            </View>
                          </View>
                        ) : (
                          <View style={{ flex: 1 }} />
                        )
                      ) : (
                        <View style={styles.guardWrap}>
                          <View style={styles.guardAvatar}>
                            <Text style={styles.guardAvatarText}>
                              {getInitials(shift.guard)}
                            </Text>
                          </View>
                          <View>
                            <Text style={styles.guardLabel}>Assigned to</Text>
                            <Text style={styles.guardName} numberOfLines={1}>
                              {toTitleCase(shift.guard)}
                            </Text>
                          </View>
                        </View>
                      )}

                      {!canManage && (
                        <TouchableOpacity
                          style={styles.viewBtn}
                          onPress={() => openShiftModal(shift)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.viewBtnText}>Details</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {canManage && (
                      <View style={styles.cardActionsRow}>
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.actionBtnDetails]}
                          onPress={() => openShiftModal(shift)}
                          activeOpacity={0.85}
                        >
                          <FileText size={14} color="#fff" />
                          <Text style={styles.actionBtnText}>Details</Text>
                        </TouchableOpacity>
                        {/* Only admin can edit shift times */}
                        {userType === "admin" && (
                          <TouchableOpacity
                            style={[styles.actionBtn, styles.actionBtnEdit]}
                            onPress={() => openEditModal(shift)}
                            activeOpacity={0.85}
                          >
                            <Pencil size={14} color={COLORS.primary} />
                            <Text
                              style={[
                                styles.actionBtnText,
                                { color: COLORS.primary },
                              ]}
                            >
                              Edit
                            </Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.actionBtnDelete]}
                          onPress={() => openDeleteModal(shift)}
                          activeOpacity={0.85}
                        >
                          <Trash2 size={14} color={COLORS.danger} />
                          <Text
                            style={[
                              styles.actionBtnText,
                              { color: COLORS.danger },
                            ]}
                          >
                            Delete
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {/* Pay Now only when contractor_invoice === 0 and waiting for payment */}
                    {userType === "customer" && isWaitingForPayment && (
                      <TouchableOpacity
                        style={styles.cardPayNowBtn}
                        onPress={() => handlePayNow(shift)}
                        activeOpacity={0.85}
                      >
                        <Text style={{ fontSize: 14 }}>💳</Text>
                        <Text style={styles.cardPayNowText}>Pay Now</Text>
                      </TouchableOpacity>
                    )}

                    {isCompleted && (
                      <TouchableOpacity
                        style={styles.downloadBtn}
                        onPress={() => generateShiftPDF(shift)}
                        activeOpacity={0.85}
                      >
                        <FileText size={16} color="#fff" />
                        <Text style={styles.downloadText}>Download PDF</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}

            {!searchText.trim() && page < lastPage && (
              <TouchableOpacity
                style={[
                  styles.loadMoreBtn,
                  loadingMore && styles.loadMoreBtnDisabled,
                ]}
                onPress={handleLoadMore}
                disabled={loadingMore}
                activeOpacity={0.85}
              >
                {loadingMore ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.loadMoreText}>
                    Load More ({shifts.length} of {totalJobs || shifts.length})
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Date Range Modal */}
      <Modal visible={showDateModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { width: "90%" }]}>
            <Text style={styles.modalTitle}>Select date range</Text>

            <Text style={styles.pickerLabel}>Start Date</Text>
            <TouchableOpacity
              style={styles.dateInputBtn}
              onPress={() => setShowStartPicker(true)}
            >
              <Calendar size={16} color={COLORS.primary} />
              <Text style={styles.dateInputText}>
                {formatDateDisplay(tempStart)}
              </Text>
            </TouchableOpacity>
            {showStartPicker && (
              <DateTimePicker
                value={tempStart}
                textColor="#FFFFFF"
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(e, date) => {
                  setShowStartPicker(Platform.OS === "ios");
                  if (date) {
                    setTempStart(date);
                    if (tempEnd.getTime() < date.getTime()) {
                      setTempEnd(date);
                    }
                  }
                }}
              />
            )}

            <Text style={[styles.pickerLabel, { marginTop: 14 }]}>
              End Date
            </Text>
            <TouchableOpacity
              style={styles.dateInputBtn}
              onPress={() => setShowEndPicker(true)}
            >
              <Calendar size={16} color={COLORS.primary} />
              <Text style={styles.dateInputText}>
                {formatDateDisplay(tempEnd)}
              </Text>
            </TouchableOpacity>
            {showEndPicker && (
              <DateTimePicker
                value={tempEnd}
                textColor="#FFFFFF"
                mode="date"
                minimumDate={tempStart}
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(e, date) => {
                  setShowEndPicker(Platform.OS === "ios");
                  if (date) setTempEnd(date);
                }}
              />
            )}

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnGhost]}
                onPress={() => setShowDateModal(false)}
              >
                <Text style={[styles.modalBtnText, { color: COLORS.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { flex: 1, marginLeft: 10 }]}
                onPress={confirmRange}
              >
                <Text style={styles.modalBtnText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Job Times Modal */}
      <Modal
        visible={showEditModal}
        transparent
        animationType="fade"
        onRequestClose={closeEditModal}
      >
        <View style={styles.jobModalOverlay}>
          <View style={styles.jobModalCard}>
            <GradientBox
              colors={["#0A1F24", "#0F3B38"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.jobModalHeader}
            >
              <View style={styles.jobModalHeaderLeft}>
                <Pencil size={20} color="#4FD1C5" />
                <Text style={styles.jobModalTitle}>Edit Job Times</Text>
              </View>
              <TouchableOpacity
                style={styles.jobModalClose}
                onPress={closeEditModal}
                disabled={savingEdit}
              >
                <X size={18} color="#fff" />
              </TouchableOpacity>
            </GradientBox>

            <ScrollView
              style={{ maxHeight: 460 }}
              contentContainerStyle={styles.jobModalBody}
              keyboardShouldPersistTaps="handled"
            >
              {actionShift && (
                <View style={styles.jobInfoBox}>
                  <View style={styles.jobInfoTop}>
                    <Text style={styles.jobInfoSite} numberOfLines={2}>
                      {actionShift.siteName}
                    </Text>
                    <View style={styles.jobIdPill}>
                      <Text style={styles.jobIdPillText}>
                        #{actionShift.id} • {toTitleCase(actionShift.jobStatus)}
                      </Text>
                    </View>
                  </View>
                  {actionShift.address ? (
                    <View style={styles.jobInfoAddressRow}>
                      <MapPin size={13} color={COLORS.danger} />
                      <Text style={styles.jobInfoAddress}>
                        {actionShift.address}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}

              {editStep === "edit" ? (
                <>
                  <Text style={styles.jobFieldLabel}>SHIFT DATE</Text>
                  <TouchableOpacity
                    style={styles.jobFieldBtn}
                    onPress={() =>
                      setActivePicker(activePicker === "date" ? null : "date")
                    }
                    activeOpacity={0.8}
                  >
                    <Calendar size={16} color={COLORS.primary} />
                    <Text style={styles.jobFieldText}>
                      {formatDateDDMMYYYY(editDate)}
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.jobTimeRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.jobFieldLabel}>START TIME (24H)</Text>
                      <TouchableOpacity
                        style={styles.jobFieldBtn}
                        onPress={() =>
                          setActivePicker(
                            activePicker === "start" ? null : "start",
                          )
                        }
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.jobFieldText, { flex: 1 }]}>
                          {formatTime24(editStart)}
                        </Text>
                        <Clock size={16} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                    </View>
                    <View style={{ width: 12 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.jobFieldLabel}>END TIME (24H)</Text>
                      <TouchableOpacity
                        style={styles.jobFieldBtn}
                        onPress={() =>
                          setActivePicker(activePicker === "end" ? null : "end")
                        }
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.jobFieldText, { flex: 1 }]}>
                          {formatTime24(editEnd)}
                        </Text>
                        <Clock size={16} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {activePicker && (
                    <View>
                      <DateTimePicker
                        value={
                          activePicker === "date"
                            ? editDate
                            : activePicker === "start"
                            ? editStart
                            : editEnd
                        }
                        textColor="#FFFFFF"
                        themeVariant="dark"
                        mode={activePicker === "date" ? "date" : "time"}
                        is24Hour
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        onChange={(e, d) => {
                          if (Platform.OS !== "ios") setActivePicker(null);
                          if (!d) return;
                          if (activePicker === "date") setEditDate(d);
                          else if (activePicker === "start") setEditStart(d);
                          else setEditEnd(d);
                        }}
                      />
                      {Platform.OS === "ios" && (
                        <TouchableOpacity
                          style={styles.pickerDoneBtn}
                          onPress={() => setActivePicker(null)}
                        >
                          <Text style={styles.pickerDoneText}>Done</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {(() => {
                    const { hours, endsNextDay } = getEditRange();
                    const overLimit = hours > MAX_JOB_HOURS;
                    return (
                      <>
                        <View
                          style={[
                            styles.durationBox,
                            overLimit && styles.durationBoxError,
                          ]}
                        >
                          <Moon
                            size={18}
                            color={overLimit ? COLORS.danger : COLORS.success}
                          />
                          <Text style={[styles.durationText, { flex: 1 }]}>
                            Duration: {hours.toFixed(2)} hrs
                            {endsNextDay ? " (Overnight Shift)" : ""}
                          </Text>
                          <View style={styles.maxHoursPill}>
                            <Text style={styles.maxHoursPillText}>
                              Max {MAX_JOB_HOURS} hrs allowed
                            </Text>
                          </View>
                        </View>
                        {overLimit && (
                          <View style={styles.limitErrorRow}>
                            <AlertTriangle size={14} color={COLORS.danger} />
                            <Text style={styles.limitErrorText}>
                              You cannot update job hours {">"} {MAX_JOB_HOURS}{" "}
                              hrs.
                            </Text>
                          </View>
                        )}
                      </>
                    );
                  })()}
                </>
              ) : (
                (() => {
                  const { s: newS, e: newE } = getEditRange();
                  const fmt = (d: Date) =>
                    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(
                      d.getDate(),
                    )} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
                  const oldS = editOriginal?.start ?? newS;
                  const oldE = editOriginal?.end ?? newE;
                  const bd = editBreakdown || {};
                  const money = (...keys: string[]) => {
                    for (const k of keys) {
                      const v = bd?.[k];
                      if (v !== undefined && v !== null && !isNaN(Number(v))) {
                        return `$${Number(v).toFixed(2)}`;
                      }
                    }
                    return "—";
                  };
                  const rows: [string, string][] = [
                    ["Subtotal", money("subtotal", "sub_total")],
                    ["Discount", money("discount", "discount_amount")],
                    ["Net (ex. GST)", money("net", "net_amount", "net_ex_gst")],
                    ["GST", money("gst", "gst_amount")],
                    ["Total payable", money("total_payable", "total")],
                  ];
                  return (
                    <View>
                      <View style={styles.confirmTimesRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.confirmLabel}>Current time</Text>
                          <Text style={styles.confirmValue}>
                            {fmt(oldS)} – {fmt(oldE)}
                          </Text>
                        </View>
                        <View style={{ width: 12 }} />
                        <View style={{ flex: 1, alignItems: "flex-end" }}>
                          <Text style={styles.confirmLabel}>New time</Text>
                          <Text
                            style={[
                              styles.confirmValue,
                              { color: COLORS.primary, textAlign: "right" },
                            ]}
                          >
                            {fmt(newS)} – {fmt(newE)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.breakdownBox}>
                        <Text style={styles.breakdownTitle}>
                          Payment breakdown
                        </Text>
                        {rows.map(([label, value]) => (
                          <View key={label} style={styles.breakdownRow}>
                            <Text style={styles.breakdownLabel}>{label}</Text>
                            <Text style={styles.breakdownValue}>{value}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })()
              )}
            </ScrollView>

            <View style={styles.jobModalFooter}>
              <TouchableOpacity
                style={styles.jobCancelBtn}
                onPress={
                  editStep === "confirm"
                    ? () => setEditStep("edit")
                    : closeEditModal
                }
                disabled={savingEdit}
              >
                <Text style={styles.jobCancelText}>
                  {editStep === "confirm" ? "Back" : "Cancel"}
                </Text>
              </TouchableOpacity>
              {(() => {
                const overLimit = getEditRange().hours > MAX_JOB_HOURS;
                const disabled =
                  savingEdit || (editStep === "edit" && overLimit);
                return (
                  <TouchableOpacity
                    style={[styles.jobSaveBtn, disabled && { opacity: 0.5 }]}
                    onPress={
                      editStep === "confirm" ? handleSaveEdit : handleReviewEdit
                    }
                    disabled={disabled}
                    activeOpacity={0.85}
                  >
                    {savingEdit ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <>
                        <Check size={16} color="#fff" />
                        <Text style={styles.jobSaveText}>
                          {editStep === "confirm"
                            ? "Confirm & Update"
                            : "Save Changes"}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                );
              })()}
            </View>

            {renderJobActionToast()}
          </View>
        </View>
      </Modal>

      {/* Delete / Cancel Job Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        <View style={styles.jobModalOverlay}>
          <View style={styles.jobModalCard}>
            <GradientBox
              colors={["#3B0F0D", "#8B2A26"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.jobModalHeader}
            >
              <View style={styles.jobModalHeaderLeft}>
                <AlertTriangle size={20} color="#FCA5A5" />
                <Text style={styles.jobModalTitle}>Delete / Cancel Job</Text>
              </View>
              <TouchableOpacity
                style={styles.jobModalClose}
                onPress={closeDeleteModal}
                disabled={deleting}
              >
                <X size={18} color="#fff" />
              </TouchableOpacity>
            </GradientBox>

            <View style={styles.jobModalBody}>
              <Text style={styles.deleteQuestion}>
                Are you sure you want to cancel and delete this job?
              </Text>

              <View style={styles.deleteWarnBox}>
                <AlertCircle size={16} color={COLORS.danger} />
                <Text style={styles.deleteWarnText}>
                  This action will cancel the job hold/payment intent and
                  permanently remove this shift.
                </Text>
              </View>

              {actionShift && (
                <View style={styles.jobInfoBox}>
                  <Text style={styles.jobInfoSite} numberOfLines={2}>
                    {actionShift.siteName}
                  </Text>
                  {actionShift.address ? (
                    <View style={styles.jobInfoAddressRow}>
                      <MapPin size={13} color={COLORS.danger} />
                      <Text style={styles.jobInfoAddress}>
                        {actionShift.address}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.cardDivider} />
                  <View style={styles.deleteMetaRow}>
                    <View style={styles.deleteMetaItem}>
                      <CalendarDays size={14} color={COLORS.textSecondary} />
                      <Text style={styles.deleteMetaText}>
                        {actionShift.dateStr}
                      </Text>
                    </View>
                    <View style={styles.deleteMetaItem}>
                      <Clock size={14} color={COLORS.textSecondary} />
                      <Text style={styles.deleteMetaText}>
                        {actionShift.startTime} – {actionShift.endTime}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </View>

            <View style={styles.jobModalFooter}>
              <TouchableOpacity
                style={styles.jobCancelBtn}
                onPress={closeDeleteModal}
                disabled={deleting}
              >
                <Text style={styles.jobCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.jobDeleteBtn, deleting && { opacity: 0.7 }]}
                onPress={handleConfirmDelete}
                disabled={deleting}
                activeOpacity={0.85}
              >
                {deleting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Trash2 size={16} color="#fff" />
                    <Text style={styles.jobSaveText}>Yes, Delete Job</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {renderJobActionToast()}
          </View>
        </View>
      </Modal>

      {/* Shift Details Modal */}
      <Modal
        visible={showShiftModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowShiftModal(false)}
        statusBarTranslucent
      >
        <View style={styles.sheetOverlay}>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            onPress={() => setShowShiftModal(false)}
            activeOpacity={1}
          />

          <View
            style={[styles.sheetModal, { minHeight: "88%", maxHeight: "95%" }]}
          >
            <View style={detailStyles.modalHeader}>
              <View style={detailStyles.modalHeaderLeft}>
                <ShieldCheck size={24} color="#fff" />
                <Text style={detailStyles.modalHeaderTitle}>
                  Shift and Site Details
                </Text>
              </View>
              <TouchableOpacity
                style={detailStyles.closeCircle}
                onPress={() => setShowShiftModal(false)}
              >
                <Text style={detailStyles.closeX}>✕</Text>
              </TouchableOpacity>
            </View>

            {!selectedShift ? (
              <View
                style={{
                  flex: 1,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#fff", fontSize: 16 }}>
                  No shift data available
                </Text>
              </View>
            ) : (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={detailStyles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={detailStyles.cardsContainer}>
                  {/* Admin: summary tiles */}
                  {userType === "admin" && (
                    <View style={detailStyles.tileGrid}>
                      {[
                        {
                          label: "STATUS",
                          value: toTitleCase(
                            getStatusDisplayLabel(selectedShift.tag),
                          ),
                          icon: <Info size={16} color={COLORS.primary} />,
                        },
                        {
                          label: "TOTAL HOURS",
                          value: formatHoursToHHMM(selectedShift.hours),
                          icon: <Hourglass size={16} color={COLORS.primary} />,
                        },
                        {
                          label: "CREATED",
                          value: formatCreatedAt(selectedShift.createdAt),
                          icon: <Calendar size={16} color={COLORS.primary} />,
                        },
                        {
                          label: "JOB AMOUNT",
                          value: formatMoney(selectedShift.jobAmountRaw),
                          icon: <DollarSign size={16} color={COLORS.primary} />,
                        },
                      ].map((t) => (
                        <View key={t.label} style={detailStyles.tile}>
                          <View style={detailStyles.tileIcon}>{t.icon}</View>
                          <View style={{ flex: 1 }}>
                            <Text style={detailStyles.tileLabel}>
                              {t.label}
                            </Text>
                            <Text
                              style={detailStyles.tileValue}
                              numberOfLines={1}
                            >
                              {t.value}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Site Information */}
                  <DetailCard
                    icon={<Building2 size={20} color="#4B9EF5" />}
                    title="Site Information"
                    iconBg="rgba(75,158,245,0.25)"
                  >
                    <DetailRow
                      label="Site Name"
                      value={toTitleCase(selectedShift.siteName)}
                    />
                    <DetailRow
                      label="Address"
                      value={selectedShift.address || "N/A"}
                    />
                    <DetailRow
                      label="Job Type"
                      value={toTitleCase(selectedShift?.jobType) || "N/A"}
                    />
                  </DetailCard>

                  {/* Shift Information */}
                  <DetailCard
                    icon={<Timer size={20} color="#F5A623" />}
                    title="Shift Information"
                    iconBg="rgba(245,166,35,0.25)"
                  >
                    <DetailRow
                      label="Status"
                      value={(() => {
                        const label = getStatusDisplayLabel(selectedShift.tag);
                        const s = (label || "").toLowerCase();
                        if (
                          s.includes("waiting for payment") ||
                          s.includes("payment pending")
                        ) {
                          return label;
                        }
                        return toTitleCase(label);
                      })()}
                    />

                    {userType === "staff" &&
                      showAssignedByForShift(selectedShift) && (
                        <DetailRow
                          label="Assigned By"
                          value={toTitleCase(selectedShift.assignedByName)}
                        />
                      )}

                    {userType === "customer" &&
                      !!selectedShift.assignedByName && (
                        <DetailRow
                          label="Accepted By"
                          value={toTitleCase(selectedShift.assignedByName)}
                        />
                      )}

                    {userType === "admin" ? (
                      <>
                        <DetailRow
                          label="Start Time"
                          value={formatLongDateTime(selectedShift.rawStart)}
                        />
                        <DetailRow
                          label="End Time"
                          value={formatLongDateTime(selectedShift.rawEnd)}
                        />
                      </>
                    ) : (
                      <DetailRow
                        label="Shift Time"
                        value={`${selectedShift.startTime} - ${selectedShift.endTime}`}
                      />
                    )}

                    <DetailRow
                      label="Total Hours"
                      value={`${formatHoursToHHMM(selectedShift.hours)} hours`}
                    />

                    <DetailRow
                      label="Created At"
                      value={formatCreatedAt(selectedShift.createdAt)}
                    />
                    {userType !== "admin" && (
                      <DetailRow
                        label="Description"
                        value={
                          selectedShift.description ||
                          "No description available"
                        }
                      />
                    )}

                    {userType !== "admin" && (
                      <DetailRow
                        label="Required Documents"
                        value={
                          selectedShift.documents?.length
                            ? selectedShift.documents
                                .map((doc: string) => {
                                  const formatted = doc
                                    .replace(/_/g, " ")
                                    .replace(/\b\w/g, (c) => c.toUpperCase());

                                  switch (formatted) {
                                    case "White Card":
                                      return "White Card Required";
                                    case "Working With Children":
                                      return "Working With Children Check Required";
                                    default:
                                      return formatted;
                                  }
                                })
                                .join(", ")
                            : "No documents required"
                        }
                      />
                    )}
                  </DetailCard>

                  {/* ───────── Admin-only sections ───────── */}
                  {userType === "admin" && (
                    <>
                      {/* Client Details */}
                      <DetailCard
                        icon={<User size={20} color="#A855F7" />}
                        title="Client Details"
                        iconBg="rgba(168,85,247,0.22)"
                      >
                        <View style={detailStyles.personRow}>
                          {selectedShift.customer?.profile_image ? (
                            <Image
                              source={{
                                uri: selectedShift.customer.profile_image,
                              }}
                              style={detailStyles.avatar}
                            />
                          ) : (
                            <View style={detailStyles.avatarFallback}>
                              <Text style={detailStyles.avatarText}>
                                {getInitials(selectedShift.customer?.name)}
                              </Text>
                            </View>
                          )}
                          <Text
                            style={detailStyles.personName}
                            numberOfLines={2}
                          >
                            {selectedShift.customer?.name || "N/A"}
                          </Text>
                        </View>
                        <View style={detailStyles.iconRow}>
                          <Mail size={14} color={COLORS.primary} />
                          <Text style={detailStyles.rowLabel}>Email</Text>
                          <Text style={detailStyles.rowValue}>
                            {selectedShift.customer?.email || "N/A"}
                          </Text>
                        </View>
                        <View style={detailStyles.iconRow}>
                          <Phone size={14} color={COLORS.primary} />
                          <Text style={detailStyles.rowLabel}>Phone</Text>
                          <Text style={detailStyles.rowValue}>
                            {selectedShift.customer?.phone || "N/A"}
                          </Text>
                        </View>
                      </DetailCard>

                      {/* Assignment Details */}
                      <DetailCard
                        icon={<ShieldCheck size={20} color="#34C88A" />}
                        title="Assignment Details"
                        iconBg="rgba(52,200,138,0.22)"
                      >
                        <View style={detailStyles.personRow}>
                          <View style={detailStyles.avatarFallback}>
                            <Text style={detailStyles.avatarText}>
                              {getInitials(selectedShift.guardData?.name)}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={detailStyles.rowLabel}>
                              Assigned Staff
                            </Text>
                            <Text
                              style={detailStyles.personName}
                              numberOfLines={2}
                            >
                              {selectedShift.guardData?.name || "Unassigned"}
                            </Text>
                          </View>
                        </View>
                        <View style={detailStyles.iconRow}>
                          <DollarSign size={14} color={COLORS.primary} />
                          <Text style={detailStyles.rowLabel}>Job Amount</Text>
                          <Text style={detailStyles.rowValue}>
                            {formatMoney(selectedShift.jobAmountRaw)}
                          </Text>
                        </View>
                      </DetailCard>

                      {/* Description */}
                      <DetailCard
                        icon={<AlignLeft size={20} color={COLORS.primary} />}
                        title="Description"
                        iconBg="rgba(18,144,130,0.22)"
                      >
                        <Text style={detailStyles.bodyText}>
                          {selectedShift.description ||
                            "No description available"}
                        </Text>
                      </DetailCard>

                      {/* Required Documents */}
                      <DetailCard
                        icon={<FileCheck size={20} color={COLORS.primary} />}
                        title="Required Documents"
                        iconBg="rgba(18,144,130,0.22)"
                      >
                        {selectedShift.documents?.length ? (
                          <View style={detailStyles.chipWrap}>
                            {selectedShift.documents.map((doc: string) => (
                              <View key={doc} style={detailStyles.chip}>
                                <Text style={detailStyles.chipText}>
                                  {formatDocName(doc)}
                                </Text>
                              </View>
                            ))}
                          </View>
                        ) : (
                          <Text style={detailStyles.bodyText}>
                            No documents required
                          </Text>
                        )}
                      </DetailCard>
                    </>
                  )}
                </View>

                {/* Show Payment History only for customers, and only when payment is NOT pending */}
                {userType === "customer" &&
                  selectedShift &&
                  !(
                    (selectedShift.tag || "")
                      .toLowerCase()
                      .includes("waiting for payment") ||
                    (selectedShift.tag || "")
                      .toLowerCase()
                      .includes("payment pending") ||
                    (selectedShift.paymentStatus || "").toLowerCase() ===
                      "pending" ||
                    (selectedShift.jobStatus || "").toLowerCase() === "pending"
                  ) && (
                    <TouchableOpacity
                      style={styles.paymentHistoryBtn}
                      onPress={() => handleViewPaymentHistory(selectedShift.id)}
                      activeOpacity={0.85}
                    >
                      {loadingTransactions ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <CreditCard size={18} color="#fff" />
                          <Text style={styles.paymentHistoryBtnText}>
                            View Payment History
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}

                {/* Pay Now in details – only when contractor_invoice === 0 */}
                {userType === "customer" &&
                  (selectedShift.tag || "")
                    .toLowerCase()
                    .includes("waiting for payment") &&
                  Number(selectedShift.contractorInvoice) !== 1 && (
                    <TouchableOpacity
                      style={[
                        styles.closeBtn,
                        {
                          marginHorizontal: 16,
                          marginTop: 12,
                          backgroundColor: COLORS.primary,
                          borderColor: COLORS.primary,
                        },
                      ]}
                      onPress={() => handlePayNow(selectedShift)}
                    >
                      <Text style={[styles.closeText, { color: "#fff" }]}>
                        Pay Now
                      </Text>
                    </TouchableOpacity>
                  )}

                {userType === "admin" &&
                  !["completed", "complete", "cancelled", "canceled"].includes(
                    String(selectedShift.jobStatus || "")
                      .trim()
                      .toLowerCase(),
                  ) && (
                    <View style={detailStyles.adminActions}>
                      <TouchableOpacity
                        style={[
                          styles.actionBtn,
                          styles.actionBtnEdit,
                          { flex: 1 },
                        ]}
                        onPress={() => {
                          const s = selectedShift;
                          setShowShiftModal(false);
                          openEditModal(s);
                        }}
                        activeOpacity={0.85}
                      >
                        <Pencil size={14} color={COLORS.primary} />
                        <Text
                          style={[
                            styles.actionBtnText,
                            { color: COLORS.primary },
                          ]}
                        >
                          Edit Times
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.actionBtn,
                          styles.actionBtnDelete,
                          { flex: 1 },
                        ]}
                        onPress={() => {
                          const s = selectedShift;
                          setShowShiftModal(false);
                          openDeleteModal(s);
                        }}
                        activeOpacity={0.85}
                      >
                        <Trash2 size={14} color={COLORS.danger} />
                        <Text
                          style={[
                            styles.actionBtnText,
                            { color: COLORS.danger },
                          ]}
                        >
                          Delete Job
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}

                {/* <TouchableOpacity
                  style={[
                    styles.closeBtn,
                    { marginHorizontal: 16, marginTop: 12, marginBottom: 30 },
                  ]}
                  onPress={() => setShowShiftModal(false)}
                >
                  <Text style={styles.closeText}>
                    {userType === "admin" ? "Close Window" : "Close"}
                  </Text>
                </TouchableOpacity> */}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Transaction History Details Modal */}
      <Modal
        visible={showTransactionModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTransactionModal(false)}
      >
        <View style={styles.paymentOverlay}>
          <View style={[styles.paymentModalCard, { maxWidth: 420 }]}>
            <View
              style={[
                styles.paymentModalTopBar,
                { backgroundColor: COLORS.primary },
              ]}
            />

            <View style={styles.paymentModalHeader}>
              <View
                style={[
                  styles.paymentIconCircle,
                  { backgroundColor: COLORS.primaryGlow },
                ]}
              >
                <CreditCard size={30} color={COLORS.primary} />
              </View>
              <Text style={styles.paymentModalTitle}>Payment History</Text>
              <Text style={styles.paymentModalSubtitle}>
                Transaction details retrieved successfully.
              </Text>
            </View>

            {shiftTransactions.length === 0 ? (
              <View style={{ paddingHorizontal: 24, paddingBottom: 24 }}>
                <Text
                  style={{
                    textAlign: "center",
                    color: "#7B8B88",
                    fontSize: 13,
                  }}
                >
                  No transaction records found for this shift.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={{ maxHeight: 380 }}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingBottom: 10,
                }}
                showsVerticalScrollIndicator={false}
              >
                {shiftTransactions.map((tx: any) => (
                  <View
                    key={tx.id || Math.random()}
                    style={styles.paymentJobCard}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        marginBottom: 6,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: COLORS.primary,
                        }}
                      >
                        Transaction ID: #{tx.id}
                      </Text>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: tx.status === "held" ? "#F59E0B" : "#10B981",
                        }}
                      >
                        Status: {toTitleCase(tx.status)}
                      </Text>
                    </View>

                    <View style={detailStyles.row}>
                      <Text style={detailStyles.rowLabel}>Total Amount</Text>
                      <Text
                        style={[
                          detailStyles.rowValue,
                          { color: "#0F1514", fontWeight: "700" },
                        ]}
                      >
                        ${tx.total_amount} {tx.currency}
                      </Text>
                    </View>
                    <View style={detailStyles.row}>
                      <Text style={detailStyles.rowLabel}>Service Fee</Text>
                      <Text
                        style={[detailStyles.rowValue, { color: "#2A3836" }]}
                      >
                        ${tx.service_fee}
                      </Text>
                    </View>
                    <View style={detailStyles.row}>
                      <Text style={detailStyles.rowLabel}>Payment Option</Text>
                      <Text
                        style={[detailStyles.rowValue, { color: "#2A3836" }]}
                      >
                        {toTitleCase(tx.payment_option)}
                      </Text>
                    </View>
                    <View style={[detailStyles.row, { borderBottomWidth: 0 }]}>
                      <Text style={detailStyles.rowLabel}>Date</Text>
                      <Text
                        style={[detailStyles.rowValue, { color: "#2A3836" }]}
                      >
                        {formatCreatedAt(tx.created_at)}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}

            <View style={{ padding: 20, paddingTop: 10 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowTransactionModal(false)}
                style={styles.paymentCloseBtn}
              >
                <Text style={styles.paymentCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Waiting for Payment Jobs Modal – only contractor_invoice === 0 jobs */}
      <Modal
        visible={showPaymentModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={styles.paymentOverlay}>
          <View style={styles.paymentModalCard}>
            <View style={styles.paymentModalTopBar} />

            <View style={styles.paymentModalHeader}>
              <View style={styles.paymentIconCircle}>
                <Text style={{ fontSize: 30 }}>💳</Text>
              </View>
              <Text style={styles.paymentModalTitle}>
                {pendingPaymentJobs.length > 1
                  ? `${pendingPaymentJobs.length} Jobs Awaiting Payment`
                  : "Job Accepted"}
              </Text>
              <Text style={styles.paymentModalSubtitle}>
                {pendingPaymentJobs.length > 1
                  ? "These jobs have been accepted by a Resource Partner. Please complete payment for each to confirm the shift."
                  : "Your job has been accepted by the Staffoo Resource Partner. Please process the payment."}
              </Text>
            </View>

            {pendingPaymentJobs.length === 0 ? (
              <View style={{ paddingHorizontal: 24, paddingBottom: 20 }}>
                <Text
                  style={{
                    textAlign: "center",
                    color: "#7B8B88",
                    fontSize: 13,
                  }}
                >
                  No jobs are currently waiting for payment.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={{ maxHeight: 340 }}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingBottom: 6,
                }}
                showsVerticalScrollIndicator={false}
              >
                {pendingPaymentJobs.map((job) => (
                  <View key={job.id} style={styles.paymentJobCard}>
                    <Text style={styles.paymentJobSite} numberOfLines={1}>
                      {job.siteName || "Unnamed Site"}
                    </Text>
                    {job.jobType ? (
                      <Text style={styles.paymentJobType} numberOfLines={1}>
                        {toTitleCase(job.jobType)}
                      </Text>
                    ) : null}

                    <View style={styles.paymentJobMetaRow}>
                      <Text style={styles.paymentJobMetaText}>
                        {job.dateStr}
                      </Text>
                      <Text style={styles.paymentJobMetaText}>
                        {job.startTime} – {job.endTime}
                      </Text>
                    </View>

                    {job.jobAmount && !isNaN(Number(job.jobAmount)) ? (
                      <Text style={styles.paymentJobAmount}>
                        ${Number(job.jobAmount).toFixed(2)}
                      </Text>
                    ) : null}

                    <View style={styles.paymentJobBtnRow}>
                      <TouchableOpacity
                        style={styles.paymentDetailsBtn}
                        onPress={() => {
                          setShowPaymentModal(false);
                          openShiftModal(job);
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.paymentDetailsBtnText}>
                          Details
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.paymentPayBtn,
                          !job.paymentIntentId && { opacity: 0.5 },
                        ]}
                        onPress={() => handlePayNow(job)}
                        activeOpacity={0.85}
                        disabled={!job.paymentIntentId}
                      >
                        <Text style={styles.paymentPayBtnText}>Pay Now</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}

            <View style={{ padding: 20, paddingTop: 10 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowPaymentModal(false)}
                style={styles.paymentCloseBtn}
              >
                <Text style={styles.paymentCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const detailStyles = StyleSheet.create({
  modalHeader: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  modalHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  modalHeaderTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#fff",
  },
  closeCircle: {
    width: 25,
    height: 25,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeX: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  scrollContent: {
    paddingBottom: 20,
  },
  cardsContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 12,
  },
  card: {
    backgroundColor: "#1E2937",
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: "#2A3836",
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
    gap: 10,
  },
  iconCircle: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#E3EAE8",
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: "#2A3836",
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#2A3836",
  },
  rowLabel: {
    fontSize: 11,
    color: "#9AA9A6",
    fontWeight: "500",
  },
  rowValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "#F1F5F9",
    textAlign: "right",
    flex: 1,
  },
  // ── admin-only ──
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: "48%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#1E2937",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#2A3836",
    padding: 10,
  },
  tileIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(18,144,130,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  tileLabel: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: "#9AA9A6",
  },
  tileValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#F1F5F9",
    marginTop: 2,
  },
  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  avatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#2A3544",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#9AA9A6", fontWeight: "800", fontSize: 14 },
  personName: { flex: 1, fontSize: 15, fontWeight: "800", color: "#F1F5F9" },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#2A3836",
  },
  bodyText: {
    fontSize: 13,
    color: "#E3EAE8",
    lineHeight: 19,
    paddingVertical: 6,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 6,
  },
  chip: {
    backgroundColor: "rgba(18,144,130,0.16)",
    borderWidth: 1,
    borderColor: "rgba(18,144,130,0.45)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { color: "#4FD1C5", fontSize: 12, fontWeight: "700" },
  adminActions: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 14,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fixedHeader: {
    backgroundColor: COLORS.background,
    paddingBottom: 5,
  },
  scroll: { flex: 1 },
  heroTextContainer: {
    flex: 1,
    marginLeft: 10,
    justifyContent: "center",
  },
  hero: {
    paddingTop: Platform.OS === "ios" ? 5 : 15,
    paddingBottom: 10,
    paddingHorizontal: Platform.OS === "ios" ? 0 : 10,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderColor: COLORS.cardBorder,
    height: Platform.OS === "ios" ? 140 : undefined,
  },
  heroInner: {
    width: "100%",
    paddingHorizontal: 10,
  },
  heroGlowDot: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: COLORS.primaryGlow,
    top: -70,
    right: -50,
    opacity: 0.5,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  heroBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 2,
  },
  heroSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  statBox: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: COLORS.textSecondary,
    letterSpacing: 0.6,
  },
  statValue: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.text,
    flexShrink: 1,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 8,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  searchInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    padding: 0,
  },
  weekNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  weekArrow: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  datePill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.primary,
    flexShrink: 1,
    flexGrow: 1,
    marginHorizontal: 8,
    minHeight: 34,
  },
  dateText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primary,
    textAlign: "center",
    flexShrink: 1,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionSubTitle: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.textMuted,
    marginTop: 2,
  },
  countBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  countText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  paymentBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(239,68,68,0.12)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.4)",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginHorizontal: 12,
    marginBottom: 12,
  },
  paymentBannerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  paymentBannerIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(239,68,68,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  paymentBannerText: {
    color: "#F87171",
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
  },
  paymentBannerAction: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "800",
  },
  cardList: {
    paddingHorizontal: 12,
    gap: 12,
    flexDirection: "column",
    marginBottom: 50,
    paddingBottom: 20,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    marginTop: 40,
  },
  centerText: {
    marginTop: 16,
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: "center",
  },
  shiftCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  statusStrip: { height: 4, width: "100%" },
  siteCardInner: {
    padding: 14,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  siteName: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    flex: 1,
    marginRight: 8,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  addressText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    flex: 1,
  },
  acceptedByPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
    gap: 6,
    marginBottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.45)",
    backgroundColor: "rgba(167,139,250,0.14)",
  },
  acceptedByLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.purple,
  },
  acceptedByName: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.purple,
  },
  metaChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.text,
  },
  cardDivider: {
    borderTopWidth: 0.5,
    borderColor: COLORS.cardBorder,
    marginBottom: 12,
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  guardWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  guardAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  guardAvatarText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  guardLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  guardName: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "600",
    maxWidth: 120,
  },
  cardActionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  actionBtnDetails: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  actionBtnEdit: {
    backgroundColor: "rgba(18,144,130,0.10)",
    borderColor: COLORS.primaryBorder,
  },
  actionBtnDelete: {
    backgroundColor: COLORS.dangerBg,
    borderColor: "rgba(248,113,113,0.35)",
  },
  actionBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  jobModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  jobModalCard: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  jobModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  jobModalHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  jobModalTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },
  jobModalClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  jobModalBody: {
    padding: 18,
  },
  jobInfoBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  jobInfoTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  jobInfoSite: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  jobIdPill: {
    backgroundColor: COLORS.primaryGlow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  jobIdPillText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: "700",
  },
  jobInfoAddressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 6,
  },
  jobInfoAddress: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  jobFieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 6,
    marginTop: 4,
  },
  jobFieldBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 12,
  },
  jobFieldText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
  },
  jobTimeRow: {
    flexDirection: "row",
  },
  pickerDoneBtn: {
    alignSelf: "flex-end",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  pickerDoneText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  durationBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(52,200,138,0.10)",
    borderWidth: 1,
    borderColor: "rgba(52,200,138,0.35)",
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
  },
  durationText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  durationBoxError: {
    backgroundColor: "rgba(248,113,113,0.10)",
    borderColor: "rgba(248,113,113,0.45)",
  },
  maxHoursPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.5)",
    backgroundColor: "rgba(248,113,113,0.15)",
  },
  maxHoursPillText: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "800",
  },
  limitErrorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  limitErrorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  confirmTimesRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  confirmLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 2,
  },
  confirmValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  breakdownBox: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    padding: 14,
  },
  breakdownTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 8,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  breakdownLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  breakdownValue: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  jobModalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  jobCancelBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  jobCancelText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  jobSaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    minWidth: 150,
  },
  jobDeleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: "#D1344A",
    minWidth: 150,
  },
  jobSaveText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
  },
  deleteQuestion: {
    color: COLORS.text,
    fontSize: 15,
    marginBottom: 14,
  },
  deleteWarnBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.35)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  deleteWarnText: {
    flex: 1,
    color: "#FCA5A5",
    fontSize: 13,
    lineHeight: 18,
  },
  deleteMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  deleteMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  deleteMetaText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  jobToast: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    zIndex: 1000,
    elevation: 30,
    backgroundColor: "#1e2937",
    borderLeftWidth: 7,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 15,
  },
  jobToastTitle: { color: "#fff", fontSize: 15, fontWeight: "700" },
  jobToastText: { color: "#E3EAE8", fontSize: 13, marginTop: 4 },
  viewBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  viewBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: {
    fontSize: 11,
    fontWeight: "800",
  },
  cardPayNowBtn: {
    flexDirection: "row",
    backgroundColor: "#EF4444",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },
  cardPayNowText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  downloadBtn: {
    flexDirection: "row",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },
  downloadText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  paymentHistoryBtn: {
    flexDirection: "row",
    backgroundColor: "#2A3836",
    borderWidth: 1,
    borderColor: "#5E6F6C",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 16,
  },
  paymentHistoryBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  loadMoreBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  loadMoreBtnDisabled: {
    opacity: 0.7,
  },
  loadMoreText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    width: "86%",
    alignItems: "stretch",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 16,
    textAlign: "center",
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  dateInputBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateInputText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
  },
  modalBtnRow: {
    flexDirection: "row",
    marginTop: 22,
  },
  modalBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  modalBtnGhost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 20,
  },
  modalBtnText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "600",
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  sheetModal: {
    backgroundColor: "#0A0F0E",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    minHeight: "75%",
    maxHeight: "92%",
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  closeBtn: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E3EAE8",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  closeText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#141C1B",
  },
  paymentOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  paymentModalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    elevation: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  paymentModalTopBar: {
    height: 6,
    backgroundColor: "#EF4444",
  },
  paymentModalHeader: {
    alignItems: "center",
    paddingHorizontal: 15,
    paddingTop: 10,
    paddingBottom: 10,
  },
  paymentIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 30,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  paymentModalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F1514",
    textAlign: "center",
    marginBottom: 2,
  },
  paymentModalSubtitle: {
    fontSize: 11,
    lineHeight: 16,
    color: "#7B8B88",
    textAlign: "center",
  },
  paymentJobCard: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 10,
    marginBottom: 5,
  },
  paymentJobSite: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0F1514",
    marginBottom: 2,
  },
  paymentJobType: {
    fontSize: 11,
    color: "#7B8B88",
    marginBottom: 5,
  },
  paymentJobMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  paymentJobMetaText: {
    fontSize: 11,
    color: "#7B8B88",
    fontWeight: "600",
  },
  paymentJobAmount: {
    fontSize: 16,
    fontWeight: "800",
    color: "#087F72",
    marginBottom: 10,
  },
  paymentJobBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
  paymentDetailsBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderRadius: 7,
    paddingVertical: 7,
    alignItems: "center",
  },
  paymentDetailsBtnText: {
    color: "#2A3836",
    fontSize: 12,
    fontWeight: "700",
  },
  paymentPayBtn: {
    flex: 1,
    backgroundColor: "#EF4444",
    borderRadius: 7,
    paddingVertical: 7,
    alignItems: "center",
  },
  paymentPayBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  paymentCloseBtn: {
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
  },
  paymentCloseBtnText: {
    color: "#2A3836",
    fontSize: 14,
    fontWeight: "700",
  },
});
