import React, { useState, useCallback } from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Text,
  Dimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import axios from "axios";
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
import { getUserProfile, BASE_URL } from "../services/authApi";
import useUnreadMessagesCount from "./utils/useUnreadMessagesCount";

type Props = {
  navigation: any;
  activeTab?: string;
};

export default function BottomTab({ navigation, activeTab = "Home" }: Props) {
  const [userType, setUserType] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isStaffooStaff, setIsStaffooStaff] = useState(false);
  const [availableJobsCount, setAvailableJobsCount] = useState(0);
  // unread chat count for the "Support & Chat" tab badge (all roles)
  const unreadMessages = useUnreadMessagesCount(activeTab);

  useFocusEffect(
    useCallback(() => {
      const loadUserData = async () => {
        try {
          setLoading(true);

          const userId = await AsyncStorage.getItem("@user_id");
          const token = await AsyncStorage.getItem("@auth_token");

          if (!userId || !token) {
            await AsyncStorage.multiRemove(["@user_id", "@auth_token", "user"]);
            navigation.reset({
              index: 0,
              routes: [{ name: "Login" }],
            });
            return;
          }

          const response = await getUserProfile(userId);

          if (
            response?.status === 401 ||
            response?.message === "Unauthenticated" ||
            response?.success === false
          ) {
            await AsyncStorage.multiRemove(["@user_id", "@auth_token", "user"]);
            Alert.alert("Session Expired", "Please login again.", [
              {
                text: "OK",
                onPress: () => {
                  navigation.reset({
                    index: 0,
                    routes: [{ name: "Login" }],
                  });
                },
              },
            ]);
            return;
          }

          let userData;

          if (response?.success && response?.data) {
            userData = response.data;
            await AsyncStorage.setItem("user", JSON.stringify(userData));
          } else {
            const cached = await AsyncStorage.getItem("user");
            if (cached) {
              userData = JSON.parse(cached);
            }
          }

          if (userData) {
            setUserType(userData.user_type ?? null);
            setIsActive(userData.is_active === true);
            setIsStaffooStaff(Number(userData.id) === 1);
          }
          const showsAvailableJobsTab =
            userData?.user_type === "contractor" ||
            (userData?.user_type === "staff" && Number(userData?.id) === 1);

          if (showsAvailableJobsTab) {
            try {
              const countRes = await axios.get(
                `${BASE_URL}/jobs/available/${userId}`,
                { headers: { Authorization: `Bearer ${token}` } },
              );
              const total = Number(countRes?.data?.data?.jobs?.total ?? 0);
              setAvailableJobsCount(Number.isFinite(total) ? total : 0);
            } catch (countErr) {
              setAvailableJobsCount(0);
            }
          } else {
            setAvailableJobsCount(0);
          }
        } catch (err) {
          await AsyncStorage.multiRemove(["@user_id", "@auth_token", "user"]);
        } finally {
          setLoading(false);
        }
      };

      loadUserData();
    }, [navigation]),
  );

  const isFullyAccessible = isActive === true;

  const canAccess = (screen: string): boolean => {
    if (screen === "Profile") return true;
    return isFullyAccessible;
  };

  const handlePress = (screen: string) => {
    if (!canAccess(screen)) {
      Alert.alert(
        "Account Not Active",
        "Your account must be active to access this section.",
        [
          {
            text: "Go to Profile",
            onPress: () => navigation.navigate("Profile"),
          },
          {
            text: "OK",
            style: "cancel",
          },
        ],
      );
      return;
    }
    navigation.navigate(screen);
  };

  const getIconColor = (screen: string) => {
    if (!canAccess(screen) && screen !== "Profile") {
      return "#4A5755";
    }
    return activeTab === screen ? "#A6BE4E" : "#8A9A97";
  };

  const getLabelStyle = (screen: string) => {
    return [
      styles.tabLabel,
      activeTab === screen && styles.activeLabel,
      !canAccess(screen) && screen !== "Profile" && styles.disabledLabel,
    ];
  };

  const renderTab = (
    screen: string,
    label: string,
    Icon: any,
    badge?: number,
  ) => (
    <TouchableOpacity
      key={screen}
      style={styles.tabItem}
      onPress={() => handlePress(screen)}
      disabled={!canAccess(screen)}
      activeOpacity={0.8}
    >
      <View
        style={[
          styles.iconWrapper,
          activeTab === screen && styles.activeIconWrapper,
        ]}
      >
        <Icon size={22} color={getIconColor(screen)} />

        {!canAccess(screen) && screen !== "Profile" && (
          <Lock size={11} color="#ef4444" style={styles.lockIcon} />
        )}

        {!!badge && canAccess(screen) && (
          <View style={styles.tabBadge}>
            <Text style={styles.tabBadgeText}>
              {badge > 99 ? "99+" : badge}
            </Text>
          </View>
        )}
      </View>

      <Text style={getLabelStyle(screen)}>{label}</Text>
    </TouchableOpacity>
  );

  // While loading, render a placeholder with the same height/structure
  // so the layout doesn't shift when data arrives
  if (loading) {
    return (
      <View style={styles.wrapper}>
        <View style={styles.bottomTab} />
      </View>
    );
  }

  type TabConfig = {
    name: string;
    label: string;
    Icon: any;
    isAdd?: boolean;
    badge?: number;
  };

  const customerTabs: TabConfig[] = [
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

  const staffooStaffTabs: TabConfig[] = [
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

  const contractorTabs: TabConfig[] = [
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

  const contractorGuardTabs: TabConfig[] = [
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
  const adminTabs: TabConfig[] = [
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

  const tabs =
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

  return (
    <View style={styles.wrapper}>
      <View style={styles.bottomTab}>
        {tabs.map((tab) =>
          tab.isAdd ? (
            <TouchableOpacity
              key={tab.name}
              style={[
                styles.tabAdd,
                !isFullyAccessible && styles.tabAddDisabled,
              ]}
              onPress={() => handlePress(tab.name)}
              disabled={!isFullyAccessible}
              activeOpacity={0.9}
            >
              <Plus size={30} color="#0A0F0E" strokeWidth={2.8} />
            </TouchableOpacity>
          ) : (
            renderTab(tab.name, tab.label, tab.Icon, tab.badge)
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: "transparent",
    paddingBottom: 4,
  },

  bottomTab: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",

    height: 65,

    marginHorizontal: 10,
    borderRadius: 26,

    backgroundColor: "#0F1514",

    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.45,
    shadowRadius: 12,

    elevation: 10,
  },

  tabItem: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 58,
  },

  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,

    justifyContent: "center",
    alignItems: "center",

    position: "relative",
  },

  activeIconWrapper: {
    backgroundColor: "rgba(166,190,78,0.16)",
  },

  tabLabel: {
    marginTop: 0,
    fontSize: 10,
    color: "#8A9A97",
    fontWeight: "500",
  },

  activeLabel: {
    color: "#A6BE4E",
    fontWeight: "700",
  },

  disabledLabel: {
    color: "#4A5755",
  },

  lockIcon: {
    position: "absolute",
    top: 5,
    right: 4,
  },

  tabBadge: {
    position: "absolute",
    top: -2,
    right: -6,
    backgroundColor: "#ef4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: "#0F1514",
  },

  tabBadgeText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "700",
  },

  tabAdd: {
    width: 60,
    height: 60,
    borderRadius: 30,

    backgroundColor: "#A6BE4E",

    justifyContent: "center",
    alignItems: "center",

    shadowColor: "#A6BE4E",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.28,
    shadowRadius: 10,

    elevation: 12,
  },

  tabAddDisabled: {
    backgroundColor: "#2A3836",
    shadowOpacity: 0,
    elevation: 0,
  },
});
