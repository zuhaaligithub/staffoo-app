import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  StatusBar,
  useWindowDimensions,
  Animated,
  Pressable,
  Modal,
  RefreshControl,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import LinearGradient from "react-native-linear-gradient";
import {
  BASE_URL,
  getUserProfile,
  getContractorStaff,
  postGuardJobs,
} from "../services/authApi";
import {
  Briefcase,
  CalendarDays,
  Clock,
  FileWarning,
  FileText,
  ChevronRight,
  BellRing,
  X,
  Bell,
  MapPin,
  Timer,
} from "lucide-react-native";
import BrandLoader from "./BrandLoader";
import AdminDashboard from "./AdminDashboard";
import { CopilotStep, walkthroughable } from "react-native-copilot";
import { useTourPhase } from "./tour";

const CopilotTouchable = walkthroughable(TouchableOpacity);
const CopilotView = walkthroughable(View);

const LOGO = require("../assets/staffoo.png");

// Max width of the content column on tablet / desktop / web
const CONTENT_MAX_WIDTH = 1200;

// ─── Theme (Staffoo brand: teal #087F72 + lime #A6BE4E) ─────────────────────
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
  successBg: "rgba(52,200,138,0.14)",
  successBorder: "rgba(52,200,138,0.32)",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  dangerBorder: "rgba(248,113,113,0.32)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.10)",
  warningBorder: "rgba(245,166,35,0.32)",
  blue: "#4B9EF5",
  blueBg: "rgba(75,158,245,0.14)",
  blueBorder: "rgba(75,158,245,0.32)",
  purple: "#A78BFA",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

const ACCENTS = {
  teal: { icon: COLORS.primaryLight, tint: "rgba(8,127,114,0.22)" },
  lime: { icon: COLORS.lime, tint: COLORS.limeGlow },
  blue: { icon: COLORS.blue, tint: "rgba(75,158,245,0.18)" },
  purple: { icon: COLORS.purple, tint: "rgba(167,139,250,0.18)" },
  amber: { icon: COLORS.warning, tint: "rgba(245,166,35,0.18)" },
} as const;

const getExpiryStatus = (
  expiryStr?: string,
): "expired" | "expiring_soon" | "ok" | "none" => {
  if (!expiryStr) return "none";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryStr);
  expiry.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil(
    (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) return "expired";
  if (diffDays <= 30) return "expiring_soon";
  return "ok";
};

const getJobStatusInfo = (
  job: any,
  type: "customer" | "contractor" | "staff",
): { label: string; key: string } => {
  const status = (job?.job_status || "pending").toLowerCase().trim();
  const paymentStatus = (job?.payment_status || "").toLowerCase().trim();
  const contractorInvoice = Number(job?.contractor_invoice ?? 0);

  const isAccepted =
    job?.accepted_by !== null &&
    job?.accepted_by !== undefined &&
    job?.accepted_by !== "" &&
    job?.accepted_by !== 0 &&
    job?.accepted_by !== "0";

  // Same rule used on Applications / WeeklyRoster screen
  // Customer + accepted by Resource Partner + not contractor invoice
  // → show "Job assigned – waiting for payment"
  if (
    type === "customer" &&
    isAccepted &&
    contractorInvoice !== 1 &&
    (status === "pending" ||
      paymentStatus === "pending" ||
      paymentStatus === "not_required")
  ) {
    return {
      label: "Job assigned – waiting for payment",
      key: "waiting_payment",
    };
  }

  // Contractor side (softer label)
  if (
    type === "contractor" &&
    isAccepted &&
    contractorInvoice !== 1 &&
    (status === "pending" || paymentStatus === "pending")
  ) {
    return {
      label: "Job Assigned – Payment Pending",
      key: "waiting_payment",
    };
  }

  return {
    label: status,
    key: status,
  };
};

export default function HomeScreen({ navigation }: any) {
  const tourPhase = useTourPhase();
  const { width: winW } = useWindowDimensions();
  const [sites, setSites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLoaded, setUserLoaded] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [userType, setUserType] = useState<"customer" | "contractor" | "staff">(
    "staff",
  );
  const [showJobAlert, setShowJobAlert] = useState(false);
  const slideAnim = useState(new Animated.Value(-120))[0]; // for smooth slide-in
  const [isActive, setIsActive] = useState<boolean>(false);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [availableJobsCount, setAvailableJobsCount] = useState(0);
  const [docsExpiringCount, setDocsExpiringCount] = useState(0);
  const [activeGuardsCount, setActiveGuardsCount] = useState(0);
  const [pendingAssigningCount, setPendingAssigningCount] = useState(0);
  const [statsLoading, setStatsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchCustomerSites();
      if (user) {
        await fetchDashboardStats(userType, user);
      }
    } finally {
      setRefreshing(false);
    }
  };
  const isStaffooStaff = Number(user?.user_id) === 1;
  const canSeeJobNotifications =
    userType === "contractor" || (userType === "staff" && isStaffooStaff);
  const currentDate = new Date();
  const [weekStart] = useState(() => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - d.getDay() + (d.getDay() === 0 ? -6 : 1));
    return d;
  });
  const formatDateMMDDYYYY = (date: Date) =>
    `${(date.getMonth() + 1).toString().padStart(2, "0")}-${date
      .getDate()
      .toString()
      .padStart(2, "0")}-${date.getFullYear()}`;

  const capitalizeWords = (text: string = "") =>
    text.replace(/\b\w/g, (char) => char.toUpperCase());

  const calculateTotalHours = (jobRoster: any[]) => {
    if (!jobRoster || jobRoster.length === 0) return 0;
    return jobRoster.reduce((total, job) => {
      if (job.start && job.end) {
        const start = new Date(job.start);
        const end = new Date(job.end);
        const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
        return total + Math.max(0, hours);
      }
      return total;
    }, 0);
  };

  const fetchDashboardStats = async (
    type: "customer" | "contractor" | "staff",
    userData: any,
  ) => {
    if (!userData?.id) return;
    // Admin has its own dashboard (AdminDashboard) - skip staff/contractor stats
    if (userData?.user_type === "admin") {
      setStatsLoading(false);
      return;
    }
    setStatsLoading(true);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) return;

      if (type === "staff" || type === "contractor") {
        try {
          const res = await axios.get(
            `${BASE_URL}/jobs/available/${userData.id}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );

          const jobs = res.data?.data?.jobs;

          let count = 0;

          if (typeof jobs?.total === "number") {
            count = jobs.total;
          } else if (typeof res.data?.data?.total === "number") {
            count = res.data.data.total;
          } else if (Array.isArray(jobs?.data)) {
            count = jobs.data.length;
          } else if (Array.isArray(jobs)) {
            count = jobs.length;
          }

          setAvailableJobsCount(count);
        } catch (e) {
          console.log("Dashboard: available jobs count error", e);
        }
      }

      if (type === "staff") {
        try {
          const profileRes = await getUserProfile(userData.id);
          const docs =
            profileRes?.documents || profileRes?.data?.documents || [];
          const expiringCount = docs.filter((d: any) => {
            const status = getExpiryStatus(d.document_expiry);
            return status === "expired" || status === "expiring_soon";
          }).length;
          setDocsExpiringCount(expiringCount);
        } catch (e) {
          console.log("Dashboard: documents summary error", e);
        }
      }

      if (type === "contractor") {
        try {
          const staffRes = await getContractorStaff(userData.id);
          setActiveGuardsCount(
            Array.isArray(staffRes?.guards) ? staffRes.guards.length : 0,
          );
        } catch (e) {
          console.log("Dashboard: contractor staff count error", e);
        }

        try {
          const [todayRes, weekRes] = await Promise.all([
            postGuardJobs("confirmed", "today"),
            postGuardJobs("confirmed", "week"),
          ]);
          const todayJobs: any[] = Array.isArray(todayRes?.data)
            ? todayRes.data
            : [];
          const weekJobs: any[] = Array.isArray(weekRes?.data)
            ? weekRes.data
            : [];
          const unassigned = [...todayJobs, ...weekJobs].filter(
            (job) => !job.guards,
          ).length;
          setPendingAssigningCount(unassigned);
        } catch (e) {
          console.log("Dashboard: pending assigning count error", e);
        }
      }
    } finally {
      setStatsLoading(false);
    }
  };

  const [prevAvailableJobsCount, setPrevAvailableJobsCount] = useState<
    number | null
  >(null);
  const hasShownJobAlertRef = useRef(false);

  useEffect(() => {
    if (!canSeeJobNotifications) return;
    if (statsLoading) return;

    if (prevAvailableJobsCount === null) {
      setPrevAvailableJobsCount(availableJobsCount);

      if (availableJobsCount > 0 && !hasShownJobAlertRef.current) {
        hasShownJobAlertRef.current = true;
        setShowJobAlert(true);
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 65,
          friction: 9,
        }).start();
      }
      return;
    }

    if (
      availableJobsCount > prevAvailableJobsCount &&
      !hasShownJobAlertRef.current
    ) {
      hasShownJobAlertRef.current = true;
      setShowJobAlert(true);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 9,
      }).start();
    }

    setPrevAvailableJobsCount(availableJobsCount);
  }, [availableJobsCount, statsLoading, canSeeJobNotifications]);

  const closeJobAlert = () => {
    Animated.timing(slideAnim, {
      toValue: -120,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setShowJobAlert(false));
  };

  const goToAvailableJobs = () => {
    closeJobAlert();
    navigation.navigate("StaffShifts");
  };

  const fetchCustomerSites = async () => {
    setLoading(true);
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const userStr = await AsyncStorage.getItem("user");

      if (!token || !userStr) return;

      const userData = JSON.parse(userStr);
      // Admin does not use the weekly shifts list
      if (userData?.user_type === "admin") return;
      const start = formatDateMMDDYYYY(weekStart);
      const end = formatDateMMDDYYYY(
        new Date(weekStart.getTime() + 6 * 86400000),
      );

      const payload = {
        user_id: [userData.id],
        start,
        end,
        roster_id: "1",
        page: 1,
      };

      const res = await axios.post(`${BASE_URL}/job-details`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.data?.success) {
        setSites(res.data.data || []);
      }
    } catch (err) {
      console.log("Fetch sites error:", err);
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name: string): string => {
    if (!name) return "U";
    const nameParts = name.trim().split(" ").filter(Boolean);
    if (nameParts.length === 1) return nameParts[0].charAt(0).toUpperCase();
    return (
      nameParts[0].charAt(0).toUpperCase() +
      nameParts[nameParts.length - 1].charAt(0).toUpperCase()
    );
  };

  const determineUserType = (
    userData: any,
  ): "customer" | "contractor" | "staff" => {
    if (!userData) return "staff";
    if (
      userData.role === "customer" ||
      userData.user_type === "customer" ||
      userData.type === "customer"
    )
      return "customer";
    if (
      userData.role === "contractor" ||
      userData.user_type === "contractor" ||
      userData.type === "contractor"
    )
      return "contractor";
    return "staff";
  };

  const capitalizeName = (name: string = "") =>
    name
      .toLowerCase()
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");

  useEffect(() => {
    fetchCustomerSites();
  }, []);

  useEffect(() => {
    const loadProfileAndLocation = async () => {
      try {
        const storedUser = await AsyncStorage.getItem("user");
        const cachedImage = await AsyncStorage.getItem("profileImage");

        if (!storedUser) return;

        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        setIsActive(parsedUser.is_active);

        const type = determineUserType(parsedUser);
        setUserType(type);

        // 1) Prefer cached image
        if (cachedImage) {
          setProfileImage(cachedImage);
          return;
        }

        const BASE_IMAGE_URL = "https://apis-staging.staffoo.com.au/storage/";
        // const BASE_IMAGE_URL = "https://apis.staffoo.com.au/storage/";

        // 2) Try local user object (works for staff)
        const localPath =
          parsedUser?.staff?.profile_image ||
          parsedUser?.customer?.profile_image ||
          parsedUser?.contractor?.profile_image ||
          parsedUser?.profile_image ||
          parsedUser?.avatar ||
          parsedUser?.image ||
          null;

        if (localPath) {
          const uri =
            typeof localPath === "string" &&
            (localPath.startsWith("http://") ||
              localPath.startsWith("https://"))
              ? localPath
              : `${BASE_IMAGE_URL}${localPath}`;
          setProfileImage(uri);
          return;
        }

        // 3) Fallback: fetch full profile from API (customer + contractor)
        if (parsedUser?.id) {
          try {
            const profileRes = await getUserProfile(parsedUser.id);
            const profile = profileRes?.data || profileRes || {};

            const apiPath =
              profile?.staff?.profile_image ||
              profile?.customer?.profile_image ||
              profile?.contractor?.profile_image ||
              profile?.profile_image ||
              profile?.avatar ||
              profile?.image ||
              profile?.user?.profile_image ||
              null;

            if (apiPath) {
              const uri =
                typeof apiPath === "string" &&
                (apiPath.startsWith("http://") ||
                  apiPath.startsWith("https://"))
                  ? apiPath
                  : `${BASE_IMAGE_URL}${apiPath}`;

              setProfileImage(uri);
              // Cache so next open is instant
              await AsyncStorage.setItem("profileImage", uri);
            }
          } catch (e) {
            console.log("Profile image fetch error:", e);
          }
        }
      } catch (e) {
        console.log("loadProfileAndLocation error:", e);
      } finally {
        setUserLoaded(true);
      }
    };

    loadProfileAndLocation();
  }, []);

  const formatShiftDate = (dateString?: string) => {
    if (!dateString) return "--/--/----";

    const date = new Date(dateString.replace(" ", "T"));

    if (Number.isNaN(date.getTime())) {
      return "--/--/----";
    }

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
  };

  useEffect(() => {
    if (!user) return;
    fetchDashboardStats(userType, user);
  }, [user, userType]);

  const getStatusStyle = (status: string) => {
    switch (status?.toLowerCase()) {
      case "waiting_payment":
        return {
          backgroundColor: COLORS.dangerBg,
          borderColor: COLORS.dangerBorder,
          color: COLORS.danger,
        };
      case "pending":
        return {
          backgroundColor: COLORS.warningBg,
          borderColor: COLORS.warningBorder,
          color: COLORS.warning,
        };
      case "confirmed":
        return {
          backgroundColor: COLORS.successBg,
          borderColor: COLORS.successBorder,
          color: COLORS.success,
        };
      case "completed":
        return {
          backgroundColor: COLORS.blueBg,
          borderColor: COLORS.blueBorder,
          color: COLORS.blue,
        };
      default:
        return {
          backgroundColor: COLORS.card,
          borderColor: COLORS.cardBorder,
          color: COLORS.textMuted,
        };
    }
  };

  const thisWeekHours = calculateTotalHours(sites);
  const upcomingShiftsCount = sites.length;
  const activeJobsCount = new Set(
    sites.map((s: any) => s.site?.id ?? s.site_id ?? s.id),
  ).size;

  const bannerContent = {
    title:
      userType === "customer"
        ? "Post Jobs & Manage Your Workforce"
        : userType === "contractor"
        ? "Manage Your Team & Schedule Shifts"
        : "Discover Your Next Opportunity",
  };

  // ─── Responsive layout (mobile / tablet / desktop) ──────────────────────
  const isTablet = winW >= 768;
  const isDesktop = winW >= 1100;
  const contentW = Math.min(winW, CONTENT_MAX_WIDTH);
  const pad = isDesktop ? 32 : isTablet ? 24 : 16;
  const innerW = contentW - pad * 2;
  const statCols = isTablet ? 4 : 2;
  const statGap = 12;
  const statW = Math.floor((innerW - statGap * (statCols - 1)) / statCols);
  const shiftCols = isDesktop ? 3 : isTablet ? 2 : 1;
  const shiftGap = 14;
  const shiftW =
    shiftCols === 1
      ? innerW
      : Math.floor((innerW - shiftGap * (shiftCols - 1)) / shiftCols);

  if (loading || !userLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <BrandLoader size={60} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  // Admin: show the admin dashboard instead of the home page
  if (user?.user_type === "admin") {
    return <AdminDashboard navigation={navigation} user={user} />;
  }

  const heroMetrics =
    userType === "customer"
      ? [
          { value: String(upcomingShiftsCount), label: "Shifts" },
          { value: String(activeJobsCount), label: "Jobs" },
        ]
      : [
          { value: thisWeekHours.toFixed(1), label: "Hours" },
          { value: String(upcomingShiftsCount), label: "Shifts" },
        ];

  const renderStat = (
    label: string,
    value: string | number,
    unit: string | null,
    accent: { icon: string; tint: string },
    Icon: any,
  ) => (
    <View style={[styles.statCard, { width: statW }]}>
      <View style={[styles.statAccentLine, { backgroundColor: accent.icon }]} />
      <View style={[styles.statIconBadge, { backgroundColor: accent.tint }]}>
        <Icon size={18} color={accent.icon} />
      </View>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.statValue}>
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Fixed Header */}
      <View style={[styles.headerOuter, { maxWidth: CONTENT_MAX_WIDTH }]}>
        <View style={[styles.header, { paddingHorizontal: pad }]}>
          <CopilotStep
            name="home-profile"
            order={1}
            text="Tap your photo to open and edit your profile details."
            active={tourPhase === "main"}
          >
            <CopilotTouchable
              style={styles.avatarBox}
              onPress={() => navigation.navigate("ProfileSetup")}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[COLORS.lime, COLORS.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.avatarRing}
              >
                {profileImage ? (
                  <Image source={{ uri: profileImage }} style={styles.avatar} />
                ) : (
                  <View style={styles.initialsAvatar}>
                    <Text style={styles.initialsText}>
                      {getInitials(user?.name || "User")}
                    </Text>
                  </View>
                )}
              </LinearGradient>
              <View style={styles.welcomeContent}>
                <Text style={styles.welcomeText}>Welcome back!</Text>
                <Text
                  style={[styles.name, { maxWidth: Math.max(winW - 170, 140) }]}
                  numberOfLines={2}
                  ellipsizeMode="tail"
                >
                  {capitalizeName(user?.name || "User Name")}
                </Text>
              </View>
            </CopilotTouchable>
          </CopilotStep>

          <View style={styles.headerRight}>
            {isTablet && (
              <Image
                source={LOGO}
                style={styles.headerLogo}
                resizeMode="contain"
              />
            )}

            {canSeeJobNotifications && (
              <TouchableOpacity
                style={[
                  styles.bellButton,
                  availableJobsCount > 0 && styles.bellButtonActive,
                ]}
                activeOpacity={0.7}
                onPress={() => {
                  if (availableJobsCount > 0) {
                    navigation.navigate("StaffShifts");
                  }
                }}
              >
                <View style={styles.bellIconWrapper}>
                  {availableJobsCount > 0 ? (
                    <BellRing size={22} color={COLORS.lime} />
                  ) : (
                    <Bell size={22} color={COLORS.textSecondary} />
                  )}

                  {availableJobsCount > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {availableJobsCount > 9 ? "9+" : availableJobsCount}
                      </Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Main Scroll */}
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainScrollContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled={true}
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
          {/* Hero Banner */}
          <View style={[styles.heroCard, isTablet && styles.heroCardWide]}>
            <LinearGradient
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.heroGlowTeal} />
            <View style={styles.heroGlowLime} />

            <View style={isTablet ? styles.heroTextWide : undefined}>
              <View style={styles.heroPill}>
                <View style={styles.heroPillDot} />
                <Text style={styles.heroPillText}>THIS WEEK</Text>
              </View>
              <Text
                style={[styles.heroTitle, isTablet && styles.heroTitleWide]}
              >
                {bannerContent.title}
              </Text>
              <Text style={styles.heroSubtitle}>
                {userType === "customer"
                  ? `This week · ${upcomingShiftsCount} shift${
                      upcomingShiftsCount === 1 ? "" : "s"
                    } across ${activeJobsCount} job${
                      activeJobsCount === 1 ? "" : "s"
                    }`
                  : `This week · ${thisWeekHours.toFixed(
                      1,
                    )} hours across ${upcomingShiftsCount} shift${
                      upcomingShiftsCount === 1 ? "" : "s"
                    }`}
              </Text>
            </View>

            {isTablet && (
              <View style={styles.heroMetrics}>
                {heroMetrics.map((m) => (
                  <View key={m.label} style={styles.heroMetric}>
                    <Text style={styles.heroMetricValue}>{m.value}</Text>
                    <Text style={styles.heroMetricLabel}>{m.label}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Overview Section */}
          <View style={styles.section}>
            {userType !== "customer" && (
              <View style={styles.sectionHeaderWrap}>
                <View style={styles.sectionHeaderBar} />
                <Text style={styles.overviewText}>Overview</Text>
              </View>
            )}
            <CopilotStep
              name="home-stats"
              order={2}
              text="Your overview - jobs and shift numbers update here."
              active={tourPhase === "main"}
            >
              <CopilotView style={[styles.statsGrid, { gap: statGap }]}>
                {/* Show all 4 cards for Staffoo staff (user_id === 1) AND contractors */}
                {(user?.user_id === 1 ||
                  user?.id === 1 ||
                  userType === "contractor") && (
                  <>
                    {renderStat(
                      "This week",
                      thisWeekHours.toFixed(1),
                      "hrs",
                      ACCENTS.teal,
                      Clock,
                    )}
                    {renderStat(
                      "Upcoming",
                      upcomingShiftsCount,
                      "shifts",
                      ACCENTS.blue,
                      CalendarDays,
                    )}
                    {renderStat(
                      "New offers",
                      statsLoading ? "—" : availableJobsCount,
                      null,
                      ACCENTS.purple,
                      Briefcase,
                    )}
                    {renderStat(
                      "Documents Expiring",
                      statsLoading ? "—" : docsExpiringCount,
                      null,
                      ACCENTS.amber,
                      FileWarning,
                    )}
                  </>
                )}
              </CopilotView>
            </CopilotStep>

            {(userType === "staff" || userType === "contractor") && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation.navigate("Documents")}
                style={[
                  styles.docsRow,
                  !statsLoading && docsExpiringCount > 0 && styles.docsRowAlert,
                ]}
              >
                <View
                  style={[
                    styles.docsIconBadge,
                    {
                      backgroundColor:
                        !statsLoading && docsExpiringCount > 0
                          ? ACCENTS.amber.tint
                          : ACCENTS.teal.tint,
                    },
                  ]}
                >
                  <FileText
                    size={20}
                    color={
                      !statsLoading && docsExpiringCount > 0
                        ? ACCENTS.amber.icon
                        : ACCENTS.teal.icon
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docsRowLabel}>Documents</Text>
                  <Text style={styles.docsRowText}>
                    {statsLoading
                      ? "Checking your documents…"
                      : docsExpiringCount > 0
                      ? `${docsExpiringCount} document${
                          docsExpiringCount === 1 ? "" : "s"
                        } need attention`
                      : "All documents up to date"}
                  </Text>
                </View>
                <View style={styles.chevronCircle}>
                  <ChevronRight size={18} color={COLORS.text} />
                </View>
              </TouchableOpacity>
            )}
          </View>

          {/* Shifts */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderWrap}>
                <View style={styles.sectionHeaderBar} />
                <Text style={styles.sectionTitle}>Shifts This Week</Text>
              </View>
              {sites.length > 0 && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  style={styles.seeAllBtn}
                  onPress={() => navigation.navigate("Applications")}
                >
                  <Text style={styles.seeAll}>See All</Text>
                  <ChevronRight size={14} color={COLORS.lime} />
                </TouchableOpacity>
              )}
            </View>

            {sites.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}>
                  <CalendarDays size={26} color={COLORS.primaryLight} />
                </View>
                <Text style={styles.noShiftText}>
                  No shifts found this week.
                </Text>
              </View>
            ) : (
              <View style={[styles.shiftsGrid, { gap: shiftGap }]}>
                {sites.map((job: any) => {
                  const statusInfo = getJobStatusInfo(job, userType);
                  const shiftDate = formatShiftDate(job.start);
                  const startTime =
                    job.start?.split(" ")[1]?.slice(0, 5) || "--:--";
                  const endTime =
                    job.end?.split(" ")[1]?.slice(0, 5) || "--:--";
                  const statusStyle = getStatusStyle(statusInfo.key);

                  return (
                    <View
                      key={job.id}
                      style={[styles.siteCard, { width: shiftW }]}
                    >
                      <LinearGradient
                        colors={[COLORS.cardElevated, COLORS.card]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                      <View
                        style={[
                          styles.siteStripe,
                          {
                            backgroundColor:
                              statusStyle.color === COLORS.textMuted
                                ? COLORS.primary
                                : statusStyle.color,
                          },
                        ]}
                      />
                      <View style={styles.siteCardInner}>
                        {/* Site name + status */}
                        <View style={styles.siteNameRow}>
                          <Text
                            style={styles.siteName}
                            numberOfLines={1}
                            ellipsizeMode="tail"
                          >
                            {job.site?.site_name || "Unnamed Site"}
                          </Text>

                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor: statusStyle.backgroundColor,
                                borderColor: statusStyle.borderColor,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusText,
                                { color: statusStyle.color },
                              ]}
                            >
                              {statusInfo.label}
                            </Text>
                          </View>
                        </View>

                        {/* Address */}
                        <View style={styles.addressRow}>
                          <MapPin
                            size={14}
                            color={COLORS.lime}
                            style={{ marginTop: 1 }}
                          />

                          <Text
                            style={styles.siteAddress}
                            numberOfLines={3}
                            ellipsizeMode="tail"
                          >
                            {job.site?.address || "No address available"}
                          </Text>
                        </View>

                        {/* Date + Time + Hours */}
                        <View style={styles.metaChipsRow}>
                          <View style={styles.metaChip}>
                            <CalendarDays
                              size={13}
                              color={COLORS.primaryLight}
                            />
                            <Text style={styles.metaChipText}>{shiftDate}</Text>
                          </View>

                          <View style={styles.metaChip}>
                            <Clock size={13} color={COLORS.primaryLight} />
                            <Text style={styles.metaChipText}>
                              {startTime} - {endTime}
                            </Text>
                          </View>

                          <View style={styles.metaChip}>
                            <Timer size={13} color={COLORS.primaryLight} />
                            <Text style={styles.metaChipText}>
                              {job.hours || 0} hours
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Divider */}
                      <View style={styles.cardDivider} />

                      {/* Assigned Guard */}
                      <View style={styles.cardBottom}>
                        <View style={styles.guardWrap}>
                          <View style={styles.guardAvatar}>
                            <Text style={styles.guardAvatarText}>
                              {getInitials(job.guards?.name || "Unassigned")}
                            </Text>
                          </View>

                          <View style={styles.guardInfo}>
                            <Text style={styles.guardLabel}>Assigned to</Text>

                            <Text
                              style={styles.guardName}
                              numberOfLines={1}
                              ellipsizeMode="tail"
                            >
                              {job.guards?.name
                                ? capitalizeWords(job.guards.name)
                                : "Unassigned"}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <Modal
        transparent
        visible={showJobAlert}
        animationType="none"
        statusBarTranslucent
      >
        <Pressable style={styles.overlay} onPress={closeJobAlert}>
          <Animated.View
            style={[
              styles.notificationCard,
              { transform: [{ translateY: slideAnim }] },
            ]}
          >
            <View style={styles.accentBar} />

            <View style={styles.notificationContent}>
              <View style={styles.notificationIconBox}>
                <BellRing size={22} color={COLORS.lime} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.notificationTitle}>
                  {availableJobsCount === 1
                    ? "New Job Available"
                    : `${availableJobsCount} New Jobs Available`}
                </Text>
                <Text style={styles.notificationMessage}>
                  {availableJobsCount === 1
                    ? "A new shift is waiting for you. Tap to view details."
                    : "New shifts are waiting for you. Tap to view details."}
                </Text>
              </View>

              <TouchableOpacity onPress={closeJobAlert} hitSlop={12}>
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.notificationActions}>
              <TouchableOpacity
                style={styles.btnSecondary}
                onPress={closeJobAlert}
                activeOpacity={0.8}
              >
                <Text style={styles.btnSecondaryText}>Later</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnPrimaryWrap}
                onPress={goToAvailableJobs}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={[COLORS.primary, COLORS.primaryLight]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.btnPrimary}
                >
                  <Text style={styles.btnPrimaryText}>
                    {availableJobsCount === 1 ? "View Job" : "View Jobs"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 25,
  },

  // ─── Header ─────────────────────────────────────────────────────────────
  headerOuter: {
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  avatarBox: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  avatarRing: {
    padding: 2.5,
    borderRadius: 30,
    shadowColor: COLORS.lime,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  initialsAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  initialsText: { color: COLORS.text, fontWeight: "800", fontSize: 10 },
  welcomeContent: { marginLeft: 14, flexShrink: 1 },
  welcomeText: {
    fontSize: 10,
    color: COLORS.lime,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  name: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 14 },
  headerLogo: { width: 120, height: 34 },
  bellButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  bellButtonActive: {
    borderColor: COLORS.limeBorder,
    backgroundColor: COLORS.limeGlow,
  },
  bellIconWrapper: { position: "relative" },
  badge: {
    position: "absolute",
    top: -8,
    right: -9,
    backgroundColor: COLORS.danger,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  badgeText: { color: COLORS.text, fontSize: 10, fontWeight: "800" },

  // ─── Layout ─────────────────────────────────────────────────────────────
  mainScroll: { flex: 1 },
  mainScrollContent: { paddingBottom: 120, alignItems: "center" },
  column: { alignSelf: "center" },
  section: { marginTop: 26 },

  // ─── Hero ───────────────────────────────────────────────────────────────
  heroCard: {
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 6,
  },
  heroCardWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 30,
  },
  heroTextWide: { flex: 1, paddingRight: 24 },
  heroGlowTeal: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: COLORS.primaryGlow,
    top: -110,
    right: -60,
  },
  heroGlowLime: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.limeGlow,
    bottom: -80,
    left: -40,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  heroPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.lime,
  },
  heroPillText: {
    color: COLORS.lime,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.4,
    lineHeight: 30,
  },
  heroTitleWide: { fontSize: 32, lineHeight: 38 },
  heroSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 8,
    lineHeight: 20,
  },
  heroMetrics: { flexDirection: "row", gap: 12 },
  heroMetric: {
    minWidth: 110,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.28)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  heroMetricValue: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.lime,
    letterSpacing: -0.5,
  },
  heroMetricLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 2,
  },

  // ─── Section headers ────────────────────────────────────────────────────
  sectionHeaderWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  sectionHeaderBar: {
    width: 5,
    height: 22,
    borderRadius: 4,
    backgroundColor: COLORS.lime,
  },
  overviewText: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  seeAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    borderRadius: 20,
    paddingLeft: 8,
    paddingRight: 5,
    paddingVertical: 4,
  },
  seeAll: { fontSize: 11, color: COLORS.lime, fontWeight: "800" },

  // ─── Stats ──────────────────────────────────────────────────────────────
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  statCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  statAccentLine: {
    position: "absolute",
    top: 0,
    left: 12,
    right: 12,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    opacity: 0.9,
  },
  statIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
    // marginTop: 4,
    letterSpacing: -0.5,
  },
  statUnit: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    letterSpacing: 0,
  },

  docsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    padding: 14,
    marginTop: 12,
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  docsRowAlert: {
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
  },
  docsIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  docsRowLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
  },
  docsRowText: { fontSize: 11, color: COLORS.textSecondary, marginTop: 3 },
  chevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },

  // ─── Shifts ─────────────────────────────────────────────────────────────
  shiftsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  emptyState: {
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderStyle: "dashed",
    paddingVertical: 36,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: ACCENTS.teal.tint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  noShiftText: {
    color: COLORS.textSecondary,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "600",
  },

  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  loadingText: { marginTop: 15, fontSize: 16, color: COLORS.text },

  // ─── Job alert modal ────────────────────────────────────────────────────
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "flex-start",
    paddingTop: 50,
  },
  notificationCard: {
    marginHorizontal: 15,
    width: "92%",
    maxWidth: 520,
    alignSelf: "center",
    backgroundColor: COLORS.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 10,
  },
  accentBar: { height: 4, backgroundColor: COLORS.lime },
  notificationContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    gap: 14,
  },
  notificationIconBox: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  notificationTitle: { fontSize: 16, fontWeight: "800", color: COLORS.text },
  notificationMessage: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  notificationActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  btnSecondary: {
    flex: 1,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRightWidth: 1,
    borderRightColor: COLORS.cardBorder,
  },
  btnSecondaryText: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 15,
  },
  btnPrimaryWrap: { flex: 1 },
  btnPrimary: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimaryText: { color: COLORS.text, fontWeight: "800", fontSize: 15 },

  // ─── Shift / Site cards ─────────────────────────────────────────────────
  siteCard: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  siteStripe: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  siteCardInner: {
    paddingTop: 8,
    paddingBottom: 10,
    paddingLeft: 20,
    paddingRight: 16,
  },
  siteNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: 7,
  },
  siteName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.text,
    marginRight: 10,
    letterSpacing: -0.2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
    flexShrink: 0,
    maxWidth: "55%",
    alignItems: "center",
    justifyContent: "center",
  },
  statusText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "capitalize",
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 5,
    gap: 7,
  },
  siteAddress: {
    flex: 1,
    fontSize: 10,
    color: COLORS.textSecondary,
    lineHeight: 14,
  },

  /* Date + Time + Hours */
  metaChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  metaChip: {
    // flexGrow: 1,
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  metaChipText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.text,
    marginLeft: 6,
  },

  cardDivider: {
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginLeft: 20,
    marginRight: 16,
  },
  cardBottom: {
    paddingLeft: 20,
    paddingRight: 16,
    paddingVertical: 13,
  },
  guardWrap: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },
  guardAvatar: {
    width: 30,
    height: 30,
    borderRadius: 12,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  guardAvatarText: {
    color: COLORS.lime,
    fontSize: 10,
    fontWeight: "800",
  },
  guardInfo: {
    flex: 1,
    paddingLeft: 2,
  },
  guardLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: "700",
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  guardName: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: "700",
    flexShrink: 1,
  },
});
