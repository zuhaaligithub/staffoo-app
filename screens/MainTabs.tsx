import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Platform,
  Keyboard,
  Modal,
} from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Home,
  FileText,
  Plus,
  MessageCircle,
  User,
  Calendar,
  CheckCircle,
  Lock,
  LayoutDashboard,
  ListChecks,
  Headphones,
} from "lucide-react-native";
import HomeScreen from "./HomeScreen";
import ApplicationsScreen from "./ApplicationsScreen";
import MessageScreen from "./MessageScreen";
import ProfileScreen from "./ProfileScreen";
import AvailableJobsScreen from "./AvailableJobsScreen";
import AcceptedJobsScreen from "./AcceptedJobsScreen";
import { BASE_URL, getUserProfile } from "../services/authApi";
import {
  useFocusEffect,
  useRoute,
  useNavigation,
} from "@react-navigation/native";
import InstructionsModal from "./InstructionsModal";
import {
  CopilotProvider,
  CopilotStep,
  walkthroughable,
  useCopilot,
} from "react-native-copilot";
import useUnreadMessagesCount from "./utils/useUnreadMessagesCount";
import TourTooltip, { TOUR_CARD_COLOR } from "./TourTooltip";
import { tourStore, useTourPhase, TAB_TOUR_TEXT } from "./tour";

const CopilotTouchable = walkthroughable(TouchableOpacity);
import CreateJobScreen from "./CreateJobScreen";
import ReviewConfirmScreen from "./ReviewConfirmScreen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import axios from "axios";
import BrandLoader from "./BrandLoader";

const Tab = createBottomTabNavigator();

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
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

function CustomTabBar({
  state,
  navigation,
  userData,
  availableJobsCount,
}: any) {
  const insets = useSafeAreaInsets();
  const tourPhase = useTourPhase();
  const { copilotEvents } = useCopilot();
  const translateY = React.useRef(new Animated.Value(0)).current;
  const opacity = React.useRef(new Animated.Value(1)).current;
  const [hidden, setHidden] = useState(false);
  // unread chat count for the "Support & Chat" tab badge (all roles)
  const unreadMessages = useUnreadMessagesCount(state.index);

  // Custom locked modal state
  const [lockedModalVisible, setLockedModalVisible] = useState(false);
  const [lockedModalTitle, setLockedModalTitle] =
    useState("Account Not Active");
  const [lockedModalMessage, setLockedModalMessage] = useState("");

  // Keyboard handling
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () => {
      setHidden(true);
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 120,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true,
        }),
      ]).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => setHidden(false));
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Tour: when the tab-bar phase is finished, move on to the Profile cards
  useEffect(() => {
    const onStop = () => {
      if (tourStore.phase === "main" && tourStore.finished) {
        tourStore.finished = false;
        navigation.navigate("Profile");
        tourStore.requestProfile();
      } else {
        tourStore.reset();
      }
    };
    copilotEvents.on("stop", onStop);
    return () => {
      copilotEvents.off("stop", onStop);
    };
  }, [copilotEvents, navigation]);

  const userType = userData?.user_type ?? null;
  const isStaffooStaff = Number(userData?.user_id) === 1;
  const isActive = userData?.is_active === true;
  const isFullyAccessible = userType === "customer" ? true : isActive;

  const canAccess = (routeName: string) => {
    if (routeName === "Profile") return true;
    return isFullyAccessible;
  };

  const handlePress = (routeName: string, isFocused: boolean) => {
    if (!canAccess(routeName)) {
      setLockedModalTitle("Account Not Active");
      setLockedModalMessage(
        "Your account must be active to access this section. Please complete your profile and required documents first.",
      );
      setLockedModalVisible(true);
      return;
    }
    if (!isFocused) navigation.navigate(routeName);
  };

  const customerTabs = [
    { name: "Home", label: "Home", Icon: Home },
    { name: "Applications", label: "My Jobs", Icon: FileText },
    { name: "CreateJob", label: "", Icon: Plus, isAdd: true },
    {
      name: "Messages",
      label: "Support & Chat",
      badge: unreadMessages,
      Icon: Headphones,
    },
    { name: "Profile", label: "Profile", Icon: User },
  ];

  const staffooStaffTabs = [
    { name: "Home", label: "Home", Icon: Home },
    { name: "AcceptedJobs", label: "Accepted Job", Icon: CheckCircle },
    {
      name: "StaffShifts",
      label: "Available Jobs",
      badge: availableJobsCount,
      Icon: Calendar,
    },
    {
      name: "Messages",
      label: "Support & Chat",
      badge: unreadMessages,
      Icon: Headphones,
    },
    { name: "Profile", label: "Profile", Icon: User },
  ];

  const contractorTabs = [
    { name: "Home", label: "Home", Icon: Home },
    { name: "AcceptedJobs", label: "Accepted Jobs", Icon: CheckCircle },
    {
      name: "StaffShifts",
      label: "Available Jobs",
      badge: availableJobsCount,
      Icon: Calendar,
    },
    {
      name: "Messages",
      label: "Support & Chat",
      badge: unreadMessages,
      Icon: Headphones,
    },
    { name: "Profile", label: "Profile", Icon: User },
  ];

  const contractorGuardTabs = [
    { name: "Home", label: "Home", Icon: Home },
    { name: "AcceptedJobs", label: "Assigned Job", Icon: CheckCircle },
    {
      name: "Messages",
      label: "Support & Chat",
      badge: unreadMessages,
      Icon: Headphones,
    },
    { name: "Profile", label: "Profile", Icon: User },
  ];

  // Admin: same routes as the customer bar, admin wording
  const adminTabs = [
    { name: "Home", label: "Dashboard", Icon: LayoutDashboard },
    { name: "Applications", label: "All Jobs", Icon: ListChecks },
    { name: "CreateJob", label: "", Icon: Plus, isAdd: true },
    {
      name: "Messages",
      label: "Support & Chat",
      badge: unreadMessages,
      Icon: Headphones,
    },
    { name: "Profile", label: "Profile", Icon: User },
  ];

  const visibleTabs =
    userType === "admin"
      ? adminTabs
      : userType === "customer"
      ? customerTabs
      : userType === "contractor"
      ? contractorTabs
      : userType === "staff" && isStaffooStaff
      ? staffooStaffTabs
      : userType === "staff"
      ? contractorGuardTabs
      : customerTabs;

  const currentRouteName = state.routes[state.index]?.name;
  // let the tour know which tab the user is on (so it can guide the right one)
  tourStore.currentTab = currentRouteName;

  return (
    <>
      <Animated.View
        pointerEvents={hidden ? "none" : "auto"}
        style={[
          styles.wrapper,
          {
            paddingBottom: insets.bottom,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.bottomTab}>
          {visibleTabs.map((tab: any, tabIndex: number) => {
            const isFocused = currentRouteName === tab.name;
            const accessible = canAccess(tab.name);
            // Bottom tab icons
            const iconColor =
              !accessible && tab.name !== "Profile"
                ? "#A0AAA6"
                : isFocused
                ? "#087F72" // Active icon: teal
                : "#52615D"; // Inactive icon: dark gray

            if (tab.isAdd) {
              return (
                <View key={tab.name} style={styles.addButtonContainer}>
                  <CopilotStep
                    name={`tab-${tab.name}`}
                    order={10 + tabIndex}
                    text={TAB_TOUR_TEXT[tab.name] || tab.label}
                    active={tourPhase === "main"}
                  >
                    <CopilotTouchable
                      style={styles.floatingAddButton}
                      onPress={() => handlePress(tab.name, isFocused)}
                      activeOpacity={0.9}
                    >
                      <View style={styles.floatingInner}>
                        <Plus size={32} color="#0A0F0E" strokeWidth={2.8} />
                      </View>
                    </CopilotTouchable>
                  </CopilotStep>
                </View>
              );
            }

            const tabItem = (
              <CopilotTouchable
                style={styles.tabItem}
                onPress={() => handlePress(tab.name, isFocused)}
              >
                <View
                  style={[
                    styles.iconWrapper,
                    isFocused && styles.activeIconWrapper,
                  ]}
                >
                  <tab.Icon size={20} color={iconColor} />

                  {tab.badge > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {tab.badge > 99 ? "99+" : tab.badge}
                      </Text>
                    </View>
                  )}

                  {!accessible && tab.name !== "Profile" && (
                    <Lock size={11} color="#ef4444" style={styles.lockIcon} />
                  )}
                </View>
                <Text
                  style={[styles.tabLabel, isFocused && styles.activeLabel]}
                >
                  {tab.label}
                </Text>
              </CopilotTouchable>
            );

            return (
              <CopilotStep
                key={tab.name}
                name={`tab-${tab.name}`}
                order={10 + tabIndex}
                text={TAB_TOUR_TEXT[tab.name] || tab.label}
                active={tourPhase === "main"}
              >
                {tabItem}
              </CopilotStep>
            );
          })}
        </View>
      </Animated.View>

      {/* Custom Account Not Active Modal */}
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
                  { backgroundColor: "rgba(18,144,130,0.12)" },
                ]}
              >
                <Lock size={28} color={COLORS.primary} />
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
    </>
  );
}

/** Tooltip wrapper: transparent, full width with side gutters */
const tourTooltipStyle = {
  backgroundColor: "transparent",
  paddingTop: 0,
  paddingHorizontal: 0,
  borderRadius: 18,
  overflow: "visible" as const,
  left: 16,
  right: 16,
  maxWidth: undefined,
};

/** Rounded spotlight cut-out with a little breathing room (svg overlay) */
const roundedSpotlightPath = ({ size, position, canvasSize }: any) => {
  const PAD = 6;
  const R = 18;
  const x = position.x._value - PAD;
  const y = position.y._value - PAD;
  const w = size.x._value + PAD * 2;
  const h = size.y._value + PAD * 2;
  return (
    `M0,0H${canvasSize.x}V${canvasSize.y}H0V0Z` +
    `M${x + R},${y}H${x + w - R}Q${x + w},${y} ${x + w},${y + R}` +
    `V${y + h - R}Q${x + w},${y + h} ${x + w - R},${y + h}` +
    `H${x + R}Q${x},${y + h} ${x},${y + h - R}` +
    `V${y + R}Q${x},${y} ${x + R},${y}Z`
  );
};

export default function MainTabs() {
  const insets = useSafeAreaInsets();

  // react-native-copilot always subtracts the status-bar height from the
  // highlighted element on Android. That is only correct when the app window
  // is translucent but the tour overlay is not (older Android). On phones where
  // the app is edge-to-edge (Android 15+) or sits below the status bar
  // (insets.top === 0) the subtraction pushes the spotlight + tooltip UP, so
  // the tooltip covers half of the card. Telling copilot the status bar is
  // already counted fixes the position on those phones and keeps older ones as is.
  const statusBarAlreadyCounted =
    Platform.OS === "android" &&
    (insets.top === 0 || Number(Platform.Version) >= 35);

  return (
    <CopilotProvider
      androidStatusBarVisible={statusBarAlreadyCounted}
      tooltipComponent={TourTooltip}
      stepNumberComponent={() => null}
      backdropColor="rgba(2,8,16,0.82)"
      arrowColor={TOUR_CARD_COLOR}
      arrowSize={9}
      margin={12}
      // The tooltip card draws its own background, so the library's default
      // white box / padding is removed (this was the "half outside" look).
      tooltipStyle={tourTooltipStyle}
      svgMaskPath={roundedSpotlightPath}
      // NOTE: no verticalOffset – it shifted the highlight ~24px down on
      // Android, so the spotlight only covered half of the card.
      stopOnOutsideClick={false}
      animated
    >
      <MainTabsContent />
    </CopilotProvider>
  );
}

function MainTabsContent() {
  const route = useRoute<any>();
  const { start, stop } = useCopilot();
  const startTourRef = React.useRef(start);
  startTourRef.current = start; // always the latest copy (fresh steps)
  const stopTourRef = React.useRef(stop);
  stopTourRef.current = stop;
  const tourPhase = useTourPhase();
  const rootNavigation = useNavigation<any>();
  const [availableJobsCount, setAvailableJobsCount] = useState(0);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchAvailableJobsCount = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      const userId = await AsyncStorage.getItem("@user_id");
      if (!token || !userId) return;

      const response = await axios.get(`${BASE_URL}/jobs/available/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const jobsPaginator = response.data?.data?.jobs;
      if (jobsPaginator) {
        setAvailableJobsCount(Number(jobsPaginator.total) || 0);
      }
    } catch (error) {
      console.log("Available Jobs Count Error:", error);
    }
  }, []);

  const fetchUserData = useCallback(async (showLoader: boolean) => {
    if (showLoader) setLoading(true);

    try {
      const userId = await AsyncStorage.getItem("@user_id");

      if (!userId) {
        setLoading(false);
        return;
      }

      const response = await getUserProfile(userId);

      if (response?.success && response?.data) {
        await AsyncStorage.setItem("user", JSON.stringify(response.data));
        setUserData(response.data);
      } else if (showLoader) {
        const cached = await AsyncStorage.getItem("user");
        if (cached) setUserData(JSON.parse(cached));
      }
    } catch (error) {
      console.log("Profile Error:", error);
      if (showLoader) {
        const cached = await AsyncStorage.getItem("user");
        if (cached) setUserData(JSON.parse(cached));
      }
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUserData(true);
    fetchAvailableJobsCount();

    const interval = setInterval(() => {
      fetchAvailableJobsCount();
    }, 20 * 1000);

    return () => clearInterval(interval);
  }, [fetchUserData, fetchAvailableJobsCount]);

  useFocusEffect(
    useCallback(() => {
      fetchUserData(false);
      fetchAvailableJobsCount();
    }, [fetchUserData, fetchAvailableJobsCount]),
  );

  // ───────── Tour guide: stays on until the profile is active ─────────
  // Customers have no activation step, so they only get the first-time tour.
  const needsGuide =
    !loading && !!userData && userData.user_type !== "customer"
      ? userData.is_active !== true
      : false;

  /** Starts the guide on whichever tab the user is currently on */
  const launchTour = useCallback(() => {
    if (tourStore.currentTab === "Profile") {
      // already on Profile → guide the profile cards directly
      tourStore.finished = false;
      tourStore.requestProfile();
    } else {
      tourStore.begin();
      setTimeout(() => startTourRef.current(), 700);
    }
  }, []);

  // The user became active → the guide is no longer needed, stop it for good.
  const wasNeedingGuide = React.useRef(false);
  useEffect(() => {
    if (wasNeedingGuide.current && !needsGuide && !loading) {
      if (tourStore.phase !== "idle") {
        try {
          stopTourRef.current();
        } catch {}
        tourStore.reset();
      }
    }
    if (needsGuide) wasNeedingGuide.current = true;
    else if (!loading) wasNeedingGuide.current = false;
  }, [needsGuide, loading]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <BrandLoader size={60} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  const userType = userData?.user_type ?? null;
  const isActive = userData?.is_active === true;
  const isFullyAccessible = userType === "customer" ? true : isActive;

  const initialTab =
    route.params?.screen || (isFullyAccessible ? "Home" : "Profile");

  return (
    <View style={{ flex: 1 }}>
      <Tab.Navigator
        initialRouteName={initialTab}
        tabBar={(props) => (
          <CustomTabBar
            {...props}
            userData={userData}
            availableJobsCount={availableJobsCount}
          />
        )}
        screenOptions={{
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Applications" component={ApplicationsScreen} />
        <Tab.Screen name="StaffShifts" component={AvailableJobsScreen} />
        <Tab.Screen
          name="AcceptedJobs"
          component={AcceptedJobsScreen}
          options={{ tabBarButton: () => null }}
        />
        <Tab.Screen name="Messages" component={MessageScreen} />
        <Tab.Screen name="Profile" component={ProfileScreen} />
        <Tab.Screen
          name="ReviewConfirm"
          component={ReviewConfirmScreen}
          options={{ tabBarButton: () => null }}
        />
        <Tab.Screen
          name="CreateJob"
          component={CreateJobScreen}
          options={{ tabBarButton: () => null }}
        />
      </Tab.Navigator>
      <InstructionsModal
        userType={userData?.user_type}
        userId={userData?.user_id}
        onOpenGuide={() =>
          rootNavigation.navigate("HowToUse", { userType: userData?.user_type })
        }
        isActive={
          userData?.user_type === "customer"
            ? true
            : userData?.is_active === true
        }
        onGotIt={(isFirstTime) => {
          // Inactive users get the tour every time (refresh / re-login) until
          // their profile is active. Others only get it the first time.
          if (!isFirstTime && !needsGuide) return;
          launchTour();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  activeIconWrapper: {
    backgroundColor: "rgba(166,190,78,0.16)",
    borderRadius: 25,
  },
  tabLabel: {
    marginTop: 0,
    fontSize: 10,
    color: "#52615D", // Visible on white
    fontWeight: "500",
  },

  activeLabel: {
    color: "#087F72", // Active text: teal
    fontWeight: "700",
  },
  disabledLabel: {
    color: "#C4D0CE",
  },
  lockIcon: {
    position: "absolute",
    top: 5,
    right: 4,
  },
  tabAdd: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#A6BE4E",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#A6BE4E",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 12,
  },
  tabAddDisabled: {
    backgroundColor: "#9AA9A6",
    shadowOpacity: 0,
    elevation: 0,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  wrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  bottomTab: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#fff",
    borderTopLeftRadius: 30,
    borderTopWidth: 1,
    borderTopColor: "#ccc",
    borderTopRightRadius: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 12,
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: "#0F1514",
  },
  badgeText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "700",
  },
  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  addButtonContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    zIndex: 10,
  },
  floatingAddButton: {
    position: "absolute",
    bottom: -14,
    alignSelf: "center",
  },
  floatingInner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#A6BE4E",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#A6BE4E",
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    borderWidth: 4,
    borderColor: "#050807",
  },

  // Custom Account Not Active Modal
  lockedModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  lockedModalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: "#fff",
    borderRadius: 20,
    overflow: "hidden",
    paddingBottom: 24,
    elevation: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  lockedModalAccent: {
    height: 5,
  },
  lockedModalIconWrap: {
    alignItems: "center",
    marginTop: 28,
    // marginBottom: 12,
  },
  lockedModalIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  lockedModalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F1514",
    textAlign: "center",
    marginBottom: 7,
    paddingHorizontal: 24,
  },
  lockedModalMessage: {
    fontSize: 12,
    lineHeight: 17,
    color: "#7B8B88",
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  lockedModalBtn: {
    marginHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  lockedModalBtnText: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
});
