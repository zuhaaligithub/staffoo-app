// import React from "react";
// import {
//   View,
//   Text,
//   TouchableOpacity,
//   SafeAreaView,
//   StatusBar,
//   Image,
//   ScrollView,
//   ActivityIndicator,
//   Modal,
//   FlatList,
//   RefreshControl,
// } from "react-native";
// import {
//   Calendar,
//   Clock,
//   MapPin,
//   FileText,
//   CheckCircle,
//   XCircle,
//   ChevronDown,
//   UserCheck,
//   ChevronLeft,
//   Layers,
//   CalendarDays,
// } from "lucide-react-native";
// import BottomSheet, {
//   BottomSheetBackdrop,
//   BottomSheetScrollView,
// } from "@gorhom/bottom-sheet";
// import { useSafeAreaInsets } from "react-native-safe-area-context";
// import LinearGradient from "react-native-linear-gradient";
// import JobAcceptedCelebration from "./JobAcceptedCelebration";
// import {
//   COLORS,
//   capitalizeName,
//   formatDate,
//   formatTime,
//   StaffAssignSheet,
//   styles,
//   assignStyles,
//   IconBadge,
//   StatusPill,
//   GradientButton,
// } from "./shifts/StaffShiftsShared";
// import { useStaffShiftsController } from "./shifts/useStaffShiftsController";

// type Props = { navigation: any; route: any };

// export default function AcceptedJobsScreen({ navigation, route }: Props) {
//   const formatHoursLabel = (
//     hours: number | string | null | undefined,
//   ): string => {
//     const n = typeof hours === "string" ? parseFloat(hours) : Number(hours);
//     if (!n || isNaN(n) || n <= 0) return "—";

//     const totalMinutes = Math.round(n * 60);
//     const h = Math.floor(totalMinutes / 60);
//     const m = totalMinutes % 60;

//     if (h === 0) return `${m} minute${m === 1 ? "" : "s"}`;
//     if (m === 0) return `${h}h`;
//     return `${h}h ${m} minute${m === 1 ? "" : "s"}`;
//   };

//   /** Prefer API hours; otherwise derive from start/end (handles overnight). */
//   const getJobHoursLabel = (job: any): string => {
//     if (!job) return "—";

//     const apiHours = job?.hours ?? job?.total_hours ?? job?.job_hours;
//     if (apiHours != null && apiHours !== "" && !isNaN(Number(apiHours))) {
//       return formatHoursLabel(apiHours);
//     }

//     const startRaw = job?.start || job?.start_time;
//     const endRaw = job?.end || job?.end_time;
//     if (!startRaw || !endRaw) return "—";

//     const start = new Date(startRaw);
//     const end = new Date(endRaw);
//     if (isNaN(start.getTime()) || isNaN(end.getTime())) return "—";

//     let diffMs = end.getTime() - start.getTime();
//     if (diffMs < 0) diffMs += 24 * 60 * 60 * 1000; // overnight

//     return formatHoursLabel(diffMs / (1000 * 60 * 60));
//   };
//   const insets = useSafeAreaInsets();
//   const {
//     screenMode,
//     bottomSheetRef,
//     snapPoints,
//     totalJobsCount,
//     weekShifts,
//     userType,
//     userId,
//     user,
//     notificationJob,
//     acceptingNotification,
//     notifSelectedGuard,
//     setNotifSelectedGuard,
//     showNotifGuardModal,
//     setShowNotifGuardModal,
//     handleSheetClose,
//     handleAcceptNotification,
//     handleDeclineNotification,
//     acceptSheetJob,
//     acceptSheetVisible,
//     acceptSubmitting,
//     acceptSheetSelectedGuard,
//     setAcceptSheetSelectedGuard,
//     handleAcceptSheetSubmit,
//     handleAcceptSheetDecline,
//     contractorStaffList,
//     loadingContractorStaff,
//     assignTargetShift,
//     showAssignStaffModal,
//     assigningStaff,
//     handleAssignStaffToShift,
//     closeAssignStaffModal,
//     showCelebration,
//     setShowCelebration,
//     renderNewTab,
//     renderAcceptedTab,
//     capitalizeWords,
//     jobData,
//     notifHasWorkingWithChildren,
//     notifHasWhiteCard,
//     notifHideAssignForContractor,
//     acceptDescription,
//     acceptRequiredDocuments,
//     acceptHideAssignForContractor,
//     isRefreshing,
//     onRefresh,
//   } = useStaffShiftsController(navigation, route, "accepted");
//   const isStaffooStaffMember = userId === 1 || user?.user_id === 1;
//   return (
//     <SafeAreaView style={styles.container}>
//       <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

//       <View style={styles.fixedHeader}>
//         <LinearGradient
//           colors={[COLORS.heroBg1, COLORS.heroBg2]}
//           start={{ x: 0, y: 0 }}
//           end={{ x: 1, y: 1 }}
//           style={styles.hero}
//         >
//           {/* Soft radial accent glow — a single deliberate highlight rather
//               than a flat gradient wash across the whole hero. */}
//           <View
//             pointerEvents="none"
//             style={{
//               position: "absolute",
//               top: -60,
//               right: -40,
//               width: 180,
//               height: 180,
//               borderRadius: 90,
//               backgroundColor: COLORS.primaryGlow,
//               opacity: 0.35,
//             }}
//           />

//           <View style={styles.heroInner}>
//             {/* Back + User Info in One Row */}
//             <View style={styles.userHeaderRow}>
//               <TouchableOpacity
//                 style={styles.heroBackBtn}
//                 onPress={() => navigation.navigate("Profile")}
//                 hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
//                 activeOpacity={0.8}
//               >
//                 <ChevronLeft size={20} color="#fff" />
//               </TouchableOpacity>

//               <View style={styles.userInfo}>
//                 <Text style={styles.heroTitle}>
//                   {capitalizeName(user?.name || "User Name")}
//                 </Text>

//                 <Text style={styles.heroSubtitle}>Welcome to Staffoo</Text>
//               </View>

//               {/* <StatusPill label="Accepted" tone="success" /> */}
//             </View>

//             {isStaffooStaffMember && (
//               <View style={styles.statsRow}>
//                 <View style={styles.statBox}>
//                   <View style={styles.statLabelRow}>
//                     <CalendarDays size={12} color="rgba(255,255,255,0.55)" />
//                     <Text style={styles.statLabel}>AVAILABLE JOBS</Text>
//                   </View>

//                   <Text style={styles.statValue}>{totalJobsCount}</Text>
//                 </View>

//                 <View style={styles.statDivider} />

//                 <View style={styles.statBox}>
//                   <View style={styles.statLabelRow}>
//                     <Layers size={12} color="rgba(255,255,255,0.55)" />
//                     <Text style={styles.statLabel}>ACCEPTED SHIFTS</Text>
//                   </View>

//                   <Text style={styles.statValue}>
//                     {weekShifts?.length ?? 0}
//                   </Text>
//                 </View>
//               </View>
//             )}
//           </View>
//         </LinearGradient>
//       </View>
//       <ScrollView
//         style={styles.scrollContainer}
//         contentContainerStyle={styles.scrollContent}
//         showsVerticalScrollIndicator={false}
//         refreshControl={
//           <RefreshControl
//             refreshing={isRefreshing}
//             onRefresh={onRefresh}
//             tintColor={COLORS.primary}
//             colors={[COLORS.primary]}
//           />
//         }
//       >
//         {screenMode === "accepted" ? renderAcceptedTab() : renderNewTab()}
//         {!notificationJob && <View style={styles.placeholder} />}
//       </ScrollView>

//       <StaffAssignSheet
//         visible={acceptSheetVisible}
//         job={acceptSheetJob}
//         staffList={contractorStaffList}
//         loadingStaff={loadingContractorStaff}
//         selectedStaff={acceptSheetSelectedGuard}
//         onSelectStaff={setAcceptSheetSelectedGuard}
//         onAccept={handleAcceptSheetSubmit}
//         onDecline={handleAcceptSheetDecline}
//         submitting={acceptSubmitting}
//         showStaffSection={
//           userType === "contractor" && !acceptHideAssignForContractor
//         }
//         staffSelectionRequired={false}
//         description={acceptDescription}
//         requiredDocuments={acceptRequiredDocuments}
//       />

//       <BottomSheet
//         ref={bottomSheetRef}
//         index={-1}
//         snapPoints={snapPoints}
//         enablePanDownToClose={!acceptingNotification}
//         onClose={handleSheetClose}
//         backgroundStyle={styles.sheetBackground}
//         handleIndicatorStyle={styles.sheetHandle}
//         enableDynamicSizing={false}
//         android_keyboardInputMode="adjustResize"
//         onChange={(index) => {
//           if (index === -1) {
//             handleSheetClose();
//           }
//         }}
//         backdropComponent={(props) => (
//           <BottomSheetBackdrop
//             {...props}
//             disappearsOnIndex={-1}
//             appearsOnIndex={0}
//             opacity={0.7}
//             pressBehavior={acceptingNotification ? "none" : "close"}
//           />
//         )}
//       >
//         <BottomSheetScrollView
//           style={{ flex: 1 }}
//           contentContainerStyle={styles.sheetContent}
//           showsVerticalScrollIndicator={false}
//         >
//           <View
//             style={{
//               flexDirection: "row",
//               alignItems: "center",
//               gap: 12,
//               marginBottom: 16,
//             }}
//           >
//             <IconBadge size={40} tone="primary">
//               <Text style={{ fontSize: 16 }}>🔔</Text>
//             </IconBadge>
//             <View>
//               <Text
//                 style={{
//                   fontSize: 10.5,
//                   fontWeight: "700",
//                   color: COLORS.primary,
//                   letterSpacing: 0.6,
//                   textTransform: "uppercase",
//                   marginBottom: 2,
//                 }}
//               >
//                 Incoming
//               </Text>
//               <Text style={styles.newRequest}>New job request</Text>
//             </View>
//           </View>

//           <View style={styles.infoRow}>
//             <IconBadge size={32} tone="primary">
//               <Calendar size={15} color={COLORS.primary} />
//             </IconBadge>

//             <View style={{ flex: 1 }}>
//               <Text style={assignStyles.infoLabel}>Date</Text>
//               <Text style={styles.infoText}>{formatDate(jobData.start)}</Text>
//             </View>
//           </View>
//           <View style={styles.infoRow}>
//             <IconBadge size={32} tone="info">
//               <Clock size={14} color={COLORS.info} />
//             </IconBadge>

//             <View style={{ flex: 1 }}>
//               <Text style={assignStyles.infoLabel}>Time</Text>
//               <Text style={styles.infoText}>
//                 {formatTime(jobData.start)} – {formatTime(jobData.end)}
//               </Text>
//             </View>
//           </View>
//           <View style={styles.infoRow}>
//             <IconBadge size={32} tone="danger">
//               <MapPin size={14} color={COLORS.danger} />
//             </IconBadge>

//             <View style={{ flex: 1 }}>
//               <Text style={assignStyles.infoLabel}>Location</Text>
//               <Text style={styles.addressInSheet} numberOfLines={4}>
//                 {jobData?.site?.address ||
//                   jobData?.address ||
//                   "No address available"}
//               </Text>
//             </View>
//           </View>
//           <View style={styles.infoRow}>
//             <IconBadge size={32} tone="neutral">
//               <FileText size={14} color={COLORS.textSecondary} />
//             </IconBadge>

//             <View style={{ flex: 1 }}>
//               <Text style={assignStyles.infoLabel}>Site Description</Text>
//               <Text style={styles.infoText}>
//                 {jobData?.description ??
//                   jobData?.site?.description ??
//                   "No site description"}
//               </Text>
//             </View>
//           </View>
//           <View style={styles.infoRow}>
//             <IconBadge size={32} tone="primary">
//               <Clock size={14} color={COLORS.primary} />
//             </IconBadge>
//             <View style={{ flex: 1 }}>
//               <Text style={assignStyles.infoLabel}>Total Hours</Text>
//               <Text style={styles.infoText}>{getJobHoursLabel(jobData)}</Text>
//             </View>
//           </View>

//           {/* ── Required Documents ── */}
//           {(notifHasWorkingWithChildren || notifHasWhiteCard) && (
//             <View style={styles.documentsSection}>
//               <Text style={styles.documentsSectionTitle}>
//                 Required documents
//               </Text>

//               {notifHasWorkingWithChildren && (
//                 <View style={styles.documentRow}>
//                   <Text style={styles.documentLabel}>
//                     Working with Children Check Required
//                   </Text>
//                   <StatusPill label="Required" tone="warning" />
//                 </View>
//               )}

//               {notifHasWhiteCard && (
//                 <View style={[styles.documentRow, { borderBottomWidth: 0 }]}>
//                   <Text style={styles.documentLabel}>White Card Required</Text>
//                   <StatusPill label="Required" tone="warning" />
//                 </View>
//               )}
//             </View>
//           )}

//           {userType === "contractor" && !notifHideAssignForContractor && (
//             <View style={{ marginVertical: 4 }}>
//               <Text style={styles.assignLabel}>
//                 Assign to staff member (optional)
//               </Text>
//               {loadingContractorStaff ? (
//                 <ActivityIndicator size="small" color={COLORS.primary} />
//               ) : contractorStaffList.length === 0 ? (
//                 <Text style={{ color: COLORS.danger, padding: 10 }}>
//                   No staff available
//                 </Text>
//               ) : (
//                 <>
//                   <TouchableOpacity
//                     style={styles.customDropdown}
//                     onPress={() => setShowNotifGuardModal(true)}
//                     activeOpacity={0.8}
//                     disabled={acceptingNotification}
//                   >
//                     <View style={styles.dropdownContent}>
//                       <UserCheck size={18} color={COLORS.primary} />
//                       <Text style={styles.dropdownText} numberOfLines={1}>
//                         {notifSelectedGuard
//                           ? capitalizeWords(
//                               contractorStaffList.find(
//                                 (s) => s.id === notifSelectedGuard,
//                               )?.name,
//                             ) || `Staff #${notifSelectedGuard}`
//                           : "Select staff member"}
//                       </Text>
//                     </View>
//                     <View style={styles.iconRight}>
//                       <ChevronDown size={18} color={COLORS.textMuted} />
//                     </View>
//                   </TouchableOpacity>

//                   <Modal
//                     visible={showNotifGuardModal}
//                     transparent
//                     animationType="fade"
//                     onRequestClose={() => setShowNotifGuardModal(false)}
//                   >
//                     <View style={styles.modalOverlay}>
//                       <View style={styles.dropdownModal}>
//                         <Text style={styles.modalTitle}>Select Staff</Text>
//                         <FlatList
//                           data={contractorStaffList}
//                           keyExtractor={(item) => item.id.toString()}
//                           renderItem={({ item }) => (
//                             <TouchableOpacity
//                               style={styles.staffItem}
//                               onPress={() => {
//                                 setNotifSelectedGuard(item.id);
//                                 setShowNotifGuardModal(false);
//                               }}
//                             >
//                               <Text style={styles.staffNameText}>
//                                 {capitalizeWords(item.name) ||
//                                   item.email ||
//                                   `Staff #${item.id}`}
//                               </Text>
//                             </TouchableOpacity>
//                           )}
//                         />
//                         <TouchableOpacity
//                           style={styles.cancelButtonModal}
//                           onPress={() => setShowNotifGuardModal(false)}
//                         >
//                           <Text style={styles.cancelText}>Cancel</Text>
//                         </TouchableOpacity>
//                       </View>
//                     </View>
//                   </Modal>
//                 </>
//               )}
//             </View>
//           )}

//           <View
//             style={[styles.buttonContainer, { paddingBottom: insets.bottom }]}
//           >
//             <GradientButton
//               variant="success"
//               flex={1}
//               disabled={acceptingNotification}
//               loading={acceptingNotification}
//               onPress={handleAcceptNotification}
//               label="Accept"
//               icon={<CheckCircle size={16} color="#fff" />}
//             />
//             <GradientButton
//               variant="danger"
//               flex={1}
//               disabled={acceptingNotification}
//               onPress={handleDeclineNotification}
//               label="Decline"
//               icon={<XCircle size={16} color="#fff" />}
//             />
//           </View>
//         </BottomSheetScrollView>
//       </BottomSheet>

//       <Modal
//         visible={showAssignStaffModal}
//         transparent
//         animationType="fade"
//         onRequestClose={closeAssignStaffModal}
//       >
//         <View style={styles.modalOverlay}>
//           <View style={styles.dropdownModal}>
//             <Text style={styles.modalTitle}>Assign to Staff</Text>

//             {loadingContractorStaff ? (
//               <ActivityIndicator size="small" color={COLORS.primary} />
//             ) : contractorStaffList.length === 0 ? (
//               <Text
//                 style={{
//                   color: COLORS.danger,
//                   padding: 10,
//                   textAlign: "center",
//                 }}
//               >
//                 No staff available
//               </Text>
//             ) : (
//               <FlatList
//                 data={contractorStaffList}
//                 keyExtractor={(item) => item.id.toString()}
//                 renderItem={({ item }) => (
//                   <TouchableOpacity
//                     style={styles.staffItem}
//                     disabled={assigningStaff}
//                     onPress={() =>
//                       handleAssignStaffToShift(
//                         assignTargetShift,
//                         item.id,
//                         item.name || item.email || `Staff #${item.id}`,
//                       )
//                     }
//                   >
//                     <Text style={styles.staffNameText}>
//                       {capitalizeWords(item.name) ||
//                         capitalizeWords(item.email) ||
//                         `Staff #${item.id}`}
//                     </Text>
//                   </TouchableOpacity>
//                 )}
//               />
//             )}

//             <TouchableOpacity
//               style={styles.cancelButtonModal}
//               onPress={closeAssignStaffModal}
//               disabled={assigningStaff}
//             >
//               {assigningStaff ? (
//                 <ActivityIndicator size="small" color={COLORS.primary} />
//               ) : (
//                 <Text style={styles.cancelText}>Cancel</Text>
//               )}
//             </TouchableOpacity>
//           </View>
//         </View>
//       </Modal>

//       <JobAcceptedCelebration
//         visible={showCelebration}
//         onDone={() => setShowCelebration(false)}
//       />
//     </SafeAreaView>
//   );
// }

import React from "react";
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
  ChevronLeft,
  Layers,
  CalendarDays,
  ShieldCheck,
  User,
} from "lucide-react-native";
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LinearGradient from "react-native-linear-gradient";
import JobAcceptedCelebration from "./JobAcceptedCelebration";
import {
  capitalizeName,
  formatDate,
  formatTime,
  StaffAssignSheet,
  IconBadge,
  StatusPill,
  GradientButton,
} from "./shifts/StaffShiftsShared";
import { useStaffShiftsController } from "./shifts/useStaffShiftsController";

type Props = { navigation: any; route: any };

// ─── Theme (Matching HomeScreen design system) ──────────────────────────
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
  textOnPrimary: "#050807",
};

export default function AcceptedJobsScreen({ navigation, route }: Props) {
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
    totalJobsCount,
    weekShifts,
    userType,
    userId,
    user,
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
    assigningStaff,
    handleAssignStaffToShift,
    closeAssignStaffModal,
    showCelebration,
    setShowCelebration,
    renderNewTab,
    renderAcceptedTab,
    capitalizeWords,
    jobData,
    notifHasWorkingWithChildren,
    notifHasWhiteCard,
    notifHideAssignForContractor,
    acceptDescription,
    acceptRequiredDocuments,
    acceptHideAssignForContractor,
    isRefreshing,
    onRefresh,
  } = useStaffShiftsController(navigation, route, "accepted");

  const isStaffooStaffMember = userId === 1 || user?.user_id === 1;
  const isContractor = userType === "contractor";

  return (
    <SafeAreaView style={screenStyles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Prominent Header Banner matching HomeScreen */}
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

          <View style={screenStyles.heroTopBar}>
            <TouchableOpacity
              style={screenStyles.backButtonCircle}
              onPress={() => navigation.navigate("Profile")}
              activeOpacity={0.8}
            >
              <ChevronLeft size={16} color={COLORS.text} />
            </TouchableOpacity>

            {/* Dynamic Badge based on userType */}
            <View style={screenStyles.badgePillHeader}>
              {isContractor ? (
                <ShieldCheck size={13} color={COLORS.lime} />
              ) : (
                <User size={13} color={COLORS.lime} />
              )}
              <Text style={screenStyles.badgePillText}>
                {isContractor ? "Resource Partner Shifts" : "Staff Shifts"}
              </Text>
            </View>
          </View>

          <View style={screenStyles.welcomeSection}>
            <Text style={screenStyles.welcomeTitle}>
              {capitalizeName(user?.name || "Welcome Back")}
            </Text>
            <Text style={screenStyles.welcomeSubtitle}>
              {isContractor
                ? "Oversee resource partner assignments & team schedules."
                : "Manage your active roster and upcoming shift entries."}
            </Text>
          </View>

          {isStaffooStaffMember && (
            <View style={screenStyles.metricsContainer}>
              <View style={screenStyles.metricCard}>
                <View style={screenStyles.metricIconWrap}>
                  <CalendarDays size={14} color={COLORS.lime} />
                </View>
                <View>
                  <Text style={screenStyles.metricLabel}>AVAILABLE</Text>
                  <Text style={screenStyles.metricValue}>{totalJobsCount}</Text>
                </View>
              </View>

              <View style={screenStyles.metricDivider} />

              <View style={screenStyles.metricCard}>
                <View style={screenStyles.metricIconWrap}>
                  <Layers size={14} color={COLORS.blue} />
                </View>
                <View>
                  <Text style={screenStyles.metricLabel}>ACCEPTED</Text>
                  <Text style={screenStyles.metricValue}>
                    {weekShifts?.length ?? 0}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      </View>

      <ScrollView
        style={screenStyles.scrollContainer}
        contentContainerStyle={screenStyles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.lime}
            colors={[COLORS.primary]}
            progressBackgroundColor={COLORS.card}
          />
        }
      >
        {screenMode === "accepted" ? renderAcceptedTab() : renderNewTab()}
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
        showStaffSection={
          userType === "contractor" && !acceptHideAssignForContractor
        }
        staffSelectionRequired={false}
        description={acceptDescription}
        requiredDocuments={acceptRequiredDocuments}
      />

      {/* Bottom Sheet Notification Handler */}
      <BottomSheet
        ref={bottomSheetRef}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose={!acceptingNotification}
        onClose={handleSheetClose}
        backgroundStyle={screenStyles.sheetCardBackground}
        handleIndicatorStyle={screenStyles.sheetIndicatorBar}
        enableDynamicSizing={false}
        onChange={(index) => {
          if (index === -1) handleSheetClose();
        }}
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
                {formatDate(jobData.start)}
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
                {formatTime(jobData.start)} – {formatTime(jobData.end)} (
                {getJobHoursLabel(jobData)})
              </Text>
            </View>
          </View>

          <View style={screenStyles.detailBlockRow}>
            <IconBadge size={34} tone="danger">
              <MapPin size={15} color={COLORS.danger} />
            </IconBadge>
            <View style={{ flex: 1 }}>
              <Text style={screenStyles.fieldLabelMini}>LOCATION</Text>
              <Text style={screenStyles.fieldValueText} numberOfLines={3}>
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
              <Text style={screenStyles.fieldLabelMini}>DESCRIPTION</Text>
              <Text style={screenStyles.fieldValueText}>
                {jobData?.description ??
                  jobData?.site?.description ??
                  "No site description"}
              </Text>
            </View>
          </View>

          {(notifHasWorkingWithChildren || notifHasWhiteCard) && (
            <View style={screenStyles.docRequirementCard}>
              <Text style={screenStyles.docCardTitle}>Required Documents</Text>
              {notifHasWorkingWithChildren && (
                <View style={screenStyles.docSubRow}>
                  <Text style={screenStyles.docNameText}>
                    Working with Children Check
                  </Text>
                  <StatusPill label="Mandatory" tone="warning" />
                </View>
              )}
              {notifHasWhiteCard && (
                <View
                  style={[screenStyles.docSubRow, { borderBottomWidth: 0 }]}
                >
                  <Text style={screenStyles.docNameText}>
                    White Card Certificate
                  </Text>
                  <StatusPill label="Mandatory" tone="warning" />
                </View>
              )}
            </View>
          )}

          {userType === "contractor" && !notifHideAssignForContractor && (
            <View style={{ marginVertical: 8 }}>
              <Text style={screenStyles.dropdownHeaderLabel}>
                Assign Staff Member (Optional)
              </Text>
              {loadingContractorStaff ? (
                <ActivityIndicator size="small" color={COLORS.primaryLight} />
              ) : contractorStaffList.length === 0 ? (
                <Text style={{ color: COLORS.danger, padding: 8 }}>
                  No active staff available
                </Text>
              ) : (
                <>
                  <TouchableOpacity
                    style={screenStyles.dropdownSelectBox}
                    onPress={() => setShowNotifGuardModal(true)}
                    activeOpacity={0.8}
                    disabled={acceptingNotification}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        flex: 1,
                      }}
                    >
                      <UserCheck size={18} color={COLORS.primaryLight} />
                      <Text
                        style={screenStyles.dropdownSelectText}
                        numberOfLines={1}
                      >
                        {notifSelectedGuard
                          ? capitalizeWords(
                              contractorStaffList.find(
                                (s) => s.id === notifSelectedGuard,
                              )?.name,
                            ) || `Staff #${notifSelectedGuard}`
                          : "Select staff member"}
                      </Text>
                    </View>
                    <ChevronDown size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>

                  <Modal
                    visible={showNotifGuardModal}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowNotifGuardModal(false)}
                  >
                    <View style={screenStyles.modalLayerBackdrop}>
                      <View style={screenStyles.customPickerContainer}>
                        <Text style={screenStyles.pickerHeaderTitle}>
                          Select Assigned Staff
                        </Text>
                        <FlatList
                          data={contractorStaffList}
                          keyExtractor={(item) => item.id.toString()}
                          renderItem={({ item }) => (
                            <TouchableOpacity
                              style={screenStyles.pickerItemRow}
                              onPress={() => {
                                setNotifSelectedGuard(item.id);
                                setShowNotifGuardModal(false);
                              }}
                            >
                              <Text style={screenStyles.pickerItemText}>
                                {capitalizeWords(item.name) ||
                                  item.email ||
                                  `Staff #${item.id}`}
                              </Text>
                            </TouchableOpacity>
                          )}
                        />
                        <TouchableOpacity
                          style={screenStyles.pickerCloseBtn}
                          onPress={() => setShowNotifGuardModal(false)}
                        >
                          <Text style={screenStyles.pickerCloseText}>
                            Cancel
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </Modal>
                </>
              )}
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
              icon={<XCircle size={16} color="#fff" />}
            />
          </View>
        </BottomSheetScrollView>
      </BottomSheet>

      {/* Staff Assignment Modal */}
      <Modal
        visible={showAssignStaffModal}
        transparent
        animationType="fade"
        onRequestClose={closeAssignStaffModal}
      >
        <View style={screenStyles.modalLayerBackdrop}>
          <View style={screenStyles.customPickerContainer}>
            <Text style={screenStyles.pickerHeaderTitle}>Assign to Staff</Text>
            {loadingContractorStaff ? (
              <ActivityIndicator
                size="small"
                color={COLORS.primaryLight}
                style={{ margin: 20 }}
              />
            ) : contractorStaffList.length === 0 ? (
              <Text
                style={{
                  color: COLORS.danger,
                  padding: 16,
                  textAlign: "center",
                }}
              >
                No staff members found
              </Text>
            ) : (
              <FlatList
                data={contractorStaffList}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={screenStyles.pickerItemRow}
                    disabled={assigningStaff}
                    onPress={() =>
                      handleAssignStaffToShift(
                        assignTargetShift,
                        item.id,
                        item.name || item.email || `Staff #${item.id}`,
                      )
                    }
                  >
                    <Text style={screenStyles.pickerItemText}>
                      {capitalizeWords(item.name) ||
                        capitalizeWords(item.email) ||
                        `Staff #${item.id}`}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            )}
            <TouchableOpacity
              style={screenStyles.pickerCloseBtn}
              onPress={closeAssignStaffModal}
              disabled={assigningStaff}
            >
              {assigningStaff ? (
                <ActivityIndicator size="small" color={COLORS.primaryLight} />
              ) : (
                <Text style={screenStyles.pickerCloseText}>Cancel</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <JobAcceptedCelebration
        visible={showCelebration}
        onDone={() => setShowCelebration(false)}
      />
    </SafeAreaView>
  );
}

const screenStyles = StyleSheet.create({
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
  heroTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  backButtonCircle: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  badgePillHeader: {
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
  badgePillText: {
    color: COLORS.lime,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  welcomeSection: {
    marginBottom: 5,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    fontWeight: "500",
    lineHeight: 15,
  },
  metricsContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  metricCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metricIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: "800",
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 12,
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
    fontSize: 11.5,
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
    fontSize: 11.5,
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
  dropdownHeaderLabel: {
    fontSize: 11.5,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 6,
  },
  dropdownSelectBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dropdownSelectText: {
    fontSize: 11.5,
    color: COLORS.text,
    fontWeight: "600",
  },
  modalLayerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.85)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  customPickerContainer: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    padding: 16,
    maxHeight: "60%",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pickerHeaderTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 14,
  },
  pickerItemRow: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  pickerItemText: {
    fontSize: 11.5,
    color: COLORS.text,
    fontWeight: "600",
  },
  pickerCloseBtn: {
    marginTop: 14,
    paddingVertical: 13,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pickerCloseText: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 11.5,
  },
  actionButtonsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
});
