

import React, { useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  SafeAreaView,
  Image,
  TouchableWithoutFeedback,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  Files,
  ArrowLeft,
  Lock,
  Check,
  X,
  User,
  Info,
  Scale,
  CreditCard,
  Send,
} from "lucide-react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import {
  postJob,
  getUserProfile,
  holdPayment as holdPaymentAPI,
  getAuthToken,
  BASE_URL,
  JobPostPayload,
} from "../services/authApi";
import { CardField, createPaymentMethod } from "@stripe/stripe-react-native";

// ─── Types ────────────────────────────────────────────────────────────────────
interface RateSlot {
  day: number;
  night: number;
}

interface RatesConfig {
  charge: Record<string, RateSlot>;
}

interface ShiftSegment {
  label: string;
  hours: number;
  payRate: number;
  chargeRate: number;
}

interface CostBreakdown {
  chargeTotal: number;
  guardHours: number;
  breakdown: ShiftSegment[];
  totalShiftHours: number;
}

type PaymentPlan = "full" | "split";

type Card = {
  card_holder_name: string;
  card_number: string;
  expiry_month: string;
  expiry_year: string;
  payment_method_id?: string;
};

type JobTask = { id?: number; title?: string; completed?: boolean };

type RouteParams = {
  jobData?: {
    title?: string;
    category?: string;
    shifts?: Array<{
      date: Date;
      startTime: Date;
      endTime: Date;
      guardsCount: number;
    }>;
    startDate?: Date;
    startTime?: Date;
    endDate?: Date;
    endTime?: Date;
    location?: string;
    description?: string;
    lat?: number;
    lng?: number;
    guardsCount?: number;
    job_location_state?: string;
    jobLocationState?: string;
    tasks?: JobTask[];
    jobLevel?: string | number;
    totalManHours?: number;
    subtotal?: number;
    gstAmount?: number;
    totalQuotation?: number;
    discountAmount?: number;
    payableNow?: number;
    splitAmount?: number;
    totalAmount?: number;
    stateMatch?: boolean | null;
  };
  estimate?: {
    minPrice: number;
    maxPrice: number;
    isSegmented: boolean;
  };
  uploadedFileUrls?: string[];
  uploadedFileNames?: string[];
  selectedDocuments?: string[];
};

const courierFont = Platform.select({
  ios: "Courier New",
  android: "monospace",
});

const SEGMENT_LABELS: Record<string, string> = {
  weekday_day: "Mon–Fri (Day 06:00–18:00)",
  weekday_night: "Mon–Fri (Night 18:00–06:00)",
  sat_day: "Saturday (06:00–18:00)",
  sat_night: "Saturday (18:00–06:00)",
  sun_day: "Sunday (06:00–18:00)",
  sun_night: "Sunday (18:00–06:00)",
  pub_holi_day: "Public Holiday (Day 06:00–18:00)",
  pub_holi_night: "Public Holiday (Night 18:00–06:00)",
};

const DAY_TYPE_LABELS: Record<string, string> = {
  weekday: "Mon–Fri",
  sat: "Saturday",
  sun: "Sunday",
  pub_holi: "Public Holiday",
};

function getDayType(d: Date): string {
  const day = d.getDay();
  if (day === 0) return "sun";
  if (day === 6) return "sat";
  return "weekday";
}

function getSlot(hour: number): "day" | "night" {
  return hour >= 6 && hour < 18 ? "day" : "night";
}

function nextBoundary(t: Date): Date {
  const h = t.getHours();
  const n = new Date(t);
  n.setSeconds(0, 0);
  if (h < 6) {
    n.setHours(6, 0, 0, 0);
  } else if (h < 18) {
    n.setHours(18, 0, 0, 0);
  } else {
    n.setDate(n.getDate() + 1);
    n.setHours(0, 0, 0, 0);
  }
  return n;
}

function parseLocalDateTime(value: any): Date {
  if (value instanceof Date) return new Date(value);
  if (typeof value === "string") {
    const match = value.match(
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
    );
    if (match) {
      const [, year, month, day, hour, minute, second] = match;
      return new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second || "0"),
        0,
      );
    }
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  const parsed = new Date(value);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

function normalizeShift(shift: any) {
  const start = parseLocalDateTime(shift.startTime);
  let end = parseLocalDateTime(shift.endTime);

  if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end <= start) {
    end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
  }

  return {
    ...shift,
    startTime: start,
    endTime: end,
    guardsCount: Number(shift.guardsCount || 1),
  };
}

function calcBreakdown(shiftsInput: any[], r: RatesConfig): CostBreakdown {
  if (!shiftsInput?.length) {
    return { chargeTotal: 0, guardHours: 0, breakdown: [], totalShiftHours: 0 };
  }

  const hMap = new Map<string, number>();
  const order: string[] = [];

  let totalGuardHours = 0;
  let totalShiftHours = 0;

  shiftsInput.forEach((shift) => {
    const normalized = normalizeShift(shift);
    const guards = Math.max(1, Number(normalized.guardsCount || 1));
    const startDt = normalized.startTime;
    const endDt = normalized.endTime;

    if (
      isNaN(startDt.getTime()) ||
      isNaN(endDt.getTime()) ||
      endDt <= startDt
    ) {
      return;
    }

    const shiftClockHours = (endDt.getTime() - startDt.getTime()) / 3_600_000;
    totalShiftHours += shiftClockHours;
    totalGuardHours += shiftClockHours * guards;

    let cursor = new Date(startDt);
    while (cursor < endDt) {
      const boundary = nextBoundary(cursor);
      const segEnd = boundary < endDt ? boundary : endDt;
      const segHours = (segEnd.getTime() - cursor.getTime()) / 3_600_000;
      if (segHours <= 0) break;

      const key = `${getDayType(cursor)}_${getSlot(cursor.getHours())}`;
      if (!hMap.has(key)) {
        hMap.set(key, 0);
        order.push(key);
      }
      hMap.set(key, (hMap.get(key) ?? 0) + segHours * guards);
      cursor = new Date(segEnd);
    }
  });

  const dayTypeOrder: string[] = [];
  order.forEach((k) => {
    const dayType = k.split("_").slice(0, -1).join("_");
    if (!dayTypeOrder.includes(dayType)) dayTypeOrder.push(dayType);
  });

  let totalCharge = 0;
  const bd: ShiftSegment[] = [];

  dayTypeOrder.forEach((dayType) => {
    const dayHours = hMap.get(`${dayType}_day`) ?? 0;
    const nightHours = hMap.get(`${dayType}_night`) ?? 0;
    const dayRate = r.charge[dayType]?.day ?? 0;
    const nightRate = r.charge[dayType]?.night ?? 0;

    if (dayRate === nightRate) {
      const mergedHours = dayHours + nightHours;
      if (mergedHours > 0) {
        totalCharge += mergedHours * dayRate;
        bd.push({
          label: DAY_TYPE_LABELS[dayType] ?? dayType,
          hours: mergedHours,
          payRate: 0,
          chargeRate: dayRate,
        });
      }
      return;
    }

    if (dayHours > 0) {
      totalCharge += dayHours * dayRate;
      bd.push({
        label: SEGMENT_LABELS[`${dayType}_day`] ?? `${dayType}_day`,
        hours: dayHours,
        payRate: 0,
        chargeRate: dayRate,
      });
    }
    if (nightHours > 0) {
      totalCharge += nightHours * nightRate;
      bd.push({
        label: SEGMENT_LABELS[`${dayType}_night`] ?? `${dayType}_night`,
        hours: nightHours,
        payRate: 0,
        chargeRate: nightRate,
      });
    }
  });

  return {
    chargeTotal: totalCharge,
    guardHours: totalGuardHours,
    breakdown: bd,
    totalShiftHours,
  };
}

// ─── Theme Palette (Teal & Lime Dark Modern) ─────────────────────────────────
const COLORS = {
  background: "#070B0A",
  surface: "#0F1614",
  card: "#141E1C",
  cardBorder: "rgba(8, 127, 114, 0.22)",

  // Brand Colors
  teal: "#087F72",
  tealDark: "#055950",
  tealGlow: "rgba(8, 127, 114, 0.25)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166, 190, 78, 0.20)",

  // Neutral High Contrast Text
  text: "#FFFFFF",
  textSecondary: "#A3B8B4",
  textMuted: "#607571",

  // Functional Colors
  danger: "#FF5252",
  dangerBg: "rgba(255, 82, 82, 0.12)",
  warning: "#FFB300",
  warningBg: "rgba(255, 179, 0, 0.12)",
};

const ON_PRIMARY = "#FFFFFF";
const ON_LIME = "#070B0A";
const RAISED_BG = "rgba(255, 255, 255, 0.04)";
const RAISED_BORDER = "rgba(255, 255, 255, 0.10)";

const ACCENT_TEAL = COLORS.teal;
const ACCENT_LIME = COLORS.lime;
const BORDER_COLOR = COLORS.cardBorder;

export default function ReviewConfirmScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const {
    jobData = {},
    uploadedFileUrls = [],
    uploadedFileNames = [],
    selectedDocuments = [],
    estimate,
  } = (route.params || {}) as RouteParams;

  const LOGO = require("../assets/staffoo.png");
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rates, setRates] = useState<RatesConfig | null>(null);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [matchedRateRow, setMatchedRateRow] = useState<any>(null);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>("full");
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [savedCards, setSavedCards] = useState<Card[]>([]);
  const [selectedSavedIndex, setSelectedSavedIndex] = useState(0);
  const [paymentTab, setPaymentTab] = useState<"saved" | "new">("saved");
  const [cardError, setCardError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [cardComplete, setCardComplete] = useState(false);
  const [cardHolderName, setCardHolderName] = useState("");
  const [nameError, setNameError] = useState("");
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const isStateNotMatched = jobData.stateMatch === false;
  const contractorInvoice = jobData.stateMatch === true ? 1 : 0;
  const minPrice = Number(estimate?.minPrice ?? 0);
  const maxPrice = Number(estimate?.maxPrice ?? 0);
  const isSegmented = !!estimate?.isSegmented;
  const pad = (n: number) => String(n).padStart(2, "0");
  const JOB_REGION = "metro";

  const getCategoryDisplay = (cat?: string) => {
    const map: Record<string, string> = {
      "event-security": "Event Security",
      "static-security": "Static Security Guard",
      "corporate-security": "Corporate Security",
      "site-patrol": "Site Patrol Security",
      others: "Others",
    };
    return map[cat ?? ""] ?? cat ?? "Not specified";
  };

  const capitalizeAllWords = (text = "") =>
    text
      .split(/(\s+|\/|\(|\))/)
      .map((part) =>
        !part.match(/[a-zA-Z]/)
          ? part
          : part
              .split(" ")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
              .join(" "),
      )
      .join("");

  const handleCardHolderName = (text: string) => {
    const cleaned = text.replace(/[^a-zA-Z\s.-]/g, "");
    setCardHolderName(cleaned);
    if (cleaned.trim().length === 0) {
      setNameError("");
      return;
    }
    setNameError(cleaned.trim().length < 3 ? "Please enter valid name" : "");
  };

  const handleCardChange = (d: any) => {
    setCardComplete(!!d.complete);
    if (d.error) {
      setCardError(d.error.message);
    } else {
      setCardError("");
    }
  };

  const isPaymentReady = () => {
    return cardHolderName.trim().length >= 3 && cardComplete;
  };

  const getPaymentMethodId = async (): Promise<{
    id: string;
    holderName: string;
  } | null> => {
    setCardError("");
    const holderName = cardHolderName.trim();

    if (!holderName || holderName.length < 3) {
      setCardError("Card holder name is required.");
      return null;
    }
    if (!cardComplete) {
      setCardError("Please complete card details.");
      return null;
    }

    const { paymentMethod, error } = await createPaymentMethod({
      paymentMethodType: "Card",
      paymentMethodData: {
        billingDetails: { name: holderName },
      },
    });

    if (error) {
      setCardError(error.message || "Failed to create payment method");
      return null;
    }

    return { id: paymentMethod!.id, holderName };
  };

  const getChargeAmount = (total: number) => {
    return parseFloat(
      (selectedPlan === "full" ? total : total * 0.5).toFixed(2),
    );
  };

  const holdPayment = async (
    pmId: string,
    holderName: string,
  ): Promise<string> => {
    const user = JSON.parse((await AsyncStorage.getItem("user"))!);
    const formattedShifts = (jobData.shifts || []).map((shift: any) => {
      const s = new Date(shift.startTime);
      const e = new Date(shift.endTime);
      return {
        start: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(
          s.getDate(),
        )}T${pad(s.getHours())}:${pad(s.getMinutes())}`,
        end: `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(
          e.getDate(),
        )}T${pad(e.getHours())}:${pad(e.getMinutes())}`,
        numberOfGuards: Number(shift.guardsCount || jobData.guardsCount || 1),
        region: JOB_REGION,
      };
    });

    const payload = {
      region: JOB_REGION,
      user_id: user.id,
      card_holder_name: holderName,
      payment_method_id: pmId,
      payment_option: selectedPlan,
      charge_amount: getChargeAmount(totalIncGST),
      shifts: formattedShifts,
      job_level: Number(jobData.jobLevel ?? 1),
      number_of_guards: jobData.guardsCount || 1,
      requires_110_buffer: true,
    };

    const res = await holdPaymentAPI(payload);
    if (!res?.success) throw new Error(res?.message || "Payment hold failed.");
    return res.payment.payment_intent_id;
  };

  const submitJob = async (intentId: string | null) => {
    const user = JSON.parse((await AsyncStorage.getItem("user"))!);

    const parseLocalDate = (value: any): Date => {
      if (!value) return new Date();
      if (value instanceof Date) return value;

      if (typeof value === "string") {
        if (value.includes("T")) return new Date(value);

        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          const [y, m, d] = value.split("-").map(Number);
          return new Date(y, m - 1, d);
        }
      }

      return new Date(value);
    };

    const formatTime = (ds: string) => {
      const d = new Date(ds);
      return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const getStateFromAddress = (address: string): string => {
      if (!address) return "";

      const upper = address.toUpperCase();

      const pakistanMap: Record<string, string> = {
        PUNJAB: "punjab",
        SINDH: "sindh",
        "KHYBER PAKHTUNKHWA": "khyber pakhtunkhwa",
        KPK: "khyber pakhtunkhwa",
        BALOCHISTAN: "balochistan",
        "AZAD KASHMIR": "azad kashmir",
        "GILGIT BALTISTAN": "gilgit baltistan",

        LAHORE: "punjab",
        KARACHI: "sindh",
        ISLAMABAD: "islamabad capital territory",
        RAWALPINDI: "punjab",
        FAISALABAD: "punjab",
        MULTAN: "punjab",
        PESHAWAR: "khyber pakhtunkhwa",
        QUETTA: "balochistan",
      };

      const australiaMap: Record<string, string> = {
        VIC: "vic",
        VICTORIA: "vic",
        NSW: "nsw",
        "NEW SOUTH WALES": "nsw",
        QLD: "qld",
        QUEENSLAND: "qld",
        WA: "wa",
        "WESTERN AUSTRALIA": "wa",
        SA: "sa",
        "SOUTH AUSTRALIA": "sa",
        TAS: "tas",
        TASMANIA: "tas",
        ACT: "act",
        NT: "nt",
      };

      const parts = address
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);

      for (let i = parts.length - 1; i >= 0; i--) {
        const part = parts[i].toUpperCase();

        for (const [key, value] of Object.entries(pakistanMap)) {
          if (part.includes(key)) {
            return value;
          }
        }

        for (const [key, value] of Object.entries(australiaMap)) {
          if (part.includes(key)) {
            return value;
          }
        }
      }

      for (const [key, value] of Object.entries(pakistanMap)) {
        if (upper.includes(key)) {
          return value;
        }
      }

      for (const [key, value] of Object.entries(australiaMap)) {
        if (upper.includes(key)) {
          return value;
        }
      }

      if (upper.includes("PAKISTAN")) return "pakistan";
      if (upper.includes("AUSTRALIA")) return "australia";

      const lastPart = parts[parts.length - 1];
      if (lastPart && lastPart.length > 2 && !/^\d+$/.test(lastPart)) {
        return lastPart.toLowerCase();
      }

      return "";
    };

    const extractedState =
      jobData.jobLocationState || getStateFromAddress(jobData.location || "");

    const formattedShifts = (jobData.shifts || []).map((shift: any) => {
      const s = parseLocalDate(shift.startTime);
      let e = parseLocalDate(shift.endTime);

      if (e <= s) {
        e = new Date(e.getTime() + 24 * 60 * 60 * 1000);
      }

      return {
        start: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(
          s.getDate(),
        )}T${pad(s.getHours())}:${pad(s.getMinutes())}`,
        end: `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(
          e.getDate(),
        )}T${pad(e.getHours())}:${pad(e.getMinutes())}`,
        numberOfGuards: Number(shift.guardsCount || 1),
        region: JOB_REGION,
      };
    });

    const filteredDocuments = (selectedDocuments || []).filter(
      (doc: string) => {
        const normalized = doc.toLowerCase().replace(/[_-]/g, " ").trim();
        return normalized !== "security license";
      },
    );

    const payload: JobPostPayload & { region: string } = {
      region: JOB_REGION,
      user_id: user.id,
      job_type: jobData.category || "others",
      description: jobData.description || "No description provided",
      address: jobData.location || "Not specified",
      coordinates: `${jobData.lat},${jobData.lng}`,
      state: extractedState || "open",
      posting_type: "broadcast",
      shifts: formattedShifts,
      job_level: Number(jobData.jobLevel ?? 1),
      payment_option: selectedPlan,
      job_location_state: extractedState,
      is_document: filteredDocuments.length > 0,
      document_list: uploadedFileUrls || [],
      document_types: filteredDocuments,
      job_instruction: jobData.description || "",
      tasks: (jobData.tasks || []).map((t: any) => ({
        task: t.task || t.title || "",
        task_start: t.task_start || formatTime(t.startTime),
        task_end: t.task_end || formatTime(t.endTime),
      })),
      payment_intent_id: isStateNotMatched
        ? "admin_override_no_payment"
        : intentId,
      contractor_invoice: contractorInvoice,
      ...(isStateNotMatched
        ? {
            financials: {
              estimated_min: parseFloat(minPrice.toFixed(2)),
              estimated_max: parseFloat(maxPrice.toFixed(2)),
              is_segmented: isSegmented,
            },
          }
        : {
            financials: {
              base_total_inc_gst: parseFloat(totalIncGST.toFixed(2)),
              discount_applied: selectedPlan === "full" ? discountAmount : 0,
              amount_to_charge_today: parseFloat(ctaAmount.toFixed(2)),
              balance_deferred:
                selectedPlan === "split"
                  ? parseFloat((totalIncGST * 0.5).toFixed(2))
                  : 0,
            },
          }),
    };

    return postJob(payload);
  };

  const handlePayment = async () => {
    if (processing) return;
    setProcessing(true);
    setCardError("");
    try {
      const pm = await getPaymentMethodId();
      if (!pm) {
        setProcessing(false);
        return;
      }
      const intentId = await holdPayment(pm.id, pm.holderName);
      const response = await submitJob(intentId);
      Toast.show({
        type: "success",
        text1: "Job Posted!",
        text2: response?.message || "Job posted successfully.",
        position: "bottom",
      });
      setPaymentModalVisible(false);
      navigation.reset({
        index: 0,
        routes: [
          {
            name: "MainTabs" as const,
            state: {
              routes: [
                {
                  name: "Applications" as const,
                },
              ],
            },
          } as never,
        ],
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err.message || "Something went wrong.";
      setCardError(msg);
      Toast.show({
        type: "error",
        text1: "Payment Failed",
        text2: msg,
        position: "bottom",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleAcceptAndPostUnmatched = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const response = await submitJob("admin_override_no_payment");
      Toast.show({
        type: "success",
        text1: "Job Posted!",
        text2: response?.message || "Job posted successfully.",
        position: "bottom",
      });
      setConfirmModalVisible(false);
      navigation.reset({
        index: 0,
        routes: [
          {
            name: "MainTabs" as const,
            state: {
              routes: [
                {
                  name: "Applications" as const,
                },
              ],
            },
          } as never,
        ],
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err.message || "Something went wrong.";
      Toast.show({
        type: "error",
        text1: "Post Failed",
        text2: msg,
        position: "bottom",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditDetails = () => {
    (navigation as any).navigate("MainTabs", {
      screen: "CreateJob",
      params: {
        isEdit: true,
        jobData: jobData,
      },
    });
  };

  useEffect(() => {
    if (isStateNotMatched) {
      setRatesLoading(false);
      return;
    }

    (async () => {
      try {
        const token = await getAuthToken();
        if (!token) throw new Error("No auth token");

        const res = await axios.get(`${BASE_URL}/get-chargerates`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (
          !res.data?.success ||
          !Array.isArray(res.data?.data) ||
          res.data.data.length === 0
        ) {
          throw new Error("Invalid rates response");
        }

        const jobLevelNum = parseInt(String(jobData.jobLevel ?? "1"), 10) || 1;
        const matched =
          res.data.data.find(
            (item: any) => parseInt(String(item.level), 10) === jobLevelNum,
          ) ?? res.data.data[0];

        const r = matched;
        setMatchedRateRow(r);
        const builtRates: RatesConfig = {
          charge: {
            weekday: {
              day: Number(r.def_metro_mon_to_fri_day_rate || 0),
              night: Number(r.def_metro_mon_to_fri_night_rate || 0),
            },
            fri: {
              day: Number(r.def_metro_mon_to_fri_day_rate || 0),
              night: Number(r.def_metro_mon_to_fri_night_rate || 0),
            },
            sat: {
              day: Number(r.def_metro_sat_day_rate || 0),
              night: Number(r.def_metro_sat_night_rate || 0),
            },
            sun: {
              day: Number(r.def_metro_sun_day_rate || 0),
              night: Number(r.def_metro_sun_night_rate || 0),
            },
            pub_holi: {
              day: Number(r.def_metro_pub_holi_day_rate || 0),
              night: Number(r.def_metro_pub_holi_night_rate || 0),
            },
          },
        };

        setRates(builtRates);
      } catch (e: any) {
        const msg =
          e.response?.data?.message || e.message || "Failed to load rates";
        setRatesError(msg);
      } finally {
        setRatesLoading(false);
      }
    })();
  }, [jobData.jobLevel, isStateNotMatched]);

  const costBreakdown = useMemo(() => {
    const shifts = Array.isArray(jobData.shifts)
      ? jobData.shifts.map(normalizeShift)
      : [];

    if (!rates || !shifts.length) {
      return {
        chargeTotal: 0,
        guardHours: 0,
        breakdown: [],
        totalShiftHours: 0,
      };
    }
    return calcBreakdown(shifts, rates);
  }, [rates, jobData.shifts]);

  const totalBillableHours = costBreakdown.guardHours;
  const subtotal = costBreakdown.chargeTotal;
  const discountAmount = parseFloat((subtotal * 0.05).toFixed(2));
  const discountedSubtotal = parseFloat((subtotal - discountAmount).toFixed(2));
  const gst = parseFloat((discountedSubtotal * 0.1).toFixed(2));
  const fullPayAmount = parseFloat((discountedSubtotal + gst).toFixed(2));
  const gstNoDiscount = parseFloat((subtotal * 0.1).toFixed(2));
  const splitTotalIncGST = parseFloat((subtotal + gstNoDiscount).toFixed(2));
  const splitUpfront = parseFloat((splitTotalIncGST * 0.5).toFixed(2));
  const totalIncGST =
    selectedPlan === "full" ? fullPayAmount : splitTotalIncGST;
  const ctaAmount = selectedPlan === "full" ? fullPayAmount : splitUpfront;

  const openPaymentModal = () => {
    if (!acceptedPolicy) {
      Alert.alert("Required", "Please agree to the Terms & Conditions first.");
      return;
    }

    setPaymentModalVisible(true);
    setCardError("");
    setProcessing(false);
    setCardHolderName("");
    setCardComplete(false);
    setNameError("");

    (async () => {
      try {
        const u = await AsyncStorage.getItem("user");
        const userId = u ? JSON.parse(u).id : null;
        if (!userId) {
          setPaymentTab("new");
          return;
        }
        const profile = await getUserProfile(userId);
        if (profile?.success && profile?.data?.customer?.bank_details) {
          const parsed = JSON.parse(profile.data.customer.bank_details || "[]");
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSavedCards(parsed);
            setSelectedSavedIndex(0);
            setPaymentTab("saved");
            setCardHolderName(parsed[0].card_holder_name || "");
          } else {
            setSavedCards([]);
            setPaymentTab("new");
          }
        } else {
          setSavedCards([]);
          setPaymentTab("new");
        }
      } catch {
        setSavedCards([]);
        setPaymentTab("new");
      }
    })();
  };

  const openConfirmModalUnmatched = () => {
    if (!acceptedPolicy) {
      Alert.alert("Required", "Please agree to the Terms & Conditions first.");
      return;
    }
    setConfirmModalVisible(true);
  };

  const CLIENT_TERMS_META = {
    title: "Customer / Client Terms of Service & Booking Agreement",
    version: "3.0 (2026 Legal Release)",
    operatedBy: "Capital Services Pty Ltd",
    abn: "48 613 317 838",
    registeredOffice: "21 Tanglewood Bvd, Truganina VIC 3029, Australia",
  };

  const CLIENT_TERMS_SECTIONS = [
    {
      number: "1",
      title: "Nature of Platform & Unrestricted Subcontracting Rights",
      body: `1.1 Technology Platform: Staffoo provides specialized Workforce Management (WFM) and Customer Relationship Management (CRM) technology enabling Clients to book, schedule, and coordinate security guarding, crowd control, and asset protection services.

1.2 Absolute Discretion to Fulfill via Resource Partners: The Client acknowledges and agrees that Capital Services Pty Ltd reserves the absolute right and discretion at all times to fulfill any booking requirement either directly or by engaging, assigning, or subcontracting the shift to an independent, licensed third-party security provider or staffing agency ("Resource Partner").

1.3 Jurisdictional & Licence Capacity Disclaimer: The existence or holding of a Master Security Licence or Labour Hire Licence by Capital Services Pty Ltd in any specific State or Territory shall not obligate Capital Services Pty Ltd to act as the principal direct service provider. In all jurisdictions and under all operational circumstances:
• Capital Services Pty Ltd may assign bookings to an authorized, fully licensed Resource Partner.
• Where a booking is assigned to a Resource Partner, the legal obligation for on-site security execution sits with the Resource Partner, and Staffoo acts as the technology platform and billing agent.
• The Client shall not hold Capital Services Pty Ltd liable for exercising its commercial right to utilize Resource Partners to fulfill booking requests.`,
    },
    {
      number: "2",
      title: "Bookings, Payment Holds & Automatic Settlement",
      body: `2.1 Payment Authorization: Upon requesting shift or roster coverage, the Client authorizes Staffoo to place an authorization hold or pre-charge on their designated payment method (processed securely via Stripe) for the full estimated booking total.

2.2 Escrow-Style Payment Release: Funds are held securely via the payment gateway upon shift completion. The Client is granted a twenty-four (24) hour review window post-shift to confirm digital timesheets or log an operational dispute via the Platform.

2.3 Automatic Confirmation: If no dispute or confirmation is lodged within twenty-four (24) hours post-shift, the shift timesheet is deemed automatically approved, and funds will be permanently released to the fulfilling provider.

2.4 Invoicing & Billing Agency: In instances where a Resource Partner fulfills the shift, invoices for the security guarding services are generated by or on behalf of the Resource Partner (under their Master Security Licence and ABN), with Staffoo acting as an authorized billing, collection, and technology intermediary agent.`,
    },
    {
      number: "3",
      title: "Client Workplace Health & Safety (WHS) Obligations",
      body: `3.1 Statutory Compliance: The Client must maintain a safe work environment compliant with all applicable Commonwealth, State, and Territory Workplace Health and Safety (WHS / OHS) legislation (including model WHS laws and the Occupational Health and Safety Act 2004 (Vic)).`,
    },
    {
      number: "4",
      title: "Cancellations, Shift Modifications & Disputes",
      body: `4.1 Minimum Notice Cancellation Fees: Cancellations made within the mandatory minimum notice window (as specified during the booking checkout flow) will attract a standardized cancellation fee to cover administrative overheads and guard mobilization costs.

4.2 Dispute Resolution Protocol: Operational disputes regarding guard attendance or performance must be submitted via the Platform within 24 hours post-shift, supported by time-stamped evidence. Staffoo will mediate disputes in good faith utilizing automated GPS geofencing, clock-in timestamps, and platform audit logs.`,
    },
    {
      number: "5",
      title: "Non-Solicitation & Anti-Poaching",
      body: `5.1 Non-Circumvention Period: The Client agrees that during active platform usage and for a period of six (6) months following the completion of any booking, it will not directly or indirectly engage, employ, solicit, or contract with any Resource Partner or individual guard introduced to the Client via Staffoo, outside of the Platform.`,
    },
    {
      number: "6",
      title: "Limitation of Liability, Statutory Warranties & Indemnity",
      body: `6.1 Australian Consumer Law (ACL): Nothing in these Terms excludes, restricts, or modifies any statutory guarantee, right, or remedy implied by Schedule 2 of the Competition and Consumer Act 2010 (Cth) that cannot be lawfully excluded.

6.2 Intermediary Liability Exclusion: To the maximum extent permitted by Australian law, where a booking is fulfilled by a Resource Partner, Staffoo excludes all liability for property damage, theft, personal injury, or indirect/consequential losses arising from the acts or omissions of the Resource Partner or its personnel.`,
    },
    {
      number: "7",
      title: "Governing Law & Jurisdiction",
      body: `7.1 Governing Law: These Terms are governed by and construed in accordance with the laws of the State of Victoria, Australia. The parties submit to the exclusive jurisdiction of the courts operating in Victoria.`,
    },
  ];

  const CLIENT_TERMS_INTRO = `These Customer Terms of Service ("Terms") govern the access to and use of the Staffoo web dashboard, mobile applications, and booking infrastructure (collectively, the "Platform"), operated by Capital Services Pty Ltd (ABN 48 613 317 838). By requesting, booking, or managing security personnel or workforce services through Staffoo, the user ("Client") agrees to be bound by these Terms.`;

  if (ratesLoading)
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ACCENT_TEAL} />
        <Text style={styles.loadingText}>Loading quotation data…</Text>
      </View>
    );

  if (!isStateNotMatched && (ratesError || !rates))
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          Cannot load rates:{"\n"}
          {ratesError}
        </Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() =>
            (navigation as any).navigate("MainTabs", {
              screen: "CreateJob",
            })
          }
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleEditDetails}
            style={styles.headerIconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <ChevronLeft size={22} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Review and Confirm</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Job Details Card */}
          <View style={styles.card}>
            <View style={styles.cardSectionHeader}>
              <View style={styles.sectionAccentBar} />
              <Text style={styles.sectionTitle}>Job Details</Text>
            </View>
            {[
              {
                label: "Job Type",
                value:
                  jobData.title ||
                  capitalizeAllWords(getCategoryDisplay(jobData.category)),
              },
              { label: "Location", value: jobData.location || "Not specified" },
              {
                label: "Description",
                value: jobData.description || "No description provided",
              },
            ].map(({ label, value }) => (
              <View style={styles.detailRow} key={label}>
                <Text style={styles.label}>{label}</Text>
                <View style={styles.inputCard}>
                  <Text style={styles.inputCardText}>{value}</Text>
                </View>
              </View>
            ))}
            {uploadedFileUrls.length > 0 && (
              <View style={styles.detailRow}>
                <Text style={styles.label}>Attachments</Text>
                <View style={styles.inputCard}>
                  {uploadedFileUrls.map((url, i) => (
                    <View
                      key={i}
                      style={[
                        styles.attachmentRow,
                        i === 0 && { marginTop: 0 },
                      ]}
                    >
                      <Files size={16} color={ACCENT_LIME} />
                      <Text style={styles.attachmentText} numberOfLines={1}>
                        {uploadedFileNames[i] ||
                          url.split("/").pop() ||
                          `File ${i + 1}`}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>

          {/* Schedule Summary Card */}
          <View style={styles.card}>
            <View style={styles.cardSectionHeader}>
              <View style={styles.sectionAccentBar} />
              <Text style={styles.sectionTitle}>Schedule Summary</Text>
            </View>
            <View style={styles.scheduleContainer}>
              {jobData.shifts?.length ? (
                jobData.shifts.map((shift: any, index: number) => {
                  const start = new Date(shift.startTime);
                  const end = new Date(shift.endTime);
                  const isNextDay =
                    end.getDate() !== start.getDate() ||
                    end.getMonth() !== start.getMonth();
                  return (
                    <View key={index} style={styles.shiftChip}>
                      <Text style={styles.shiftDate}>
                        {start.toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </Text>
                      <View style={styles.timeContainer}>
                        <Text style={styles.timeText}>
                          {start.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                          })}
                        </Text>
                        <Text style={styles.arrow}>→</Text>
                        <Text style={styles.timeText}>
                          {end.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                          })}
                        </Text>
                        {isNextDay && (
                          <Text style={styles.nextDayTag}>+1d</Text>
                        )}
                      </View>
                      <View style={styles.guardsBadge}>
                        <User size={13} color={ACCENT_LIME} />
                        <Text style={styles.guardsCount}>
                          {shift.guardsCount || 1}
                        </Text>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.noShiftsText}>No shifts added</Text>
              )}
            </View>
          </View>

          {isStateNotMatched ? (
            /* UNMATCHED STATE FLOW: Estimate UI */
            <View style={styles.estimateCard}>
              <View style={styles.estimateHeaderRow}>
                <CreditCard size={18} color={ACCENT_LIME} />
                <Text style={styles.estimateHeading}>Job Estimate</Text>
              </View>

              <View style={styles.infoBox}>
                <Info size={16} color={ACCENT_TEAL} style={{ marginTop: 1 }} />
                <Text style={styles.infoBoxText}>
                  No payment is required at this stage. Once the estimated range
                  is accepted, the job will be broadcast. You will be notified
                  when payment is required.
                </Text>
              </View>

              <View style={styles.priceRangeBox}>
                <Scale size={36} color={ACCENT_LIME} />
                <Text style={styles.priceRangeTitle}>
                  Estimated Price Range
                </Text>
                <Text style={styles.priceRangeSubtitle}>
                  {isSegmented
                    ? "This location uses segmented day/night rates."
                    : "This location doesn't use segmented day/night rates. The final price will fall within this range."}
                </Text>
                <Text style={styles.priceRangeValue}>
                  ${minPrice.toFixed(2)} – ${maxPrice.toFixed(2)}
                </Text>
              </View>
            </View>
          ) : (
            /* MATCHED STATE FLOW: Full Quotation Breakdown & Split Payment Options */
            <>
              {/* Quotation Breakdown */}
              <View style={styles.rateCard}>
                <View style={styles.rateMainHeader}>
                  <View style={styles.sectionAccentBar} />
                  <Text style={styles.rateMainTitle}>Quotation Breakdown</Text>
                </View>

                {costBreakdown.breakdown.length === 0 ? (
                  <Text style={styles.noDataText}>
                    No breakdown available — check shift dates and times.
                  </Text>
                ) : (
                  <>
                    {costBreakdown.breakdown.map((item, i) => (
                      <View key={i} style={styles.rateSegmentCard}>
                        <View style={styles.rowItem}>
                          <Text style={styles.rowLabel}>Service</Text>
                          <View style={styles.valueWrap}>
                            <Text style={styles.rowValue}>{item.label}</Text>
                          </View>
                        </View>

                        <View style={styles.detailsRow}>
                          <View style={styles.detailColumn}>
                            <Text style={styles.rowLabel}>Billable Hours</Text>
                            <Text style={styles.detailValue}>
                              {item.hours.toFixed(2)}
                            </Text>
                          </View>
                          <View style={styles.detailColumn}>
                            <Text style={styles.rowLabel}>Unit Price</Text>
                            <Text style={styles.detailValue}>
                              ${item.chargeRate.toFixed(2)}
                            </Text>
                          </View>
                          <View style={styles.detailColumn}>
                            <Text style={styles.rowLabel}>Subtotal</Text>
                            <Text style={styles.detailValueBold}>
                              ${(item.chargeRate * item.hours).toFixed(2)}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ))}

                    {/* Receipt-style totals block */}
                    <View style={styles.receiptCard}>
                      <View style={styles.receiptRow}>
                        <Text style={styles.receiptLabel}>Subtotal</Text>
                        <Text style={styles.receiptValue}>
                          ${subtotal.toFixed(2)}
                        </Text>
                      </View>

                      {selectedPlan === "full" && discountAmount > 0 && (
                        <>
                          <View style={styles.receiptRow}>
                            <Text style={styles.receiptDiscountLabel}>
                              Discount (5%)
                            </Text>
                            <Text style={styles.receiptDiscountValue}>
                              -${discountAmount.toFixed(2)}
                            </Text>
                          </View>

                          <View style={styles.receiptDashedDivider} />

                          <View style={styles.receiptRow}>
                            <Text style={styles.receiptLabel}>
                              Discounted Subtotal
                            </Text>
                            <Text style={styles.receiptValue}>
                              ${discountedSubtotal.toFixed(2)}
                            </Text>
                          </View>
                        </>
                      )}

                      <View style={styles.receiptRow}>
                        <Text style={styles.receiptLabel}>GST</Text>
                        <Text style={styles.receiptValue}>
                          $
                          {selectedPlan === "full"
                            ? gst.toFixed(2)
                            : gstNoDiscount.toFixed(2)}
                        </Text>
                      </View>

                      {selectedPlan === "split" && (
                        <View style={styles.receiptRow}>
                          <Text style={styles.receiptLabel}>
                            Split Payment (50% now)
                          </Text>
                          <Text style={styles.receiptValue}>
                            ${splitUpfront.toFixed(2)}
                          </Text>
                        </View>
                      )}

                      <View style={styles.receiptDashedDivider} />

                      <View style={styles.receiptRow}>
                        <Text style={styles.receiptTotalLabel}>Total</Text>
                        <Text style={styles.receiptTotalValue}>
                          ${totalIncGST.toFixed(2)}
                        </Text>
                      </View>

                      <View style={styles.receiptThickDivider} />

                      <View style={styles.receiptDueRow}>
                        <Text style={styles.receiptDueLabel}>Due Now</Text>
                        <Text style={styles.receiptDueValue}>
                          ${ctaAmount.toFixed(2)}
                        </Text>
                      </View>
                    </View>
                  </>
                )}
              </View>

              {/* Payment Options Selection */}
              <View style={styles.paymentOptionsCard}>
                <View style={styles.paymentOptionsHeader}>
                  <View style={styles.sectionAccentBar} />
                  <Text style={styles.paymentOptionsTitle}>
                    Payment Options
                  </Text>
                </View>
                <View style={styles.paymentOptionsRow}>
                  {(["full", "split"] as PaymentPlan[]).map((plan) => (
                    <TouchableOpacity
                      key={plan}
                      style={[
                        styles.planCard,
                        selectedPlan === plan && styles.planCardSelected,
                      ]}
                      onPress={() => setSelectedPlan(plan)}
                      activeOpacity={0.85}
                    >
                      {selectedPlan === plan && (
                        <View style={styles.planSelectedDot}>
                          <Check size={10} color={ON_LIME} />
                        </View>
                      )}
                      <View style={styles.planTitleRow}>
                        <Text
                          style={[
                            styles.planName,
                            selectedPlan === plan && styles.planNameSelected,
                          ]}
                        >
                          {plan === "full"
                            ? "Pay In Full"
                            : "Split Payment (50/50)"}
                        </Text>
                        {plan === "full" && (
                          <View style={styles.saveBadge}>
                            <Text style={styles.saveBadgeText}>Save 5%</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.planDesc}>
                        {plan === "full"
                          ? "Pay the total amount now and receive an instant 5% discount on your booking."
                          : "Pay 50% upfront to secure guards. The remaining 50% is charged upon shift completion."}
                      </Text>
                      <View style={styles.planAmountRow}>
                        <Text
                          style={[
                            styles.planAmount,
                            selectedPlan === plan && styles.planAmountSelected,
                          ]}
                        >
                          $
                          {plan === "full"
                            ? fullPayAmount.toFixed(2)
                            : splitUpfront.toFixed(2)}
                        </Text>
                        <Text style={styles.planAmountLabel}>
                          {plan === "full" ? " Total" : " Upfront"}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </>
          )}

          {/* Terms Agreement Checkbox */}
          <TouchableOpacity
            style={styles.policyContainer}
            onPress={() => setAcceptedPolicy(!acceptedPolicy)}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.checkbox,
                acceptedPolicy && styles.checkboxChecked,
              ]}
            >
              {acceptedPolicy && <Check size={13} color={ON_LIME} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.policyText}>
                I agree to the{" "}
                <Text
                  style={styles.policyLink}
                  onPress={(e) => {
                    e.stopPropagation();
                    setShowPolicyModal(true);
                  }}
                >
                  Terms & Conditions
                </Text>
              </Text>
              {!isStateNotMatched && (
                <Text style={styles.noteText}>
                  *Note: A 10% incidental authorisation hold may be applied by
                  Stripe to cover potential unplanned overtime. The hold will be
                  released after completion of the shift.
                </Text>
              )}
            </View>
          </TouchableOpacity>

          {/* Primary Submit CTA */}
          {isStateNotMatched ? (
            <TouchableOpacity
              style={[
                styles.reviewEstimateButton,
                (!acceptedPolicy || isSubmitting) && styles.disabledButton,
              ]}
              onPress={openConfirmModalUnmatched}
              disabled={!acceptedPolicy || isSubmitting}
              activeOpacity={0.9}
            >
              <Send size={18} color={ON_PRIMARY} style={{ marginRight: 8 }} />
              <Text style={styles.reviewEstimateButtonText}>
                Review Estimate & Post
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.payNowButton,
                (!acceptedPolicy || isSubmitting) && styles.disabledButton,
              ]}
              onPress={openPaymentModal}
              disabled={!acceptedPolicy || isSubmitting}
              activeOpacity={0.9}
            >
              <Lock size={18} color={ON_PRIMARY} style={{ marginRight: 8 }} />
              <Text style={styles.payNowText}>
                {selectedPlan === "full"
                  ? `Pay $${fullPayAmount.toFixed(2)} & Post Job`
                  : `Pay $${splitUpfront.toFixed(2)} & Post Job`}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.editButton}
            onPress={handleEditDetails}
            activeOpacity={0.85}
          >
            <ArrowLeft size={18} color={ACCENT_TEAL} />
            <Text style={styles.editButtonText}>Edit Details</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Terms Modal */}
        <Modal
          visible={showPolicyModal}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setShowPolicyModal(false)}
        >
          <SafeAreaView style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.headerLeft}>
                <Image
                  source={LOGO}
                  style={styles.modalLogo}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.modalTitle}>Privacy Policy & Terms</Text>
                  <Text style={styles.modalSubtitle}>
                    Staffoo • Legal Documents
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setShowPolicyModal(false)}
                style={styles.closeBtn}
                activeOpacity={0.7}
              >
                <X size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.highlightedInfo}>
                <Text style={styles.metaTitle}>{CLIENT_TERMS_META.title}</Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Version</Text>
                  <Text style={styles.metaValue}>
                    {CLIENT_TERMS_META.version}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Operated by</Text>
                  <Text style={styles.metaValue}>
                    {CLIENT_TERMS_META.operatedBy}
                  </Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>ABN</Text>
                  <Text style={styles.metaValue}>{CLIENT_TERMS_META.abn}</Text>
                </View>
                <View style={[styles.metaRow, { marginBottom: 0 }]}>
                  <Text style={styles.metaLabel}>Registered office</Text>
                  <Text style={styles.metaValue}>
                    {CLIENT_TERMS_META.registeredOffice}
                  </Text>
                </View>
              </View>

              <Text style={styles.policyBodyText}>{CLIENT_TERMS_INTRO}</Text>

              {CLIENT_TERMS_SECTIONS.map((section) => (
                <View key={section.number} style={styles.termsSection}>
                  <View style={styles.termsSectionHeader}>
                    <View style={styles.termsNumberBadge}>
                      <Text style={styles.termsNumberText}>
                        {section.number}
                      </Text>
                    </View>
                    <Text style={styles.termsSectionTitle}>
                      {section.title}
                    </Text>
                  </View>
                  <Text style={styles.termsSectionBody}>{section.body}</Text>
                </View>
              ))}

              <Text style={styles.lastUpdated}>
                {CLIENT_TERMS_META.operatedBy} • ABN {CLIENT_TERMS_META.abn}
              </Text>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.acceptBtn}
                activeOpacity={0.85}
                onPress={() => {
                  setAcceptedPolicy(true);
                  setShowPolicyModal(false);
                }}
              >
                <Check size={18} color={ON_LIME} style={{ marginRight: 8 }} />
                <Text style={styles.acceptBtnText}>
                  I Accept the Terms & Privacy Policy
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Modal>

        {/* Unmatched State Confirmation Modal */}
        <Modal
          visible={confirmModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => !isSubmitting && setConfirmModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.confirmModalCard}>
              <View style={styles.confirmModalHeader}>
                <Text style={styles.confirmModalTitle}>
                  Confirm Estimated Price
                </Text>
                <TouchableOpacity
                  onPress={() => !isSubmitting && setConfirmModalVisible(false)}
                  disabled={isSubmitting}
                >
                  <X size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              <Text style={styles.confirmModalSubtitle}>
                This job's final price will fall within the estimated range
                below.
              </Text>

              <View style={styles.confirmPriceBox}>
                <Text style={styles.confirmPriceCategory}>
                  {jobData.category || "Job"}
                </Text>
                <Text style={styles.confirmPriceValue}>
                  ${minPrice.toFixed(2)} – ${maxPrice.toFixed(2)}
                </Text>
              </View>

              <Text style={styles.confirmModalNote}>
                No payment is required at this stage. Once the job is accepted,
                the final payment invoice will be emailed to you and published
                in the app, where you can complete the payment process.
              </Text>

              <View style={styles.confirmModalActions}>
                <TouchableOpacity
                  style={[
                    styles.acceptPostBtn,
                    isSubmitting && styles.disabledButton,
                  ]}
                  onPress={handleAcceptAndPostUnmatched}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color={ON_PRIMARY} />
                  ) : (
                    <Text style={styles.acceptPostBtnText}>
                      Accept Price & Post Job
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Payment Modal */}
        <Modal
          visible={paymentModalVisible}
          animationType="slide"
          transparent
          onRequestClose={() => !processing && setPaymentModalVisible(false)}
        >
          <TouchableWithoutFeedback
            onPress={() => !processing && setPaymentModalVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View style={pmStyles.container}>
                  <View style={pmStyles.headerRow}>
                    <View>
                      <Text style={pmStyles.title}>Complete Payment</Text>
                      <Text style={pmStyles.subtitle}>
                        Direct secure payment to the service provider.
                      </Text>
                    </View>
                    {/* <View style={pmStyles.securedBadge}>
                      <Lock size={12} color={ACCENT_LIME} />
                      <Text style={pmStyles.securedText}>
                        Secured By{" "}
                        <Text style={pmStyles.stripeBlue}>Stripe</Text>
                      </Text>
                    </View> */}
                  </View>

                  <TouchableOpacity
                    style={pmStyles.closeBtn}
                    onPress={() => !processing && setPaymentModalVisible(false)}
                    disabled={processing}
                  >
                    <X size={20} color={COLORS.textSecondary} />
                  </TouchableOpacity>

                  <View style={pmStyles.amountBar}>
                    <Text style={pmStyles.amountBarTitle} numberOfLines={1}>
                      {jobData.title ||
                        capitalizeAllWords(
                          getCategoryDisplay(jobData.category),
                        ) ||
                        "Security Service"}
                    </Text>
                    <Text style={pmStyles.amountBarValue}>
                      $
                      {(selectedPlan === "full"
                        ? fullPayAmount
                        : splitUpfront
                      ).toFixed(2)}
                    </Text>
                  </View>

                  <Text style={pmStyles.sectionLabel}>Payment Method</Text>

                  <View style={pmStyles.tabRow}>
                    {(["saved", "new"] as const).map((tab) => (
                      <TouchableOpacity
                        key={tab}
                        style={[
                          pmStyles.tabBtn,
                          paymentTab === tab
                            ? pmStyles.tabBtnActive
                            : pmStyles.tabBtnInactive,
                        ]}
                        onPress={() => {
                          setPaymentTab(tab);
                          setCardError("");
                          if (tab === "saved" && savedCards.length > 0) {
                            setCardHolderName(
                              savedCards[selectedSavedIndex]
                                ?.card_holder_name || "",
                            );
                          } else if (tab === "new") {
                            setCardHolderName("");
                            setCardComplete(false);
                          }
                        }}
                      >
                        <Text
                          style={[
                            pmStyles.tabLabel,
                            paymentTab === tab
                              ? pmStyles.tabLabelActive
                              : pmStyles.tabLabelInactive,
                          ]}
                        >
                          {tab === "saved"
                            ? "Use Saved Card"
                            : "Enter New Card"}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {paymentTab === "saved" && (
                    <ScrollView
                      style={pmStyles.savedCardsScroll}
                      contentContainerStyle={pmStyles.savedCardsContent}
                      showsVerticalScrollIndicator={false}
                    >
                      {savedCards.length === 0 ? (
                        <Text style={pmStyles.noCardsText}>
                          No saved cards available. Please enter new card
                          details below.
                        </Text>
                      ) : (
                        <View style={pmStyles.savedCardsBox}>
                          {savedCards.map((item, index) => (
                            <TouchableOpacity
                              key={index}
                              style={[
                                pmStyles.savedCardRow,
                                selectedSavedIndex === index &&
                                  pmStyles.savedCardRowSelected,
                              ]}
                              onPress={() => {
                                setSelectedSavedIndex(index);
                                setCardHolderName(item.card_holder_name || "");
                              }}
                            >
                              <View
                                style={[
                                  pmStyles.radio,
                                  selectedSavedIndex === index &&
                                    pmStyles.radioActive,
                                ]}
                              >
                                {selectedSavedIndex === index && (
                                  <View style={pmStyles.radioDot} />
                                )}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={pmStyles.cardName}>
                                  {item.card_holder_name?.toUpperCase()}
                                </Text>
                                <Text style={pmStyles.cardNumber}>
                                  {item.card_number?.slice(0, 4)} **** ****{" "}
                                  {item.card_number?.slice(-4)}
                                </Text>
                                {item.expiry_month && item.expiry_year && (
                                  <Text style={pmStyles.cardExpiry}>
                                    Expires {item.expiry_month}/
                                    {item.expiry_year}
                                  </Text>
                                )}
                              </View>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </ScrollView>
                  )}

                  <Text style={pmStyles.sectionLabel}>Card Details</Text>

                  <TextInput
                    placeholder="Card Holder Name"
                    value={cardHolderName}
                    onChangeText={handleCardHolderName}
                    autoCapitalize="words"
                    style={[
                      pmStyles.input,
                      nameError ? { borderColor: COLORS.danger } : null,
                    ]}
                    placeholderTextColor={COLORS.textMuted}
                  />
                  {nameError ? (
                    <Text style={pmStyles.fieldError}>{nameError}</Text>
                  ) : null}

                  <CardField
                    postalCodeEnabled={false}
                    placeholders={{ number: "Card number", cvc: "CVC" }}
                    cardStyle={{
                      backgroundColor: "#141E1C", // Explicit valid hex
                      textColor: "#FFFFFF", // Explicit valid hex
                      borderColor: "#087F72", // Use solid hex instead of rgba if Android throws
                      borderWidth: 1,
                      borderRadius: 10,
                      fontSize: 15,
                      placeholderColor: "#607571", // Explicit valid hex
                    }}
                    style={pmStyles.cardField}
                    onCardChange={handleCardChange}
                  />

                  {cardError ? (
                    <Text style={pmStyles.cardErrorText}>{cardError}</Text>
                  ) : null}

                  <Text style={pmStyles.poweredBy}>
                    Powered By <Text style={pmStyles.stripeBlue}>Stripe</Text>
                  </Text>

                  <View style={pmStyles.actionRow}>
                    <TouchableOpacity
                      style={[
                        pmStyles.payBtn,
                        (!isPaymentReady() || processing) &&
                          pmStyles.payBtnDisabled,
                      ]}
                      onPress={handlePayment}
                      disabled={!isPaymentReady() || processing}
                    >
                      {processing ? (
                        <ActivityIndicator color={ON_PRIMARY} />
                      ) : (
                        <Text style={pmStyles.payBtnText}>
                          Pay $
                          {(selectedPlan === "full"
                            ? fullPayAmount
                            : splitUpfront
                          ).toFixed(2)}
                        </Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={pmStyles.cancelBtn}
                      onPress={() =>
                        !processing && setPaymentModalVisible(false)
                      }
                      disabled={processing}
                    >
                      <Text style={pmStyles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

// ─── Payment Modal Styles ─────────────────────────────────────────────────────
const pmStyles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 16,
    position: "relative",
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 8,
    paddingRight: 35,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 2,
  },
  subtitle: { fontSize: 11, color: COLORS.textSecondary },
  securedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: RAISED_BG,
  },
  securedText: { fontSize: 9, color: COLORS.textSecondary },
  stripeBlue: { color: ACCENT_LIME, fontWeight: "700" },
  closeBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    padding: 8,
    zIndex: 10,
    backgroundColor: RAISED_BG,
    borderRadius: 20,
  },
  amountBar: {
    backgroundColor: ACCENT_TEAL,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  amountBarTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  amountBarValue: { color: COLORS.text, fontSize: 15, fontWeight: "900" },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 6,
    marginTop: 6,
  },
  tabRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  tabBtnActive: {
    backgroundColor: ACCENT_TEAL,
    borderColor: ACCENT_TEAL,
  },
  tabBtnInactive: { backgroundColor: RAISED_BG, borderColor: BORDER_COLOR },
  tabLabel: { fontSize: 12, fontWeight: "700" },
  tabLabelActive: { color: ON_PRIMARY },
  tabLabelInactive: { color: COLORS.textSecondary },
  savedCardsScroll: {
    maxHeight: 150,
    marginBottom: 10,
  },
  savedCardsContent: {
    paddingBottom: 4,
  },
  savedCardsBox: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    padding: 8,
    backgroundColor: COLORS.surface,
  },
  savedCardRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: RAISED_BG,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
  },
  savedCardRowSelected: {
    borderColor: ACCENT_TEAL,
    backgroundColor: COLORS.tealGlow,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    marginRight: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  radioActive: { borderColor: ACCENT_TEAL },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: ACCENT_TEAL,
  },
  cardName: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  cardNumber: {
    fontSize: 13,
    color: COLORS.textSecondary,
    letterSpacing: 1,
    marginTop: 2,
  },
  cardExpiry: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  noCardsText: {
    textAlign: "center",
    color: COLORS.textMuted,
    fontSize: 12,
    marginVertical: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 10,
    padding: 12,
    color: COLORS.text,
    fontSize: 13,
    backgroundColor: RAISED_BG,
    marginBottom: 8,
  },
  cardField: { width: "100%", height: 46, marginBottom: 8 },
  fieldError: { color: COLORS.danger, fontSize: 12, marginBottom: 6 },
  cardErrorText: {
    color: COLORS.danger,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 8,
  },
  poweredBy: {
    textAlign: "center",
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 4,
    marginBottom: 10,
  },
  actionRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  payBtn: {
    flex: 1,
    backgroundColor: ACCENT_TEAL,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnDisabled: { backgroundColor: COLORS.textMuted },
  payBtnText: { color: ON_PRIMARY, fontSize: 15, fontWeight: "800" },
  cancelBtn: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
    backgroundColor: RAISED_BG,
  },
  cancelBtnText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
});

// ─── Main Styles ──────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, backgroundColor: COLORS.background, paddingTop: 25 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 2,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: 0.3,
  },
  scrollContent: { padding: 16, paddingBottom: 100 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  cardSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  sectionAccentBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
    backgroundColor: ACCENT_TEAL,
  },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: COLORS.text },
  valueWrap: { flex: 2, alignItems: "flex-end" },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 10,
  },
  label: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 12,
    marginTop: 6,
    width: 90,
  },
  inputCard: {
    flex: 2,
    backgroundColor: RAISED_BG,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  inputCardText: { fontSize: 12, color: COLORS.text, fontWeight: "600" },
  attachmentRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },
  attachmentText: {
    marginLeft: 8,
    color: ACCENT_LIME,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: "600",
  },
  rateCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  rowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    width: "100%",
    gap: 12,
  },
  rowLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: "600",
    flex: 1,
  },
  rowValue: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "700",
    textAlign: "right",
  },
  rateMainHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  rateMainTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
  },
  noDataText: {
    textAlign: "center",
    paddingVertical: 30,
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: "italic",
  },
  scheduleContainer: { gap: 8 },
  shiftChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: RAISED_BG,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  shiftDate: { fontSize: 12, fontWeight: "700", color: COLORS.text, width: 75 },
  timeContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeText: { fontSize: 12, fontWeight: "700", color: COLORS.text },
  arrow: { fontSize: 14, color: ACCENT_LIME, fontWeight: "700" },
  nextDayTag: {
    fontSize: 10,
    color: ON_LIME,
    backgroundColor: COLORS.warning,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontWeight: "800",
    marginLeft: 4,
  },
  guardsBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.limeGlow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(166, 190, 78, 0.30)",
  },
  guardsCount: { fontSize: 12, fontWeight: "800", color: ACCENT_LIME },
  noShiftsText: {
    textAlign: "center",
    color: COLORS.textSecondary,
    fontSize: 13,
    padding: 20,
  },

  // Receipt breakdown block
  receiptCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  receiptRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  receiptLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
    fontFamily: courierFont,
  } as any,
  receiptValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    fontFamily: courierFont,
  } as any,
  receiptDiscountLabel: {
    fontSize: 13,
    color: ACCENT_LIME,
    fontFamily: courierFont,
  } as any,
  receiptDiscountValue: {
    fontSize: 13,
    fontWeight: "700",
    color: ACCENT_LIME,
    fontFamily: courierFont,
  } as any,
  receiptDashedDivider: {
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderBottomColor: RAISED_BORDER,
    marginVertical: 6,
  },
  receiptTotalLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
    fontFamily: courierFont,
  } as any,
  receiptTotalValue: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
    fontFamily: courierFont,
  } as any,
  receiptThickDivider: {
    height: 1.5,
    backgroundColor: RAISED_BORDER,
    marginVertical: 10,
  },
  receiptDueRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  receiptDueLabel: {
    fontSize: 16,
    fontWeight: "800",
    color: ACCENT_LIME,
    fontFamily: courierFont,
  } as any,
  receiptDueValue: {
    fontSize: 22,
    fontWeight: "900",
    color: ACCENT_LIME,
    fontFamily: courierFont,
  } as any,

  paymentOptionsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  paymentOptionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  paymentOptionsTitle: { fontSize: 14, fontWeight: "800", color: COLORS.text },
  paymentOptionsRow: { flexDirection: "row", gap: 10 },
  planSelectedDot: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ACCENT_LIME,
    alignItems: "center",
    justifyContent: "center",
  },
  planTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  planNameSelected: { color: ACCENT_LIME },
  saveBadge: {
    backgroundColor: ACCENT_LIME,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 12,
  },
  saveBadgeText: { fontSize: 10, color: ON_LIME, fontWeight: "800" },
  planAmountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: "auto" as any,
  },
  planAmountLabel: { fontSize: 12, color: COLORS.textSecondary },
  disabledButton: { opacity: 0.5 },
  payNowButton: {
    backgroundColor: ACCENT_TEAL,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: ACCENT_TEAL,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  payNowText: { color: ON_PRIMARY, fontSize: 15, fontWeight: "800" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  loadingText: { marginTop: 16, fontSize: 14, color: COLORS.textSecondary },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    backgroundColor: COLORS.background,
  },
  backButton: {
    backgroundColor: ACCENT_TEAL,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 12,
  },
  backButtonText: { color: ON_PRIMARY, fontSize: 15, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    padding: 16,
  },
  policyText: {
    fontSize: 13,
    color: COLORS.text,
    flex: 1,
    lineHeight: 18,
    fontWeight: "500",
  },
  policyLink: { color: ACCENT_LIME, fontWeight: "700" },
  noteText: {
    marginTop: 6,
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 15,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    marginTop: 4,
    marginLeft: 4,
  },
  rateSegmentCard: {
    backgroundColor: RAISED_BG,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    width: "100%",
  },
  planCard: {
    flex: 1,
    backgroundColor: RAISED_BG,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    minHeight: 170,
  },
  planCardSelected: {
    borderColor: ACCENT_TEAL,
    backgroundColor: COLORS.tealGlow,
  },
  planName: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  planDesc: { color: COLORS.textSecondary, fontSize: 11, lineHeight: 16 },
  planAmount: { color: ACCENT_LIME, fontSize: 18, fontWeight: "900" },
  planAmountSelected: { color: ACCENT_LIME },
  policyContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    marginBottom: 14,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: ACCENT_TEAL,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  checkboxChecked: { backgroundColor: ACCENT_TEAL, borderColor: ACCENT_TEAL },
  editButton: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: RAISED_BG,
    gap: 8,
  },
  editButtonText: { color: ACCENT_TEAL, fontWeight: "700", fontSize: 14 },
  detailsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 8,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: RAISED_BORDER,
  },
  detailColumn: { flex: 1 },
  detailValue: { fontSize: 13, color: COLORS.text, fontWeight: "600" },
  detailValueBold: { fontSize: 13, color: ACCENT_LIME, fontWeight: "800" },

  // Estimate UI Styles (Unmatched State)
  estimateCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  estimateHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  estimateHeading: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
  },
  infoBox: {
    flexDirection: "row",
    backgroundColor: COLORS.tealGlow,
    padding: 10,
    borderRadius: 10,
    gap: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(8, 127, 114, 0.30)",
  },
  infoBoxText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 16,
  },
  priceRangeBox: {
    alignItems: "center",
    backgroundColor: RAISED_BG,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  priceRangeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    marginTop: 6,
  },
  priceRangeSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 8,
    lineHeight: 15,
  },
  priceRangeValue: {
    fontSize: 20,
    fontWeight: "900",
    color: ACCENT_LIME,
  },
  reviewEstimateButton: {
    backgroundColor: ACCENT_TEAL,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: ACCENT_TEAL,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  reviewEstimateButtonText: {
    color: ON_PRIMARY,
    fontSize: 15,
    fontWeight: "800",
  },
  confirmModalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  confirmModalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  confirmModalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
  },
  confirmModalSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 12,
    lineHeight: 16,
  },
  confirmPriceBox: {
    backgroundColor: RAISED_BG,
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  confirmPriceCategory: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textTransform: "uppercase",
    fontWeight: "700",
  },
  confirmPriceValue: {
    fontSize: 22,
    fontWeight: "900",
    color: ACCENT_LIME,
    marginTop: 4,
  },
  confirmModalNote: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginBottom: 16,
  },
  confirmModalActions: {
    flexDirection: "row",
  },
  acceptPostBtn: {
    flex: 1,
    backgroundColor: ACCENT_TEAL,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  acceptPostBtnText: {
    color: ON_PRIMARY,
    fontSize: 14,
    fontWeight: "800",
  },

  // Policy Modal (dark theme)
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  modalHeader: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BORDER,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  modalLogo: {
    width: 70,
    height: 30,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  modalSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    padding: 20,
    paddingBottom: 40,
  },

  // Meta card
  highlightedInfo: {
    backgroundColor: COLORS.card,
    padding: 18,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderLeftWidth: 4,
    borderLeftColor: ACCENT_TEAL,
  },
  metaTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: ACCENT_LIME,
    marginBottom: 14,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 12,
  },
  metaLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
    width: 110,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  metaValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
    textAlign: "right",
    lineHeight: 18,
  },

  policyBodyText: {
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 20,
    letterSpacing: 0.15,
    marginBottom: 8,
  },

  termsSection: {
    marginTop: 16,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    overflow: "hidden",
  },
  termsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.tealGlow,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_COLOR,
  },
  termsNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: ACCENT_TEAL,
    alignItems: "center",
    justifyContent: "center",
  },
  termsNumberText: {
    color: ON_PRIMARY,
    fontSize: 13,
    fontWeight: "800",
  },
  termsSectionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
    color: ACCENT_LIME,
    lineHeight: 18,
  },
  termsSectionBody: {
    padding: 14,
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 20,
  },

  lastUpdated: {
    textAlign: "center",
    marginTop: 28,
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "500",
  },

  modalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: RAISED_BORDER,
  },
  acceptBtn: {
    backgroundColor: ACCENT_TEAL,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    shadowColor: ACCENT_TEAL,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  acceptBtnText: {
    color: ON_PRIMARY,
    fontSize: 14,
    fontWeight: "800",
  },
});
