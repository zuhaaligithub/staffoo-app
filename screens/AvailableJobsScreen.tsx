import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Modal,
  FlatList,
  RefreshControl,
  StyleSheet,
} from "react-native";
import {
  Calendar,
  Clock,
  MapPin,
  FileText,
  CheckCircle,
  XCircle,
  ChevronDown,
  UserCheck,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Sparkles,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { BASE_URL, getAuthToken } from "../services/authApi";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LinearGradient from "react-native-linear-gradient";
import JobAcceptedCelebration from "./JobAcceptedCelebration";
import {
  StaffAssignSheet,
  assignStyles,
  IconBadge,
  StatusPill,
  GradientButton,
} from "./shifts/StaffShiftsShared";
import { useStaffShiftsController } from "./shifts/useStaffShiftsController";

type Props = { navigation: any; route: any };

// Name of the route that opens the induction list (StaffInduction screen)
const INDUCTION_ROUTE = "Induction";

// ─── Theme Design System (Matching HomeScreen & AcceptedJobsScreen) ───────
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
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
  textOnPrimary: "#050807",
};

export default function AvailableJobsScreen({ navigation, route }: Props) {
  const formatHoursLabel = (
    hours: number | string | null | undefined,
  ): string => {
    const n = typeof hours === "string" ? parseFloat(hours) : Number(hours);
    if (!n || isNaN(n) || n <= 0) return "—";

    const totalMinutes = Math.round(n * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;

    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  };

  const getJobHoursLabel = (job: any): string => {
    if (!job) return "—";

    const apiHours = job?.hours ?? job?.total_hours ?? job?.job_hours;
    if (apiHours != null && apiHours !== "" && !isNaN(Number(apiHours))) {
      return formatHoursLabel(apiHours);
    }

    const startRaw = job?.start || job?.start_time;
    const endRaw = job?.end || job?.end_time;
    if (!startRaw || !endRaw) return "—";

    const start = new Date(startRaw);
    const end = new Date(endRaw);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return "—";

    let diffMs = end.getTime() - start.getTime();
    if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000;

    return formatHoursLabel(diffMs / (1000 * 60 * 60));
  };

  const insets = useSafeAreaInsets();
  const {
    screenMode,
    bottomSheetRef,
    snapPoints,
    loadingAvailable,
    totalJobsCount,
    notificationJob,
    acceptingNotification,
    notifSelectedGuard,
    setNotifSelectedGuard,
    showNotifGuardModal,
    setShowNotifGuardModal,
    handleSheetClose,
    handleAcceptNotification,
    handleDeclineNotification,
    acceptSheetJob,
    acceptSheetVisible,
    acceptSubmitting,
    acceptSheetSelectedGuard,
    setAcceptSheetSelectedGuard,
    handleAcceptSheetSubmit,
    handleAcceptSheetDecline,
    contractorStaffList,
    loadingContractorStaff,
    assignTargetShift,
    showAssignStaffModal,
    setShowAssignStaffModal,
    assigningStaff,
    handleAssignStaffToShift,
    closeAssignStaffModal,
    showCelebration,
    setShowCelebration,
    showAcceptSuccessModal,
    hideAcceptSuccessModal,
    renderNewTab,
    renderAcceptedTab,
    capitalizeWords,
    jobData,
    notifRequiredDocuments,
    acceptDescription,
    acceptRequiredDocuments,
    acceptHideAssignForContractor,
    notifHideAssignForContractor,
    isRefreshing,
    onRefresh,
    userType: controllerUserType,
    userId: controllerUserId,
  } = useStaffShiftsController(navigation, route, "available");

  // This screen is a tab with no route params, so take the user type from the
  // controller (loaded from the profile) and fall back to route params.
  const resolvedUserType = String(
    controllerUserType || route?.params?.userType || "",
  ).toLowerCase();
  const isInductionUser =
    resolvedUserType === "contractor" || resolvedUserType === "staff";
  const [inductionChecked, setInductionChecked] = useState(false);
  const [inductionPending, setInductionPending] = useState(0);

  const checkInductions = useCallback(async () => {
    if (!isInductionUser) return;
    try {
      const token = await getAuthToken();
      if (!token) return;

      const cachedUserId = await AsyncStorage.getItem("@user_id");
      const cachedUser = await AsyncStorage.getItem("user");
      let userId: any = controllerUserId || cachedUserId || null;
      if (!userId && cachedUser) {
        const u = JSON.parse(cachedUser);
        userId =
          u?.id ||
          u?.user?.id ||
          u?.staff?.id ||
          u?.contractor?.id ||
          u?.guard_id ||
          null;
      }
      if (!userId) return;

      const res = await fetch(`${BASE_URL}/get-questionnaire/${userId}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const data = await res.json();

      const list: any[] =
        data?.success && Array.isArray(data.data) ? data.data : [];
      // Anything not completed/passed (pending, failed, ...) blocks cover jobs
      const notPassed = list.filter(
        (i) =>
          !["completed", "passed"].includes(
            String(i?.status || "pending").toLowerCase(),
          ),
      ).length;
      setInductionPending(notPassed);
      setInductionChecked(true);
    } catch (e) {
      setInductionChecked(true);
    }
  }, [isInductionUser, controllerUserId]);

  useFocusEffect(
    useCallback(() => {
      checkInductions();
    }, [checkInductions]),
  );

  const inductionBlocked =
    isInductionUser && inductionChecked && inductionPending > 0;

  return (
    <SafeAreaView style={screenStyles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Prominent Header Banner */}
      <View style={screenStyles.fixedHeader}>
        <View style={screenStyles.heroContainer}>
          <LinearGradient
            colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={screenStyles.glowEffectTeal} />
          <View pointerEvents="none" style={screenStyles.glowEffectLime} />

          <View style={screenStyles.heroHeaderTopRow}>
            <View style={screenStyles.availablePillHeader}>
              <View style={screenStyles.livePulseDot} />
              <Text style={screenStyles.availablePillText}>Available Jobs</Text>
            </View>

            {!inductionBlocked && typeof totalJobsCount === "number" && (
              <View style={screenStyles.openCountBadge}>
                <Sparkles size={12} color={COLORS.lime} />
                <Text style={screenStyles.openCountBadgeText}>
                  {totalJobsCount}{" "}
                  {totalJobsCount === 1 ? "Open Shift" : "Open Shifts"}
                </Text>
              </View>
            )}
          </View>

          <View style={screenStyles.bannerTextSection}>
            <Text style={screenStyles.coverJobsTitle}>
              Find Your Next Shift
            </Text>
            <Text style={screenStyles.coverJobsSubtitle}>
              {loadingAvailable
                ? "Checking network for available shifts…"
                : totalJobsCount === 0
                ? "No shifts currently open for request."
                : `Explore and claim ${totalJobsCount} open shift${
                    totalJobsCount === 1 ? "" : "s"
                  } ready for assignment.`}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={screenStyles.scrollContainer}
        contentContainerStyle={screenStyles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              checkInductions();
              onRefresh();
            }}
            tintColor={COLORS.lime}
            colors={[COLORS.primary]}
            progressBackgroundColor={COLORS.card}
          />
        }
      >
        {inductionBlocked ? (
          <View style={screenStyles.inductionBanner}>
            <AlertTriangle size={44} color="#CC7B2E" />
            <Text style={screenStyles.inductionTitle}>
              Induction not completed
            </Text>
            <Text style={screenStyles.inductionMessage}>
              You need to complete and pass (80/100) your assigned induction
              before cover jobs are shown to you. Head to your profile's
              Induction tab to get started.
            </Text>
            <TouchableOpacity
              style={screenStyles.inductionButton}
              activeOpacity={0.85}
              onPress={() => navigation.navigate(INDUCTION_ROUTE)}
            >
              <Text style={screenStyles.inductionButtonText}>
                Go to Induction
              </Text>
              <ArrowRight size={16} color={COLORS.text} />
            </TouchableOpacity>
          </View>
        ) : screenMode === "accepted" ? (
          renderAcceptedTab()
        ) : (
          renderNewTab()
        )}
        {!notificationJob && <View style={{ height: 40 }} />}
      </ScrollView>

      {/* Staff Assignment Sheet */}
      <StaffAssignSheet
        visible={acceptSheetVisible}
        job={acceptSheetJob}
        staffList={contractorStaffList}
        loadingStaff={loadingContractorStaff}
        selectedStaff={acceptSheetSelectedGuard}
        onSelectStaff={setAcceptSheetSelectedGuard}
        onAccept={handleAcceptSheetSubmit}
        onDecline={handleAcceptSheetDecline}
        submitting={acceptSubmitting}
        showStaffSection={!acceptHideAssignForContractor}
        staffSelectionRequired={false}
        description={acceptDescription}
        requiredDocuments={acceptRequiredDocuments}
      />

      {/* Incoming Request Notification Sheet */}
      <BottomSheet
        ref={bottomSheetRef}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose={!acceptingNotification}
        onClose={handleSheetClose}
        backgroundStyle={screenStyles.sheetCardBackground}
        handleIndicatorStyle={screenStyles.sheetIndicatorBar}
        enableDynamicSizing={false}
        android_keyboardInputMode="adjustResize"
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.75}
            pressBehavior={acceptingNotification ? "none" : "close"}
          />
        )}
      >
        <BottomSheetScrollView
          style={{ flex: 1 }}
          contentContainerStyle={screenStyles.sheetContentArea}
          showsVerticalScrollIndicator={false}
        >
          <View style={screenStyles.sheetHeaderRow}>
            <View style={screenStyles.notificationBadgeBox}>
              <Text style={{ fontSize: 18 }}>🔔</Text>
            </View>
            <View>
              <Text style={screenStyles.sheetEyebrow}>Action Required</Text>
              <Text style={screenStyles.sheetHeadingText}>New Job Request</Text>
            </View>
          </View>

          <View style={screenStyles.detailBlockRow}>
            <IconBadge size={34} tone="primary">
              <Calendar size={15} color={COLORS.primaryLight} />
            </IconBadge>
            <View style={{ flex: 1 }}>
              <Text style={screenStyles.fieldLabelMini}>DATE</Text>
              <Text style={screenStyles.fieldValueText}>
                {jobData?.start || "—"}
              </Text>
            </View>
          </View>

          <View style={screenStyles.detailBlockRow}>
            <IconBadge size={34} tone="info">
              <Clock size={15} color={COLORS.blue} />
            </IconBadge>
            <View style={{ flex: 1 }}>
              <Text style={screenStyles.fieldLabelMini}>TIME & DURATION</Text>
              <Text style={screenStyles.fieldValueText}>
                {jobData?.start} – {jobData?.end} ({getJobHoursLabel(jobData)})
              </Text>
            </View>
          </View>

          <View style={screenStyles.detailBlockRow}>
            <IconBadge size={34} tone="danger">
              <MapPin size={15} color={COLORS.danger} />
            </IconBadge>
            <View style={{ flex: 1 }}>
              <Text style={screenStyles.fieldLabelMini}>LOCATION</Text>
              <Text style={screenStyles.fieldValueText} numberOfLines={4}>
                {jobData?.site?.address ||
                  jobData?.address ||
                  "No address available"}
              </Text>
            </View>
          </View>

          <View style={screenStyles.detailBlockRow}>
            <IconBadge size={34} tone="neutral">
              <FileText size={15} color={COLORS.textSecondary} />
            </IconBadge>
            <View style={{ flex: 1 }}>
              <Text style={screenStyles.fieldLabelMini}>SITE DESCRIPTION</Text>
              <Text style={screenStyles.fieldValueText}>
                {jobData?.description ??
                  jobData?.site?.description ??
                  "No site description"}
              </Text>
            </View>
          </View>

          {notifRequiredDocuments.length > 0 && (
            <View style={screenStyles.docRequirementCard}>
              <Text style={screenStyles.docCardTitle}>Required Documents</Text>
              {notifRequiredDocuments.map((doc, index) => (
                <View
                  key={doc}
                  style={[
                    screenStyles.docSubRow,
                    index === notifRequiredDocuments.length - 1 && {
                      borderBottomWidth: 0,
                    },
                  ]}
                >
                  <Text style={screenStyles.docNameText}>{doc}</Text>
                  <StatusPill label="Mandatory" tone="warning" />
                </View>
              ))}
            </View>
          )}

          <View
            style={[
              screenStyles.actionButtonsRow,
              { paddingBottom: insets.bottom + 10 },
            ]}
          >
            <GradientButton
              variant="success"
              flex={1}
              disabled={acceptingNotification}
              loading={acceptingNotification}
              onPress={handleAcceptNotification}
              label="Accept Job"
              icon={<CheckCircle size={16} color={COLORS.textOnPrimary} />}
            />
            <GradientButton
              variant="danger"
              flex={1}
              disabled={acceptingNotification}
              onPress={handleDeclineNotification}
              label="Decline"
              icon={<XCircle size={16} color="#FFFFFF" />}
            />
          </View>
        </BottomSheetScrollView>
      </BottomSheet>

      <JobAcceptedCelebration
        visible={showCelebration}
        onDone={() => setShowCelebration(false)}
      />

      {/* Confirmation Sent Modal */}
      <Modal visible={showAcceptSuccessModal} transparent animationType="fade">
        <View style={screenStyles.modalLayerBackdrop}>
          <View style={screenStyles.successCardContainer}>
            <LinearGradient
              colors={[COLORS.primary, COLORS.heroBg1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ height: 80, width: "100%" }}
            />
            <View style={{ marginTop: -32, alignItems: "center" }}>
              <View style={screenStyles.successIconRing}>
                <CheckCircle size={32} color={COLORS.lime} />
              </View>
            </View>
            <View style={{ padding: 20, alignItems: "center", width: "100%" }}>
              <Text style={screenStyles.successModalTitle}>Request Sent!</Text>
              <Text style={screenStyles.successModalBody}>
                Please wait for client confirmation. The shift will appear in
                your Accepted tab once verified.
              </Text>
              <GradientButton
                variant="primary"
                onPress={hideAcceptSuccessModal}
                label="Awesome, thanks!"
                icon={<CheckCircle size={16} color={COLORS.textOnPrimary} />}
                style={{ width: "100%" }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const screenStyles = StyleSheet.create({
  inductionBanner: {
    alignItems: "center",
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 22,
    paddingVertical: 32,
    paddingHorizontal: 22,
    marginTop: 8,
  },
  inductionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.warning,
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  inductionMessage: {
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.textSecondary,
    textAlign: "center",
    marginBottom: 22,
  },
  inductionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  inductionButtonText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fixedHeader: {
    backgroundColor: COLORS.background,
  },
  heroContainer: {
    paddingTop: 25,
    paddingBottom: 22,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 6,
  },
  glowEffectTeal: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: COLORS.primaryGlow,
    top: -110,
    right: -60,
  },
  glowEffectLime: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.limeGlow,
    bottom: -80,
    left: -40,
  },
  heroHeaderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  availablePillHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.lime,
  },
  availablePillText: {
    color: COLORS.lime,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  openCountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  openCountBadgeText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
  },
  bannerTextSection: {
    marginTop: 4,
  },
  coverJobsTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  coverJobsSubtitle: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontWeight: "500",
    lineHeight: 18,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 80,
  },
  sheetCardBackground: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  sheetIndicatorBar: {
    backgroundColor: COLORS.cardBorder,
    width: 42,
    height: 4,
    borderRadius: 999,
  },
  sheetContentArea: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 30,
  },
  sheetHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  notificationBadgeBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  sheetEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.lime,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  sheetHeadingText: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
  },
  detailBlockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 8,
  },
  fieldLabelMini: {
    fontSize: 9.5,
    fontWeight: "700",
    color: COLORS.textMuted,
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  fieldValueText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  docRequirementCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 12,
    marginBottom: 10,
  },
  docCardTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 8,
  },
  docSubRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  docNameText: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
  actionButtonsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  modalLayerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.85)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  successCardContainer: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    overflow: "hidden",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  successIconRing: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.cardElevated,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: COLORS.cardElevated,
  },
  successModalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 8,
  },
  successModalBody: {
    textAlign: "center",
    color: COLORS.textSecondary,
    marginBottom: 16,
    fontSize: 13,
    lineHeight: 18,
  },
});
