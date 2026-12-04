import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  Alert,
  Dimensions,
  Platform,
  useWindowDimensions,
} from "react-native";
import {
  LogOut,
  User,
  FileText,
  CreditCard,
  Wallet,
  Clock,
  BookOpen,
  Shield,
  Briefcase,
  MapPin,
  Users,
  ClipboardList,
  DollarSign,
  X,
  Lock,
  Headphones,
  Info,
  AlertCircle,
  Compass,
  LayoutDashboard,
  CalendarDays,
  FilePlus,
  PieChart,
  Landmark,
  FileSignature,
  ListChecks,
  FolderOpen,
  ClipboardCheck,
  Settings as SettingsIcon,
  FileCheck,
} from "lucide-react-native";
import { CopilotStep, walkthroughable, useCopilot } from "react-native-copilot";
import { tourStore, useTourPhase, PROFILE_CARD_TOUR_TEXT } from "./tour";

const CopilotTouchable = walkthroughable(TouchableOpacity);
import DeviceInfo from "react-native-device-info";
import Geolocation from "@react-native-community/geolocation";

// Prefer Google Play services (fused provider) when the library supports it;
// ignored harmlessly by older versions.
Geolocation.setRNConfiguration({
  skipPermissionRequests: false,
  authorizationLevel: "whenInUse",
  locationProvider: "auto",
} as any);

// Promise wrapper so we can try a fast network fix first, then GPS.
const getPosition = (opts: any): Promise<any> =>
  new Promise((resolve, reject) =>
    Geolocation.getCurrentPosition(resolve, reject, opts),
  );
import { PermissionsAndroid } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { launchImageLibrary } from "react-native-image-picker";
import Toast from "react-native-toast-message";
import { BASE_URL, getUserProfile, logoutUser } from "../services/authApi";
import BottomTab from "./BottomTab";
import { LogLevel, OneSignal } from "react-native-onesignal";
import { sendNotificationTokenToServer } from "../screens/LoginScreen";
import AdminHeaderActions from "../screens/AdminHeaderActions";
import { useFocusEffect } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import BrandLoader from "./BrandLoader";
import ServiceAreaNotice from "./ServiceAreaNotice";

const ONESIGNAL_APP_ID = "79041c59-5506-4e56-9de4-8a6619f85e1d";

type Props = {
  navigation: any;
};

type AsapJobData = {
  id?: number;
  roster_id?: number;
  temp_start?: string;
  temp_end?: string;
  address?: string;
  [key: string]: any;
};
const { width } = Dimensions.get("window");

const isSmall = width < 375;
const isTablet = width >= 768;
const isSmallMobile = width < 375;

// ─── Theme (Staffoo brand: teal #087F72 + lime #A6BE4E) ─────────────────────
// Max width of the content column on tablet / desktop / web
const PROFILE_MAX_WIDTH = 1100;

const LOGO = require("../assets/staffoo.png");

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryGlow: "rgba(8,127,114,0.22)",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166,190,78,0.16)",
  limeBorder: "rgba(166,190,78,0.40)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.10)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

export default function ProfileScreen({ navigation }: Props) {
  const tourPhase = useTourPhase();
  const { width: winW } = useWindowDimensions();
  const { start: startTour, copilotEvents, goToNth } = useCopilot();
  const goToNthRef = useRef(goToNth);
  goToNthRef.current = goToNth;
  // names of the profile tour steps in order (filled while rendering the cards)
  const tourStepNamesRef = useRef<string[]>([]);
  const lastScrolledStepRef = useRef<string>("");
  const tourScrollRef = useRef<ScrollView>(null);
  const startTourRef = useRef(startTour);
  startTourRef.current = startTour; // always the latest copy (fresh steps)

  // Guided tour (profile cards) – only runs when requested by the tour store
  useEffect(() => {
    let timer: any;
    const maybeStart = () => {
      if (tourStore.pendingProfile) {
        tourStore.pendingProfile = false;
        timer = setTimeout(() => {
          lastScrolledStepRef.current = "";
          // NOTE: the ScrollView is NOT passed to copilot. Copilot v3 calls
          // measureLayout with a numeric node handle, which the new
          // architecture (Fabric / bridgeless) rejects. We scroll ourselves
          // in the "stepChange" listener below instead.
          startTourRef.current();
        }, 700);
      }
    };
    maybeStart();
    const unsub = tourStore.subscribe(maybeStart);
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, []);

  // Scroll the highlighted card into view (Fabric-safe replacement for
  // copilot's built-in scroll handling), then re-measure the step once.
  useEffect(() => {
    const onStepChange = (step: any) => {
      if (!step || tourStore.phase !== "profile") return;
      if (lastScrolledStepRef.current === step.name) return; // already done
      lastScrolledStepRef.current = step.name;

      const scroll: any = tourScrollRef.current;
      const inner = scroll?.getInnerViewRef?.();
      const target = step.wrapperRef?.current;
      if (!inner || !target) return;

      try {
        target.measureLayout(
          inner,
          (_x: number, y: number, _w: number, h: number) => {
            const yOffset = y > 0 ? y - h / 2 : 0;
            scroll.scrollTo({ y: yOffset, animated: false });
            // let the scroll settle, then re-run this step so the highlight
            // is measured at its new on-screen position
            setTimeout(() => {
              const n = tourStepNamesRef.current.indexOf(step.name) + 1;
              if (n > 0) goToNthRef.current(n);
            }, 120);
          },
          () => {},
        );
      } catch {}
    };
    copilotEvents.on("stepChange", onStepChange);
    return () => {
      copilotEvents.off("stepChange", onStepChange);
    };
  }, [copilotEvents]);

  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  // Admin: number of pending tasks assigned to me (badge on the Admin Tasks card)
  const [adminTaskCount, setAdminTaskCount] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [completionPercentage, setCompletionPercentage] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [jobData, setJobData] = useState<AsapJobData | null>(null);
  const [chargeRatePopupVisible, setChargeRatePopupVisible] = useState(false);
  const foregroundHandlerRef = useRef<((event: any) => void) | null>(null);
  const clickHandlerRef = useRef<((event: any) => void) | null>(null);
  const subscriptionChangeHandlerRef = useRef<
    ((event: any) => Promise<void>) | null
  >(null);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [lockedModalVisible, setLockedModalVisible] = useState(false);
  const [lockedModalTitle, setLockedModalTitle] = useState("Section Locked");
  const [lockedModalMessage, setLockedModalMessage] = useState("");
  const hasLoadedOnceRef = useRef(false);
  const hasShownChargeRatePopupRef = useRef(false);
  const hasClosedChargeRatePopupRef = useRef(false);
  const [imageFile, setImageFile] = useState<any>(null);
  const GOOGLE_API_KEY = "AIzaSyCS-DB39Kk-Z25C5GWymVGshXIALbjXPGY";

  /** Returns true when the document has a past expiry date */
  const isDocumentExpired = (expiry?: string | null): boolean => {
    if (!expiry || !String(expiry).trim()) return false;
    const d = new Date(expiry);
    if (Number.isNaN(d.getTime())) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d < today;
  };

  /** Count documents that have a file and are past their expiry date */
  const getExpiredDocumentsCount = (userData: any): number => {
    const docs: any[] = Array.isArray(userData?.documents)
      ? userData.documents
      : [];
    return docs.filter((d) => {
      const hasFile = !!(d.file && String(d.file).trim().length > 0);
      return hasFile && isDocumentExpired(d.document_expiry);
    }).length;
  };

  /** Get list of documents that have a file and are past their expiry date */
  const getExpiredDocuments = (userData: any): any[] => {
    const docs: any[] = Array.isArray(userData?.documents)
      ? userData.documents
      : [];
    return docs.filter((d) => {
      const hasFile = !!(d.file && String(d.file).trim().length > 0);
      return hasFile && isDocumentExpired(d.document_expiry);
    });
  };

  /** Format document name for display (e.g. "security_master_license" → "Security Master License") */
  const getDisplayName = (name?: string | null): string => {
    if (!name) return "Document";
    return String(name)
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  };
  const getInitials = (name: string): string => {
    if (!name) return "U";
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (
      parts[0].charAt(0).toUpperCase() +
      parts[parts.length - 1].charAt(0).toUpperCase()
    );
  };
  const hasUpdatedRef = useRef(false);
  // Guards so only one location request runs at a time and a missing GPS
  // provider is reported once instead of spamming errors.
  const locationRunningRef = useRef(false);
  const locationWarnedRef = useRef(false);

  const applyProfileData = useCallback((freshData: any) => {
    if (!freshData) return;
    setUser(freshData);
    setCompletionPercentage(freshData.profile_completion_percentage || 0);
    setIsActive(freshData.is_active === true);
    let imageUri = null;
    const BASE_IMAGE_URL = "https://apis-staging.staffoo.com.au/storage/";
    // const BASE_IMAGE_URL = "https://apis.staffoo.com.au/storage/";

    if (freshData.user_type === "customer") {
      imageUri = freshData.customer?.profile_image || freshData.profile_image;
    } else if (freshData.user_type === "staff") {
      imageUri = freshData.staff?.profile_image;
    } else if (freshData.user_type === "contractor") {
      imageUri = freshData.contractor?.profile_image;
    }

    if (imageUri) {
      const fullUri = imageUri.startsWith("http")
        ? imageUri
        : `${BASE_IMAGE_URL}${imageUri}`;
      setProfileImage(fullUri);
      AsyncStorage.setItem("profileImage", fullUri).catch(() => {});
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      let isFirstLoad = !hasLoadedOnceRef.current;

      const loadProfile = async () => {
        try {
          const uid = await AsyncStorage.getItem("@user_id");
          const token = await AsyncStorage.getItem("@auth_token");

          if (!uid || !token) {
            navigation.reset({ index: 0, routes: [{ name: "Login" }] });
            return;
          }

          setUserId(uid);
          if (isFirstLoad) {
            const cached = await AsyncStorage.getItem("user");
            if (cached && mounted) {
              applyProfileData(JSON.parse(cached));
              setLoading(false);
              hasLoadedOnceRef.current = true;
            }
          }

          console.log("🔹 getUserProfile called with ID:", uid);
          const profileResponse = await getUserProfile(uid);

          if (profileResponse?.success && profileResponse?.data && mounted) {
            const freshData = profileResponse.data;
            applyProfileData(freshData);
            await AsyncStorage.setItem("user", JSON.stringify(freshData));

            const isInactive =
              freshData?.is_active === false || freshData?.is_active === 0;

            // ── Check AsyncStorage to see if it was already shown/closed before ──
            const hasSeenPopup = await AsyncStorage.getItem(
              `@popup_shown_${uid}`,
            );

            // "Complete Your Profile Requirements" popup is disabled –
            // the new Instructions modal (MainTabs) replaces it.
            const shouldShowChargeRatePopup = false;

            if (mounted && shouldShowChargeRatePopup) {
              // Immediately flag in AsyncStorage so it never triggers again
              await AsyncStorage.setItem(`@popup_shown_${uid}`, "true");
              setChargeRatePopupVisible(true);
            }

            if (isFirstLoad) {
              updateCoordinatesWithGoogle(uid);
            }
          }
        } catch (err: any) {
          console.error("❌ Profile fetch error:", err);
        } finally {
          if (mounted) {
            setLoading(false);
            hasLoadedOnceRef.current = true;
          }
        }
      };

      loadProfile();

      return () => {
        mounted = false;
      };
    }, [navigation, applyProfileData]), // Important: stable dependencies
  );

  // Admin: refresh the Admin Tasks count every time the Profile page is focused
  useFocusEffect(
    useCallback(() => {
      if (user?.user_type !== "admin") return;
      let mounted = true;

      (async () => {
        try {
          const token = await AsyncStorage.getItem("@auth_token");
          if (!token) return;
          const init = {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          };
          const q = "admin-tasks?box=assigned_to_me";
          let res = await fetch(`${BASE_URL}/admin/${q}`, init);
          if (res.status === 404) res = await fetch(`${BASE_URL}/${q}`, init);
          const json = await res.json().catch(() => null);
          if (!res.ok || json?.success === false) return;

          const list = Array.isArray(json?.data) ? json.data : [];
          const pending = list.filter(
            (t: any) => String(t?.status || "").toLowerCase() === "pending",
          ).length;
          if (mounted) setAdminTaskCount(pending);
        } catch (e) {
          console.log("PROFILE ADMIN TASK COUNT ERROR:", e);
        }
      })();

      return () => {
        mounted = false;
      };
    }, [user?.user_type]),
  );

  useEffect(() => {
    if (!userId || !user?.user_type || user.user_type === "customer") return;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;
    const setupOneSignal = async () => {
      OneSignal.Debug.setLogLevel(LogLevel.Verbose);
      OneSignal.initialize(ONESIGNAL_APP_ID);
      await new Promise((r) => setTimeout(r, 800));
      OneSignal.Notifications.requestPermission(true);

      subscriptionChangeHandlerRef.current = async (event: any) => {
        const playerId = event.current?.id ?? null;
        if (playerId && userId) {
          const authToken = await AsyncStorage.getItem("@auth_token");
          if (authToken) await sendNotificationTokenToServer(playerId, userId);
        }
      };
      OneSignal.User.pushSubscription.addEventListener(
        "change",
        subscriptionChangeHandlerRef.current,
      );

      foregroundHandlerRef.current = (event: any) => {
        event.preventDefault();
        event.getNotification().display();
      };
      OneSignal.Notifications.addEventListener(
        "foregroundWillDisplay",
        foregroundHandlerRef.current,
      );

      clickHandlerRef.current = (event: any) => {
        const notification = event.notification;
        const additionalData = notification?.additionalData || {};
        const pageName = additionalData.page;
        if (pageName === "asap-job-list") {
          let asapData: AsapJobData = {};
          try {
            asapData = additionalData.job_data
              ? JSON.parse(additionalData.job_data)
              : {};
          } catch (e) {
            console.warn("Failed to parse job_data:", e);
          }
          setJobData(asapData);
          setModalVisible(true);
        }
      };
      OneSignal.Notifications.addEventListener(
        "click",
        clickHandlerRef.current,
      );

      pollTimer = setTimeout(async () => {
        try {
          const playerId = await OneSignal.User.pushSubscription.getIdAsync();
          if (playerId && userId) {
            const authToken = await AsyncStorage.getItem("@auth_token");
            if (authToken)
              await sendNotificationTokenToServer(playerId, userId);
          }
        } catch (e) {
          console.warn("Poll failed:", e);
        }
      }, 5000);
    };

    setupOneSignal();

    return () => {
      if (subscriptionChangeHandlerRef.current)
        OneSignal.User.pushSubscription.removeEventListener(
          "change",
          subscriptionChangeHandlerRef.current,
        );
      if (foregroundHandlerRef.current)
        OneSignal.Notifications.removeEventListener(
          "foregroundWillDisplay",
          foregroundHandlerRef.current,
        );
      if (clickHandlerRef.current)
        OneSignal.Notifications.removeEventListener(
          "click",
          clickHandlerRef.current,
        );
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [userId, user?.user_type]);

  const updateCoordinatesWithGoogle = async (uid: string) => {
    // Only one location request at a time (called from two places)
    if (locationRunningRef.current) return;
    locationRunningRef.current = true;

    try {
      const token = await AsyncStorage.getItem("@auth_token");
      if (!token || !uid) {
        console.log("❌ Missing token or user id");
        return;
      }

      if (Platform.OS === "android") {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        if (result !== PermissionsAndroid.RESULTS.GRANTED) {
          console.log("❌ Location permission denied");
          return;
        }
      }

      // 1) quick network/cached fix, 2) fall back to a real GPS fix
      let position: any;
      try {
        position = await getPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 300000,
        });
      } catch (firstErr: any) {
        console.log(
          "📍 Network location failed, trying GPS:",
          firstErr?.message || firstErr,
        );
        position = await getPosition({
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        });
      }

      const { latitude, longitude } = position.coords;
      const payload = { current_coordinates: `${latitude},${longitude}` };
      console.log("📍 Sending Coordinates:", payload.current_coordinates);

      const response = await fetch(`${BASE_URL}/update-coordinates/${uid}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      console.log("📍 Update Coordinate Response:", data);
      if (response.ok && data.success) {
        console.log("✅ Coordinates updated successfully");
      } else {
        console.log("❌ Update failed:", data);
      }
    } catch (error: any) {
      // No location provider / timeout / network – not fatal. Warn once and
      // try again on the next 10-minute cycle.
      if (!locationWarnedRef.current) {
        locationWarnedRef.current = true;
        console.warn(
          "📍 Could not get location – check that Location is ON and Precise location is allowed:",
          error?.message || error,
        );
      }
    } finally {
      locationRunningRef.current = false;
    }
  };

  useEffect(() => {
    if (!userId) return;

    let interval: NodeJS.Timeout | null = null;

    const updateLocation = async () => {
      console.log("📍 Updating coordinates...");
      await updateCoordinatesWithGoogle(userId);
    };
    updateLocation();
    interval = setInterval(() => {
      updateLocation();
    }, 10 * 60 * 1000);
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [userId]);

  const isOnlyBasicInfo = (): boolean => {
    if (!user) return false;

    const hasName = !!(user.name && String(user.name).trim());
    const hasEmail = !!(user.email && String(user.email).trim());
    const hasPhone = !!(
      user.phone ||
      user.staff?.phone ||
      user.contractor?.phone
    );

    // Missing the important Personal Information fields
    const hasAddress = !!(user.address && String(user.address).trim());
    const hasCity = !!(user.city && String(user.city).trim());
    const hasState = !!(user.state && String(user.state).trim());

    return (
      hasName && hasEmail && hasPhone && !hasAddress && !hasCity && !hasState
    );
  };

  const parseStatesAllowed = (raw: unknown): string[] => {
    if (!raw) return [];
    if (Array.isArray(raw))
      return raw.map((s) => String(s).toLowerCase().trim());
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed))
          return parsed.map((s) => String(s).toLowerCase().trim());
      } catch {
        return raw
          .split(",")
          .map((s) => String(s).toLowerCase().trim())
          .filter(Boolean);
      }
    }
    return [];
  };

  const STATE_TO_CATEGORY: Record<string, string> = {
    vic: "contractor_document",
    nsw: "nsw_document",
    qld: "qld_document",
    tas: "tas_document",
    wa: "wa_document",
    sa: "sa_document",
    act: "act_document",
    nt: "nt_document",
  };

  const hasCompletedStateDocuments = () => {
    if (!user) return false;

    const allowed = parseStatesAllowed(user?.states_allowed);
    if (!allowed || allowed.length === 0) return false;

    const docs: any[] = Array.isArray(user.documents) ? user.documents : [];

    for (const code of allowed) {
      const category = STATE_TO_CATEGORY[code];
      if (!category) return false;

      const docsForCategory = docs.filter(
        (d) =>
          String(d.document_category || "").toLowerCase() ===
          String(category).toLowerCase(),
      );

      if (docsForCategory.length === 0) return false;

      const everyHasFile = docsForCategory.every(
        (d) => !!(d.file && String(d.file).trim().length > 0),
      );
      if (!everyHasFile) return false;
    }

    return true;
  };

  const getProfileSections = (userType: string | undefined) => {
    const type = userType?.toLowerCase().trim();
    const targetUserId = Number(user?.user_id);
    const isSuperStaff = targetUserId === 1;

    const allSections = [
      {
        title: "Personal Information",
        icon: <User size={20} color="#6590D9" />,
        iconBg: "rgba(101,144,217,0.16)",
        route: "ProfileSetup",
      },
      {
        title: "Documents",
        icon: <FileText size={20} color="#34C88A" />,
        iconBg: "rgba(52,200,138,0.16)",
        route: "Documents",
      },

      {
        title: "Employment Agreement",
        icon: <FileCheck size={20} color="#38BDF8" />,
        iconBg: "rgba(56,189,248,0.16)",
        route: "EmploymentAgreements",
      },
      {
        title: "Verification Forms",
        icon: <FileText size={20} color="#6AA957" />,
        iconBg: "rgba(106,169,87,0.16)",
        route: "StaffForms",
      },
      {
        title: "Privacy Policy",
        icon: <Shield size={20} color="#10B981" />,
        iconBg: "rgba(16,185,129,0.16)",
        route: "Policies",
      },
      {
        title: "Support",
        icon: <Headphones size={20} color="#22D3EE" />,
        iconBg: "rgba(34,211,238,0.16)",
        route: "Support",
      },
      {
        title: "How to Use",
        icon: <Compass size={20} color="#FACC15" />,
        iconBg: "rgba(250,204,21,0.16)",
        route: "HowToUse",
      },
      {
        title: "Induction",
        icon: <BookOpen size={20} color="#F472B6" />,
        iconBg: "rgba(244,114,182,0.16)",
        route: "Induction",
      },
      {
        title: "Payslip",
        icon: <Wallet size={20} color="#F59E0B" />,
        iconBg: "rgba(245,158,11,0.16)",
        route: "Payslip",
      },
      {
        title: "Job History",
        icon: <Briefcase size={20} color="#A6BE4E" />,
        iconBg: "rgba(166,190,78,0.16)",
        route: "Applications",
      },
      {
        title: "Staff Management",
        icon: <Users size={20} color="#FB923C" />,
        iconBg: "rgba(251,146,60,0.16)",
        route: "StaffManagement",
      },
      {
        title: "Payment History",
        icon: <Clock size={20} color="#2DD4BF" />,
        iconBg: "rgba(45,212,191,0.16)",
        route: "JobPayment",
      },
      {
        title: "Manage Cards",
        icon: <CreditCard size={20} color="#C084FC" />,
        iconBg: "rgba(192,132,252,0.16)",
        route: "PaymentMethod",
      },
      {
        title: "Timesheet",
        icon: <ClipboardList size={20} color="#60A5FA" />,
        iconBg: "rgba(96,165,250,0.16)",
        route: "Timesheet",
      },
      {
        title: "My Rates",
        icon: <DollarSign size={20} color="#34C88A" />,
        iconBg: "rgba(52,200,138,0.16)",
        route: "ContractorRates",
      },
      {
        title: "Log Out",
        icon: <LogOut size={20} color={COLORS.danger} />,
        iconBg: COLORS.dangerBg,
        route: "Logout",
        isDanger: true,
      },
      {
        title: "Roster",
        icon: <CalendarDays size={20} color="#E879F9" />,
        iconBg: "rgba(232,121,249,0.16)",
        route: "RosterOperations",
      },
    ];

    const parseStatesAllowed = (raw: unknown): string[] => {
      if (!raw) return [];
      if (Array.isArray(raw))
        return raw.map((s) => String(s).toLowerCase().trim());
      if (typeof raw === "string") {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed))
            return parsed.map((s) => String(s).toLowerCase().trim());
        } catch {
          return raw
            .split(",")
            .map((s) => String(s).toLowerCase().trim())
            .filter(Boolean);
        }
      }
      return [];
    };

    const STATE_TO_CATEGORY: Record<string, string> = {
      vic: "contractor_document",
      nsw: "nsw_document",
      qld: "qld_document",
      tas: "tas_document",
      wa: "wa_document",
      sa: "sa_document",
      act: "act_document",
      nt: "nt_document",
    };

    const hasCompletedStateDocuments = (): boolean => {
      if (!user) return false;
      const allowed = parseStatesAllowed(user?.states_allowed);
      if (!allowed || allowed.length === 0) return false;

      const docs: any[] = Array.isArray(user.documents) ? user.documents : [];

      for (const code of allowed) {
        const category = STATE_TO_CATEGORY[code];
        if (!category) return false;

        const docsForCategory = docs.filter(
          (d) =>
            String(d.document_category || "").toLowerCase() ===
            String(category).toLowerCase(),
        );

        if (docsForCategory.length === 0) return false;

        const everyHasFile = docsForCategory.every(
          (d) => !!(d.file && String(d.file).trim().length > 0),
        );
        if (!everyHasFile) return false;
      }
      return true;
    };

    const hasCompletedPersonalInfo = (): boolean => {
      if (!user) return false;

      const type = (user.user_type || "").toLowerCase().trim();
      const staff = user.staff || {};

      const hasName = !!(user.name && String(user.name).trim());
      const hasPhone = !!(user.phone || staff.phone);
      const hasEmail = !!(user.email && String(user.email).trim());
      const hasAddress = !!(user.address && String(user.address).trim());
      const hasState = !!(user.state && String(user.state).trim());

      if (type === "staff") {
        const hasCountryOfBirth = !!(
          staff.origin_country || user.origin_country
        );
        const hasGender = !!(staff.gender || user.gender);
        const hasDob = !!(
          staff.date_of_birth ||
          staff.dob ||
          user.date_of_birth
        );
        const hasSecurityLicense = !!(
          staff.security_license_no ||
          staff.security_license_number ||
          staff.license_number ||
          user.security_license_no
        );
        const hasVisa = !!(
          staff.staff_document_type ||
          staff.visa ||
          staff.visa_type ||
          user.staff_document_type
        );

        const isComplete =
          hasName &&
          hasPhone &&
          hasEmail &&
          hasAddress &&
          hasState &&
          hasCountryOfBirth &&
          hasGender &&
          hasDob &&
          hasSecurityLicense &&
          hasVisa;

        if (!isComplete) {
          console.log("🔒 Missing fields for unlock:", {
            hasName,
            hasPhone,
            hasEmail,
            hasAddress,
            hasState,
            hasCountryOfBirth,
            hasGender,
            hasDob,
            hasSecurityLicense,
            hasVisa,
            staffKeys: Object.keys(staff),
          });
        }

        return isComplete;
      }

      const hasCity = !!(user.city && String(user.city).trim());
      return hasName && hasPhone && hasEmail && hasAddress && hasCity;
    };

    const isLocked = (title: string): boolean => {
      if (type === "admin") return false;
      if (isActive) return false;

      if (
        title === "Personal Information" ||
        title === "Support" ||
        title === "How to Use" ||
        title === "Employment Agreement" ||
        title === "Log Out"
      ) {
        return false;
      }

      if (title === "Documents") {
        return !hasCompletedPersonalInfo();
      }

      if (title === "Verification Forms") {
        return !hasCompletedPersonalInfo() || !hasEnoughDocumentPoints();
      }

      if (type === "staff") {
        return true;
      }

      if (type === "contractor") {
        if (title === "My Rates") {
          return !hasCompletedStateDocuments();
        }
        return true;
      }

      return true;
    };

    let filtered: typeof allSections = [];

    if (type === "staff") {
      const staffTabs = [
        "Personal Information",
        "Documents",
        "Verification Forms",
        "Employment Agreement",
        "Induction",
        "Job History",
        "Timesheet",
        "Support",
        "How to Use",
        "Privacy Policy",
        "Log Out",
      ];

      filtered = staffTabs
        .map((title) => allSections.find((s) => s.title === title))
        .filter(Boolean) as typeof allSections;
    } else if (type === "contractor") {
      const contractorOrder = [
        "Personal Information",
        "Documents",
        "My Rates",
        "Roster",
        "Staff Management",
        "Induction",
        "Job History",
        "Timesheet",
        "Support",
        "How to Use",
        "Privacy Policy",
        "Log Out",
      ];

      filtered = contractorOrder
        .map((title) => allSections.find((s) => s.title === title))
        .filter(Boolean) as typeof allSections;
    } else if (type === "customer") {
      filtered = allSections.filter((s) =>
        [
          "Personal Information",
          "Payment History",
          "Manage Cards",
          "Support",
          "How to Use",
          "Privacy Policy",
          "Log Out",
        ].includes(s.title),
      );
    } else if (type === "admin") {
      const adminTabs: any[] = [
        {
          title: "Roster",
          icon: <CalendarDays size={20} color="#E879F9" />,
          iconBg: "rgba(232,121,249,0.16)",
          route: "RosterOperations",
        },
        {
          title: "User Management",
          icon: <Users size={20} color="#4FD1C5" />,
          iconBg: "rgba(79,209,197,0.16)",
          route: "UserManagement",
        },
        {
          title: "WFM Tools",
          icon: <Briefcase size={20} color="#FBBF24" />,
          iconBg: "rgba(251,191,36,0.16)",
          route: "WFMTools",
        },
        {
          title: "Reports Management",
          icon: <PieChart size={20} color="#A78BFA" />,
          iconBg: "rgba(167,139,250,0.16)",
          route: "ReportsManagement",
        },
        {
          title: "Accounts",
          icon: <Landmark size={20} color="#F87171" />,
          iconBg: "rgba(248,113,113,0.16)",
          route: "AccountsManagement",
        },
        {
          title: "Partner Contracts",
          icon: <FileSignature size={20} color="#84CC16" />,
          iconBg: "rgba(132,204,22,0.16)",
          route: "PartnerContracts",
        },
        {
          title: "Financials",
          icon: <Wallet size={20} color="#D9792B" />,
          iconBg: "rgba(217,121,43,0.16)",
          route: "Financials",
        },
        {
          title: "Company Documents",
          icon: <FolderOpen size={20} color="#38BDF8" />,
          iconBg: "rgba(56,189,248,0.16)",
          route: "CompanyDocuments",
        },
        {
          title: "Induction",
          icon: <ClipboardCheck size={20} color="#F472B6" />,
          iconBg: "rgba(244,114,182,0.16)",
          route: "Induction",
        },
        {
          title: "Admin Tasks",
          icon: <ListChecks size={20} color="#34C88A" />,
          iconBg: "rgba(52,200,138,0.16)",
          route: "AdminTasks",
        },
        {
          title: "Employment Agreements",
          icon: <FileCheck size={20} color="#60A5FA" />,
          iconBg: "rgba(96,165,250,0.16)",
          route: "EmploymentAgreements",
        },
      ];
      const firstTabs = ["Personal Information", "Documents"]
        .map((t) => allSections.find((s) => s.title === t))
        .filter(Boolean) as any[];
      const logoutItem = allSections.find((s) => s.title === "Log Out");
      filtered = [
        ...firstTabs,
        ...adminTabs,
        ...(logoutItem ? [logoutItem] : []),
      ];
    } else {
      filtered = allSections;
    }

    return filtered.map((s) => ({
      ...s,
      locked: isLocked(s.title),
    }));
  };

  const isProfileComplete = hasCompletedStateDocuments();

  const handleSectionPress = (
    route: string,
    locked?: boolean,
    title?: string,
  ) => {
    if (locked) {
      let message =
        "This section is locked until your account is activated or required steps are completed.";

      if (title === "Documents") {
        message =
          "Please complete and save your Personal Information first to unlock Documents.";
      } else if (title === "Verification Forms") {
        const pts = getStaffDocumentPoints(user);
        const hasExpired = (user?.documents || []).some(
          (d: any) =>
            !!(d.file && String(d.file).trim()) &&
            isDocumentExpired(d.document_expiry),
        );

        message = hasExpired
          ? `Some documents have expired. Please update them in Documents. Current valid points: ${pts}/100.`
          : `Upload enough required documents to reach 100 points before Verification Forms. Current: ${pts}/100.`;
      } else if (title === "My Rates") {
        message =
          "Please upload the required documents for your licensed states to unlock My Rates.";
      }

      setLockedModalTitle("Section Locked");
      setLockedModalMessage(message);
      setLockedModalVisible(true);
      return;
    }

    if (route === "Logout") {
      setLogoutModalVisible(true); // ← open custom modal
      return;
    }

    // Admin tabs that only exist on the web dashboard
    if (route === "WebOnly") {
      Toast.show({
        type: "info",
        text1: title || "Admin",
        text2: "This section is available on the web dashboard.",
        position: "bottom",
      });
      return;
    }

    if (route === "DeleteProfile") {
      navigation.navigate("DeleteProfileVerification");
      return;
    }

    if (route === "HowToUse") {
      navigation.navigate("HowToUse", { userType: user?.user_type });
      return;
    }

    navigation.navigate(route);
  };

  const DOCUMENT_POINTS: Record<string, number> = {
    passport: 70,
    citizen_ship: 70,
    citizenship: 70,
    medicare: 25,
    birth_certificate: 25,
    security_license: 40,
    driver_license_front: 70,
    driver_license_back: 0,
    working_with_children: 0,
    first_aid: 0,
    cpr: 0,
    visa: 0,
    rsa: 0,
  };

  /** Normalize "Passport" / "Driver License Front" → "passport" / "driver_license_front" */
  const normalizeDocKey = (name: string): string =>
    String(name || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

  const getStaffDocumentPoints = (userData: any): number => {
    const docs: any[] = Array.isArray(userData?.documents)
      ? userData.documents
      : [];

    let total = 0;
    const counted = new Set<string>();

    for (const d of docs) {
      const hasFile = !!(d.file && String(d.file).trim().length > 0);
      if (!hasFile) continue;

      // NEW: skip expired documents
      if (isDocumentExpired(d.document_expiry)) continue;

      const key = normalizeDocKey(d.document_name || d.document_type || "");
      if (!key || counted.has(key)) continue;

      const points = DOCUMENT_POINTS[key] ?? 0;
      if (points > 0) {
        total += points;
        counted.add(key);
      }
    }

    return total;
  };

  const hasEnoughDocumentPoints = (): boolean => {
    if (!user) return false;
    return getStaffDocumentPoints(user) >= 100;
  };

  const performLogout = async () => {
    setLogoutModalVisible(false);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      if (token) await logoutUser();

      await AsyncStorage.multiRemove([
        "@user_id",
        "@auth_token",
        "user",
        "profileImage",
      ]);

      Toast.show({
        type: "success",
        text1: "Logged out successfully",
      });

      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    } catch {
      await AsyncStorage.multiRemove([
        "@user_id",
        "@auth_token",
        "user",
        "profileImage",
      ]);

      navigation.reset({
        index: 0,
        routes: [{ name: "Login" }],
      });
    }
  };

  const getFormattedLocation = (data: any) => {
    if (!data.address) return "Location not set";
    const placeName = data.address.split(",")[0].trim();
    const city = data.city ? data.city.trim() : "";
    const country = data.country ? data.country.trim() : "";

    if (city && country) {
      return `${placeName}, ${city}, ${country}`;
    }
    return placeName;
  };

  const capitalizeName = (name: string = "") => {
    return name
      .toLowerCase()
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const getUserTypeLabel = (type: string | undefined | null) => {
    switch (type) {
      case "customer":
        return "Customer Profile";
      case "staff":
        return "Staff Profile";
      case "contractor":
        return "Resource Partner Profile";
      default:
        return "Profile";
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <BrandLoader size={60} />

        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  const sections = getProfileSections(user?.user_type);
  tourStepNamesRef.current = sections
    .filter((sec: any) => PROFILE_CARD_TOUR_TEXT[sec.title])
    .map((sec: any) => `profile-${sec.title}`);

  // ─── Responsive layout (mobile / tablet / desktop) ──────────────────────
  const isTabletView = winW >= 768;
  const isDesktopView = winW >= 1100;
  const contentW = Math.min(winW, PROFILE_MAX_WIDTH);
  const pad = isDesktopView ? 32 : isTabletView ? 24 : 16;
  const innerW = contentW - pad * 2;
  const gridCols = isDesktopView ? 5 : isTabletView ? 4 : 3;
  const gridGap = isTabletView ? 14 : 10;
  const cardW = Math.floor((innerW - gridGap * (gridCols - 1)) / gridCols);
  const cardH = isTabletView ? 108 : winW < 360 ? 88 : 96;
  const showProgress =
    user?.user_type !== "customer" && user?.user_type !== "admin";

  const progressBlock = showProgress ? (
    <View
      style={[
        styles.progressSection,
        isTabletView && styles.progressSectionWide,
      ]}
    >
      <View style={styles.progressLabelRow}>
        <Text style={styles.progressLabel}>Profile Completion</Text>

        <Text style={styles.progressValue}>{completionPercentage}%</Text>
      </View>

      <View style={styles.progressBarBg}>
        <LinearGradient
          colors={[COLORS.primary, COLORS.lime]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.progressBarFill,
            { width: `${completionPercentage}%` as any },
          ]}
        />
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <LinearGradient
        colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={styles.heroSection}
      >
        {/* Glow dots */}
        <View style={styles.heroGlowDot} />
        <View style={styles.heroGlowLime} />

        <View
          style={[
            styles.innercontainer,
            { width: contentW, paddingHorizontal: pad },
          ]}
        >
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTitle}>My Profile</Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              {user?.user_type === "admin" && (
                <AdminHeaderActions
                  userId={user?.id ?? userId ?? undefined}
                  navigation={navigation}
                />
              )}
              {isTabletView && (
                <Image
                  source={LOGO}
                  style={styles.heroLogo}
                  resizeMode="contain"
                />
              )}
            </View>
          </View>

          <View style={isTabletView ? styles.heroRowWide : undefined}>
            <View
              style={[
                styles.profileInfoContainer,
                isTabletView && { flex: 1, marginBottom: 0 },
              ]}
            >
              <TouchableOpacity
                style={styles.avatarWrapper}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[COLORS.lime, COLORS.primary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.avatarRing}
                >
                  {profileImage ? (
                    <Image
                      source={{ uri: profileImage }}
                      style={styles.avatar}
                    />
                  ) : (
                    <LinearGradient
                      colors={["#064E48", "#0A7A6E"]}
                      style={styles.initialsAvatar}
                    >
                      <Text style={styles.initialsText}>
                        {getInitials(user?.name || "User")}
                      </Text>
                    </LinearGradient>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={styles.nameSection}>
                <Text style={styles.greeting} numberOfLines={2}>
                  {capitalizeName(user?.name || "User")}
                </Text>

                {!!user?.email && (
                  <Text style={styles.emailText} numberOfLines={1}>
                    {user.email}
                  </Text>
                )}

                <View style={styles.statusRow}>
                  {user?.user_type !== "customer" &&
                    user?.user_type !== "admin" && (
                      <View
                        style={[
                          styles.statusChip,
                          {
                            borderColor: isActive
                              ? "rgba(52,200,138,0.40)"
                              : "rgba(248,113,113,0.40)",
                            backgroundColor: isActive
                              ? "rgba(52,200,138,0.10)"
                              : "rgba(248,113,113,0.10)",
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor: isActive
                                ? COLORS.success
                                : COLORS.danger,
                            },
                          ]}
                        />

                        <Text
                          style={[
                            styles.statusChipText,
                            {
                              color: isActive ? COLORS.success : COLORS.danger,
                              marginLeft: 6,
                            },
                          ]}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </Text>
                      </View>
                    )}

                  {user?.address ? (
                    <View style={styles.addressChip}>
                      <MapPin size={13} color={COLORS.lime} />

                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={styles.addressText}
                      >
                        {getFormattedLocation(user)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {isTabletView && progressBlock}
          </View>

          {user?.user_type === "customer" && (
            <Text style={styles.infoTextBottom}>
              Keep your profile information up to date to ensure it stays
              accurate and complete.
            </Text>
          )}

          {!isTabletView && progressBlock}
        </View>
      </LinearGradient>

      <ScrollView
        ref={tourScrollRef}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120, alignItems: "center" }}
        keyboardShouldPersistTaps="handled"
        bounces={true}
      >
        <View style={{ width: contentW, paddingHorizontal: pad }}>
          {/* ── Service Area Notice (staff in a state we don't operate in) ── */}
          {user?.user_type === "staff" && (
            <ServiceAreaNotice state={user?.state || user?.staff?.state} />
          )}

          {/* ── Activation Banner ── */}
          {isOnlyBasicInfo() &&
            (user?.user_type === "contractor" ||
              user?.user_type === "staff") && (
              <View style={styles.activationBanner}>
                <Info
                  size={18}
                  color={COLORS.warning}
                  style={{ marginRight: 0, marginTop: 2 }}
                />
                <Text style={styles.activationBannerText}>
                  Please open the{" "}
                  <Text style={{ fontWeight: "800", color: COLORS.text }}>
                    Personal Information
                  </Text>{" "}
                  tab and complete your details to activate your profile.
                </Text>
              </View>
            )}

          {/* ── Expired Documents Banner ── */}
          {(() => {
            const expiredDocuments = getExpiredDocuments(user);
            const showExpiredBanner =
              expiredDocuments.length > 0 &&
              completionPercentage < 100 &&
              (user?.user_type === "contractor" || user?.user_type === "staff");

            if (!showExpiredBanner) return null;

            return (
              <View style={styles.incompleteTopBanner}>
                <AlertCircle
                  size={18}
                  color="#ff6b6b"
                  style={{ marginRight: 10, marginTop: 2 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.incompleteTopBannerTitle}>
                    {expiredDocuments.length === 1
                      ? "1 document has expired"
                      : `${expiredDocuments.length} documents have expired`}
                  </Text>
                  <Text style={styles.incompleteTopBannerText}>
                    {expiredDocuments
                      .map((d) => getDisplayName(d.document_name))
                      .join(", ")}
                    . Please update{" "}
                    {expiredDocuments.length === 1
                      ? "this document"
                      : "these documents"}{" "}
                    to keep your profile active.
                  </Text>
                </View>
              </View>
            );
          })()}

          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderBar} />
            <Text style={styles.sectionTitle}>Account Settings</Text>
          </View>

          <View style={[styles.gridContainer, { gap: gridGap }]}>
            {sections.map((section, index) => {
              const tourText = PROFILE_CARD_TOUR_TEXT[section.title];
              const Touch: any = tourText ? CopilotTouchable : TouchableOpacity;
              const cardEl = (
                <Touch
                  key={index}
                  onPress={() =>
                    handleSectionPress(
                      section.route,
                      section.locked,
                      section.title,
                    )
                  }
                  activeOpacity={0.75}
                  style={[styles.cardWrapper, { width: cardW }]}
                >
                  <View
                    style={[
                      styles.card,
                      { height: cardH },
                      section.isDanger && styles.cardDanger,
                      section.locked && styles.cardLocked,
                    ]}
                  >
                    <View
                      style={[
                        styles.cardHighlight,
                        section.isDanger && styles.cardHighlightDanger,
                      ]}
                    />

                    <View
                      style={[
                        styles.cardIconWrapper,
                        isTabletView && styles.cardIconWrapperWide,
                        { backgroundColor: section.iconBg },
                      ]}
                    >
                      {section.icon}
                      {section.locked && (
                        <View style={styles.lockBadge}>
                          <Lock size={11} color="#fff" />
                        </View>
                      )}
                      {section.title === "Admin Tasks" &&
                        adminTaskCount > 0 && (
                          <View style={styles.countBadge}>
                            <Text style={styles.countBadgeText}>
                              {adminTaskCount > 99 ? "99+" : adminTaskCount}
                            </Text>
                          </View>
                        )}
                    </View>

                    <Text
                      numberOfLines={2}
                      style={[
                        styles.cardLabel,
                        isTabletView && styles.cardLabelWide,
                        section.isDanger && styles.cardLabelDanger,
                        section.locked && styles.cardLabelLocked,
                      ]}
                    >
                      {section.title}
                    </Text>
                  </View>
                </Touch>
              );
              return tourText ? (
                <CopilotStep
                  key={index}
                  name={`profile-${section.title}`}
                  order={100 + index}
                  text={tourText}
                  active={tourPhase === "profile"}
                >
                  {cardEl}
                </CopilotStep>
              ) : (
                cardEl
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={chargeRatePopupVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          hasClosedChargeRatePopupRef.current = true; // Mark as closed
          setChargeRatePopupVisible(false);
        }}
      >
        <View style={styles.chargeModalOverlay}>
          <View style={styles.reqModalCard}>
            {/* Header */}
            <View style={styles.reqModalHeader}>
              <Text style={styles.reqModalHeaderTitle}>
                Complete Your Profile Requirements
              </Text>
              <TouchableOpacity
                onPress={() => {
                  hasClosedChargeRatePopupRef.current = true; // Mark as closed
                  setChargeRatePopupVisible(false);
                }}
                style={styles.chargeModalCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            <View style={styles.reqModalBody}>
              <View style={styles.reqStepRow}>
                <View style={styles.reqStepLeft}>
                  <View style={[styles.reqStepCircle, styles.reqStepCircle1]}>
                    <Text style={styles.reqStepNumber}>1</Text>
                  </View>
                  <View style={styles.reqStepLine} />
                </View>
                <View style={styles.reqStepContent}>
                  <Text style={styles.reqStepTitle}>
                    Select Your States Licensed
                  </Text>
                  <Text style={styles.reqStepDesc}>
                    Select the states where you currently hold a valid Security
                    Master License.
                  </Text>
                </View>
              </View>

              <View style={styles.reqStepRow}>
                <View style={styles.reqStepLeft}>
                  <View style={[styles.reqStepCircle, styles.reqStepCircle2]}>
                    <Text style={styles.reqStepNumber}>2</Text>
                  </View>
                  <View style={styles.reqStepLine} />
                </View>
                <View style={styles.reqStepContent}>
                  <Text style={styles.reqStepTitle}>
                    Upload Required Documents
                  </Text>
                  <Text style={styles.reqStepDesc}>
                    Add the required license and supporting documents for each
                    state you selected.
                  </Text>
                </View>
              </View>

              <View style={[styles.reqStepRow, { marginBottom: 0 }]}>
                <View style={styles.reqStepLeft}>
                  <View style={[styles.reqStepCircle, styles.reqStepCircle3]}>
                    <Text style={styles.reqStepNumber}>3</Text>
                  </View>
                </View>
                <View style={styles.reqStepContent}>
                  <Text style={styles.reqStepTitle}>Request Charge Rates</Text>
                  <Text style={styles.reqStepDesc}>
                    Once your states and documents are complete, request the
                    charge rates applicable to your selected states.
                  </Text>
                </View>
              </View>

              <View style={styles.reqInfoBox}>
                <View style={styles.reqInfoIcon}>
                  <Text style={styles.reqInfoIconText}>i</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reqInfoTitle}>Why is this required?</Text>
                  <Text style={styles.reqInfoDesc}>
                    Your charge rates are based on the states where you are
                    licensed and verified. Completing all three steps ensures
                    your profile is ready to operate in those states.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Locked Section Modal (teal theme) ── */}
      <Modal
        visible={lockedModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLockedModalVisible(false)}
      >
        <View style={styles.lockedModalOverlay}>
          <View style={styles.lockedModalCard}>
            {/* Top accent – primary teal */}
            <View
              style={[
                styles.lockedModalAccent,
                { backgroundColor: COLORS.primary },
              ]}
            />

            {/* Icon */}
            <View style={styles.lockedModalIconWrap}>
              <View
                style={[
                  styles.lockedModalIconCircle,
                  {
                    backgroundColor: COLORS.primaryGlow,
                    borderColor: COLORS.primaryBorder,
                  },
                ]}
              >
                <Lock size={28} color={COLORS.lime} />
              </View>
            </View>

            {/* Title */}
            <Text style={styles.lockedModalTitle}>{lockedModalTitle}</Text>

            {/* Message */}
            <Text style={styles.lockedModalMessage}>{lockedModalMessage}</Text>

            {/* Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.lockedModalBtn,
                { backgroundColor: COLORS.primary },
              ]}
              onPress={() => setLockedModalVisible(false)}
            >
              <Text style={[styles.lockedModalBtnText, { color: "#fff" }]}>
                Got it
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Logout Confirmation Modal (red) ── */}
      <Modal
        visible={logoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutModalVisible(false)}
      >
        <View style={styles.lockedModalOverlay}>
          <View style={styles.lockedModalCard}>
            {/* Top accent – danger red */}
            <View
              style={[styles.lockedModalAccent, { backgroundColor: "#EF4444" }]}
            />

            {/* Icon */}
            <View style={styles.lockedModalIconWrap}>
              <View
                style={[
                  styles.lockedModalIconCircle,
                  {
                    backgroundColor: COLORS.dangerBg,
                    borderColor: "rgba(248,113,113,0.35)",
                  },
                ]}
              >
                <LogOut size={28} color="#EF4444" />
              </View>
            </View>

            {/* Title */}
            <Text style={styles.lockedModalTitle}>Log Out</Text>

            {/* Message */}
            <Text style={styles.lockedModalMessage}>
              Are you sure you want to log out of your account?
            </Text>

            {/* Buttons */}
            <View style={styles.logoutBtnRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.logoutCancelBtn}
                onPress={() => setLogoutModalVisible(false)}
              >
                <Text style={styles.logoutCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.logoutConfirmBtn}
                onPress={performLogout}
              >
                <Text style={styles.logoutConfirmText}>Log Out</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 20,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },

  // ─── Hero ───────────────────────────────────────────────────────────────
  innercontainer: {
    paddingTop: 16,
    paddingBottom: 18,
    alignSelf: "center",
  },
  heroSection: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primaryBorder,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
    alignItems: "center",
  },
  heroGlowDot: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.primaryGlow,
    top: -110,
    right: -60,
  },
  heroGlowLime: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.limeGlow,
    bottom: -100,
    left: -100,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.4,
  },
  heroLogo: { width: 90, height: 34 },
  heroRowWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 24,
  },

  profileInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 14,
  },
  avatarWrapper: {
    alignItems: "center",
  },
  avatarRing: {
    padding: 3,
    borderRadius: 50,
    shadowColor: COLORS.lime,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 8,
  },
  avatar: {
    width: 78,
    height: 78,
    borderRadius: 44,
    borderWidth: 3,
    borderColor: COLORS.background,
  },
  initialsAvatar: {
    width: 78,
    height: 78,
    borderRadius: 44,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: COLORS.background,
  },
  initialsText: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
  },
  nameSection: {
    flex: 1,
  },
  greeting: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    textTransform: "capitalize",
    letterSpacing: -0.2,
  },
  emailText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  infoTextBottom: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "600",
    lineHeight: 19,
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "nowrap",
    gap: 8,
  },
  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: "800",
  },
  addressChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    backgroundColor: COLORS.limeGlow,
  },
  addressText: {
    fontSize: 10,
    color: COLORS.text,
    fontWeight: "600",
    marginLeft: 6,
    flexShrink: 1,
  },

  progressSection: {
    backgroundColor: "rgba(0,0,0,0.25)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  progressSectionWide: {
    marginTop: 0,
    width: 340,
  },
  progressLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 5,
  },
  progressLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "300",
  },
  progressValue: {
    color: COLORS.lime,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: "rgba(255,255,255,0.10)",
    borderRadius: 10,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 10,
  },

  // ─── Section header + grid ──────────────────────────────────────────────
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 24,
    paddingBottom: 7,
  },
  sectionHeaderBar: {
    width: 5,
    height: 22,
    borderRadius: 4,
    backgroundColor: COLORS.lime,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "400",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  cardWrapper: {
    borderRadius: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
  },
  card: {
    width: "100%",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
    paddingHorizontal: 4,
  },
  cardHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.primary,
    opacity: 0.95,
  },
  cardHighlightDanger: {
    backgroundColor: COLORS.danger,
  },
  cardDanger: {
    borderColor: "rgba(248,113,113,0.40)",
    backgroundColor: "rgba(248,113,113,0.05)",
  },
  cardLocked: {
    opacity: 0.55,
  },
  cardIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  cardIconWrapperWide: {
    width: 40,
    height: 40,
    borderRadius: 17,
  },
  cardLabel: {
    color: "#E6EEEC",
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 10,
    marginTop: 7,
  },
  cardLabelWide: {
    fontSize: 12,
    lineHeight: 10,
  },
  cardLabelDanger: {
    color: COLORS.danger,
  },
  cardLabelLocked: {
    color: COLORS.textMuted,
  },
  lockBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: "#EF4444",
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: COLORS.card,
  },

  countBadge: {
    position: "absolute",
    top: -7,
    right: -9,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: COLORS.card,
  },
  countBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
  },

  // ── Requirements popup (dark) ──
  chargeModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  chargeModalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },
  reqModalCard: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  reqModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.heroBg2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primaryBorder,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  reqModalHeaderTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    flex: 1,
    paddingRight: 8,
  },
  reqModalBody: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 20,
  },
  reqStepRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  reqStepLeft: {
    width: 38,
    alignItems: "center",
  },
  reqStepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  reqStepCircle1: {
    backgroundColor: "rgba(52,200,138,0.18)",
    borderColor: "rgba(52,200,138,0.5)",
  },
  reqStepCircle2: {
    backgroundColor: "rgba(245,166,35,0.18)",
    borderColor: "rgba(245,166,35,0.5)",
  },
  reqStepCircle3: {
    backgroundColor: "rgba(167,139,250,0.18)",
    borderColor: "rgba(167,139,250,0.5)",
  },
  reqStepNumber: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },
  reqStepLine: {
    width: 2,
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.10)",
    marginVertical: 4,
    minHeight: 28,
  },
  reqStepContent: {
    flex: 1,
    paddingLeft: 12,
    paddingBottom: 18,
  },
  reqStepTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 4,
  },
  reqStepDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  reqInfoBox: {
    flexDirection: "row",
    backgroundColor: COLORS.primaryGlow,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
    marginBottom: 4,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  reqInfoIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  reqInfoIconText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
  },
  reqInfoTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 4,
  },
  reqInfoDesc: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },

  // ── Shared modal base (dark) ──
  lockedModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  lockedModalCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    paddingBottom: 15,
    elevation: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
  },
  lockedModalAccent: {
    height: 5,
  },
  lockedModalIconWrap: {
    alignItems: "center",
    marginTop: 10,
    marginBottom: 14,
  },
  lockedModalIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  lockedModalTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 5,
    paddingHorizontal: 24,
  },
  lockedModalMessage: {
    fontSize: 11.5,
    lineHeight: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 15,
  },
  lockedModalBtn: {
    marginHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  lockedModalBtnText: {
    fontSize: 12.5,
    fontWeight: "800",
    letterSpacing: 0.3,
  },

  // ── Logout specific ──
  logoutBtnRow: {
    flexDirection: "row",
    marginHorizontal: 24,
    gap: 12,
  },
  logoutCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  logoutCancelText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  logoutConfirmBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#EF4444",
    alignItems: "center",
  },
  logoutConfirmText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },

  // ── Banners ──
  activationBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: COLORS.warningBg,
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: "rgba(245,166,35,0.35)",
    gap: 10,
  },
  activationBannerText: {
    flex: 1,
    fontSize: 13,
    color: "#F6C471",
    lineHeight: 20,
  },
  incompleteTopBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(255, 107, 107, 0.10)",
    borderRadius: 16,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.35)",
  },
  incompleteTopBannerTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ff6b6b",
    marginBottom: 3,
  },
  incompleteTopBannerText: {
    fontSize: 10.5,
    color: "#fca5a5",
    lineHeight: 14,
  },
});
