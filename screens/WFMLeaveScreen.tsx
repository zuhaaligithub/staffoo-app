import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  Modal,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import {
  ChevronLeft,
  ChevronDown,
  Search,
  Plus,
  X,
  CalendarPlus,
  Calendar,
  Check,
} from "lucide-react-native";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import DateTimePicker from "@react-native-community/datetimepicker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "./axiosInterceptor";
import { BASE_URL } from "../services/authApi";
import BottomTab from "./BottomTab";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "#312f2f",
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
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type Props = { navigation: any };
type Option = { value: string; label: string };

const REASONS: Option[] = [
  { value: "casual", label: "Casual" },
  { value: "sick", label: "Sick Leave" },
  { value: "unpaid", label: "Unpaid Leave" },
];

const pad = (n: number) => String(n).padStart(2, "0");
/** API format: MM-DD-YYYY */
const toApiDate = (d: Date) =>
  `${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${d.getFullYear()}`;
/** Display format: dd/mm/yyyy */
const toDisplay = (d: Date | null) =>
  d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : "";

const getAuthHeaders = async () => {
  const token = await AsyncStorage.getItem("@auth_token");
  return { Authorization: `Bearer ${token}` };
};

const getMyUserId = async (): Promise<number | null> => {
  try {
    const u = await AsyncStorage.getItem("user");
    if (u) {
      const id = JSON.parse(u)?.id;
      if (id) return Number(id);
    }
  } catch {}
  const fallback = await AsyncStorage.getItem("@user_id");
  return fallback ? Number(fallback) : null;
};

/* ───────────── Dark dropdown (opens a bottom list) ───────────── */
function SelectField({
  label,
  placeholder,
  value,
  options,
  onSelect,
  disabled,
  loading,
  searchable,
}: {
  label: string;
  placeholder: string;
  value: string | null;
  options: Option[];
  onSelect: (v: string) => void;
  disabled?: boolean;
  loading?: boolean;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = options.find((o) => o.value === value);
  const shown = options.filter((o) =>
    o.label.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label} *</Text>
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={disabled}
        onPress={() => {
          setQ("");
          setOpen(true);
        }}
        style={[styles.field, disabled && styles.fieldDisabled]}
      >
        <Text
          numberOfLines={1}
          style={[styles.fieldText, !selected && { color: COLORS.textMuted }]}
        >
          {selected ? selected.label : placeholder}
        </Text>
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.lime} />
        ) : (
          <ChevronDown size={18} color={COLORS.textMuted} />
        )}
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          style={styles.pickerBackdrop}
          activeOpacity={1}
          onPress={() => setOpen(false)}
        >
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerTitle}>{label}</Text>
            {searchable ? (
              <View style={styles.pickerSearch}>
                <Search size={16} color={COLORS.textMuted} />
                <TextInput
                  style={styles.pickerInput}
                  placeholder="Type to search..."
                  placeholderTextColor={COLORS.textMuted}
                  value={q}
                  onChangeText={setQ}
                />
              </View>
            ) : null}
            <FlatList
              data={shown}
              keyExtractor={(o) => o.value}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.pickerEmpty}>No options found</Text>
              }
              renderItem={({ item }) => {
                const active = item.value === value;
                return (
                  <TouchableOpacity
                    style={[styles.pickerRow, active && styles.pickerRowActive]}
                    onPress={() => {
                      onSelect(item.value);
                      setOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.pickerRowText,
                        active && { color: COLORS.lime },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {active ? <Check size={16} color={COLORS.lime} /> : null}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

/* ───────────── Screen ───────────── */
export default function WFMLeaveScreen({ navigation }: Props) {
  const [adminId, setAdminId] = useState<number | null>(null);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pending" | "approved">("pending");
  const [query, setQuery] = useState("");

  // modal + form
  const [modalVisible, setModalVisible] = useState(false);
  const [partners, setPartners] = useState<any[]>([]);
  const [loadingPartners, setLoadingPartners] = useState(false);
  const [staff, setStaff] = useState<any[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [guardId, setGuardId] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [picking, setPicking] = useState<"start" | "end" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirm, setConfirm] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmText: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  /* ----- GET getLeaveDetails/{adminId} ----- */
  const fetchLeaves = useCallback(async (id: number) => {
    try {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${BASE_URL}/getLeaveDetails/${id}`, {
        headers,
      });
      setLeaves(res.data?.data || []);
    } catch (e: any) {
      console.log("getLeaveDetails error:", e?.response?.data || e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const id = await getMyUserId();
      setAdminId(id);
      if (id) fetchLeaves(id);
      else setLoading(false);
    })();
  }, [fetchLeaves]);

  /* ----- GET admin/get-active-contractors ----- */
  const fetchPartners = async () => {
    setLoadingPartners(true);
    try {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${BASE_URL}/admin/get-active-contractors`, {
        headers,
      });
      setPartners(res.data?.data || []);
    } catch (e: any) {
      Alert.alert("Error", "Failed to load resource partners");
    } finally {
      setLoadingPartners(false);
    }
  };

  /* ----- GET get-contractor-staff/{partnerId} ----- */
  const onSelectPartner = async (id: string) => {
    setPartnerId(id);
    setGuardId(null);
    setStaff([]);
    setLoadingStaff(true);
    try {
      const headers = await getAuthHeaders();
      const res = await axios.get(`${BASE_URL}/get-contractor-staff/${id}`, {
        headers,
      });
      setStaff(res.data?.guards || []);
    } catch (e: any) {
      Alert.alert("Error", "Failed to load staff for this partner");
    } finally {
      setLoadingStaff(false);
    }
  };

  const openModal = () => {
    setPartnerId(null);
    setGuardId(null);
    setStaff([]);
    setReason(null);
    setStartDate(null);
    setEndDate(null);
    setModalVisible(true);
    fetchPartners();
  };

  /* ----- POST addAdminLeaveRequest ----- */
  const submitLeave = async () => {
    if (!partnerId || !guardId || !reason || !startDate || !endDate) {
      Alert.alert("Missing details", "Please fill in all required fields.");
      return;
    }
    if (endDate < startDate) {
      Alert.alert("Invalid dates", "End date cannot be before start date.");
      return;
    }
    if (!adminId) {
      Alert.alert(
        "Error",
        "Could not find your admin id. Please log in again.",
      );
      return;
    }
    const payload = {
      admin_id: adminId,
      reason,
      date: `${toApiDate(startDate)} - ${toApiDate(endDate)}`,
      guard_id: Number(guardId),
    };
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      await axios.post(`${BASE_URL}/addAdminLeaveRequest`, payload, {
        headers,
      });
      setModalVisible(false);
      Alert.alert("Success", "Leave request submitted successfully!");
      fetchLeaves(adminId);
    } catch (e: any) {
      Alert.alert(
        "Failed",
        e?.response?.data?.message || e.message || "Submission failed",
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* ----- POST approveLeave  { id } ----- */
  const callApproveLeave = async (leaveId: number) => {
    try {
      const headers = await getAuthHeaders();
      const res = await axios.post(
        `${BASE_URL}/approveLeave`,
        { id: leaveId },
        { headers },
      );
      Toast.show({
        type: res.data?.success === false ? "error" : "success",
        text1: res.data?.message || "Done",
        position: "bottom",
      });
      if (adminId) fetchLeaves(adminId);
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || e.message || "Action failed",
        position: "bottom",
      });
    }
  };

  // Pending → approve
  const approveLeave = (leaveId: number) => {
    setConfirm({
      visible: true,
      title: "Approve Leave",
      message: "Are you sure you want to approve this leave request?",
      confirmText: "Approve",
      destructive: false,
      onConfirm: () => callApproveLeave(leaveId),
    });
  };

  // Approved → cancel
  const cancelLeave = (leaveId: number) => {
    setConfirm({
      visible: true,
      title: "Cancel Leave",
      message: "Do you want to cancel this approved leave?",
      confirmText: "Yes, Cancel",
      destructive: true,
      onConfirm: () => callApproveLeave(leaveId),
    });
  };
  /* ----- derived ----- */
  const statusOf = (l: any) => (l.status || "").toLowerCase();
  const pendingCount = leaves.filter((l) => statusOf(l) === "pending").length;
  const approvedCount = leaves.filter((l) => statusOf(l) === "approved").length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leaves.filter((l) => {
      if (statusOf(l) !== tab) return false;
      if (!q) return true;
      return (
        (l.guardss?.name || "").toLowerCase().includes(q) ||
        (l.reason || "").toLowerCase().includes(q)
      );
    });
  }, [leaves, tab, query]);

  const partnerOptions: Option[] = partners.map((p) => ({
    value: String(p.id),
    label: `${p.name}${
      p.contractor?.company_name ? " - " + p.contractor.company_name : ""
    }`,
  }));
  const staffOptions: Option[] = staff.map((g) => ({
    value: String(g.id),
    label: `${g.name}${g.staffo_id ? " - " + g.staffo_id : ""}`,
  }));

  const onPick = (_: any, d?: Date) => {
    const which = picking;
    setPicking(null);
    if (!d || !which) return;
    if (which === "start") {
      setStartDate(d);
      if (endDate && endDate < d) setEndDate(null);
    } else setEndDate(d);
  };

  /* ----- UI ----- */
  const renderLeave = ({ item }: { item: any }) => {
    const pending = statusOf(item) === "pending";
    return (
      <View style={styles.leaveCardWrapper}>
        <View style={styles.leaveCard}>
          {/* Top-right Cancel button – half outside */}
          {!pending && (
            <TouchableOpacity
              style={styles.floatingCancel}
              onPress={() => cancelLeave(item.id)}
              activeOpacity={0.8}
            >
              <X size={16} color="#fff" strokeWidth={3} />
            </TouchableOpacity>
          )}

          <View style={styles.leaveTop}>
            <View style={{ flex: 1, paddingRight: 28 }}>
              <Text style={styles.leaveName}>
                {item.guardss?.name || "Staff"}
              </Text>
              {item.guardss?.email ? (
                <Text style={styles.leaveEmail}>{item.guardss.email}</Text>
              ) : null}
            </View>

            <View
              style={[
                styles.badge,
                {
                  backgroundColor: pending
                    ? "rgba(245,166,35,0.15)"
                    : "rgba(52,200,138,0.15)",
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: pending ? COLORS.warning : COLORS.success },
                ]}
              >
                {pending ? "PENDING" : "APPROVED"}
              </Text>
            </View>
          </View>

          <View style={styles.grid}>
            <Info label="REASON" value={item.reason} />
            <Info label="DAYS" value={item.days} />
            <Info label="START" value={item.start_date} />
            <Info label="END" value={item.end_date} />
          </View>

          {pending ? (
            <TouchableOpacity
              style={styles.approveBtn}
              onPress={() => approveLeave(item.id)}
            >
              <Text style={styles.approveText}>Approve</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <FlatList
        data={visible}
        keyExtractor={(i) => String(i.id)}
        renderItem={renderLeave}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListHeaderComponent={
          <>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.topRow}>
                <TouchableOpacity
                  onPress={() => navigation.goBack()}
                  style={styles.backBtn}
                >
                  <ChevronLeft
                    size={24}
                    color={COLORS.text}
                    strokeWidth={2.5}
                  />
                </TouchableOpacity>

                <View style={styles.eyebrowRow}>
                  <View style={styles.dot} />
                  <Text style={styles.eyebrow}>LIVE</Text>
                </View>
              </View>
              <Text style={styles.heroTitle}>Leave Management</Text>
              <Text style={styles.heroSub}>
                Review, approve, and manage staff leave requests.
              </Text>
              <View style={styles.statsRow}>
                <Stat label="PENDING" value={pendingCount} />
                <Stat label="APPROVED" value={approvedCount} />
                <Stat label="TOTAL" value={leaves.length} />
              </View>
            </GradientBox>

            <View style={styles.toolbar}>
              <View style={styles.searchBox}>
                <Search size={18} color={COLORS.textMuted} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search leaves..."
                  placeholderTextColor={COLORS.textMuted}
                  value={query}
                  onChangeText={setQuery}
                />
              </View>
              <View style={styles.toolbarRow}>
                {(["pending", "approved"] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setTab(t)}
                    style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        tab === t && { color: COLORS.text },
                      ]}
                    >
                      {t === "pending" ? "Pending" : "Approved"}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.addBtn} onPress={openModal}>
                  <Text style={styles.addText}>Add Leave</Text>
                  <Plus size={16} color="#050807" strokeWidth={3} />
                </TouchableOpacity>
              </View>
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              color={COLORS.lime}
              style={{ marginTop: 40 }}
              size="large"
            />
          ) : (
            <Text style={styles.empty}>No {tab} leaves found.</Text>
          )
        }
      />

      {/* ───── New Leave Request modal ───── */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalCard}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalHeader}
            >
              <CalendarPlus size={20} color={COLORS.lime} />
              <Text style={styles.modalTitle}>New Leave Request</Text>
              <TouchableOpacity
                style={styles.closeCircle}
                onPress={() => setModalVisible(false)}
              >
                <X size={18} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>

            <View style={{ padding: 18 }}>
              <SelectField
                label="Select Resource Partner"
                placeholder="Choose a Resource Partner"
                value={partnerId}
                options={partnerOptions}
                loading={loadingPartners}
                searchable
                onSelect={onSelectPartner}
              />
              <SelectField
                label="Select Staff"
                placeholder={
                  partnerId
                    ? "Choose a Staff Member"
                    : "Select Resource Partner First"
                }
                value={guardId}
                options={staffOptions}
                loading={loadingStaff}
                disabled={!partnerId || loadingStaff}
                searchable
                onSelect={setGuardId}
              />
              <SelectField
                label="Leave Reason"
                placeholder="Select Reason"
                value={reason}
                options={REASONS}
                onSelect={setReason}
              />

              <View style={{ flexDirection: "row", gap: 12 }}>
                <DateBox
                  label="Start Date"
                  value={startDate}
                  onPress={() => setPicking("start")}
                />
                <DateBox
                  label="End Date"
                  value={endDate}
                  onPress={() => setPicking("end")}
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.closeBtnText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                  disabled={submitting}
                  onPress={submitLeave}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.submitText}>Submit Request</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>

        {picking ? (
          <DateTimePicker
            value={
              (picking === "start" ? startDate : endDate) ||
              startDate ||
              new Date()
            }
            mode="date"
            minimumDate={picking === "end" && startDate ? startDate : undefined}
            themeVariant="dark"
            onChange={onPick}
          />
        ) : null}
      </Modal>

      {/* ───── Custom Confirm Alert ───── */}
      <Modal
        visible={!!confirm?.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirm(null)}
      >
        <View style={styles.confirmBackdrop}>
          <View style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>{confirm?.title}</Text>
            <Text style={styles.confirmMessage}>{confirm?.message}</Text>

            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.confirmCancelBtn}
                onPress={() => setConfirm(null)}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.confirmOkBtn,
                  confirm?.destructive && { backgroundColor: COLORS.danger },
                ]}
                onPress={() => {
                  confirm?.onConfirm();
                  setConfirm(null);
                }}
              >
                <Text style={styles.confirmOkText}>{confirm?.confirmText}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const Stat = ({ label, value }: { label: string; value: number }) => (
  <View style={styles.stat}>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={styles.statValue}>{value}</Text>
  </View>
);

const Info = ({ label, value }: { label: string; value?: any }) => (
  <View style={styles.info}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value ?? "-"}</Text>
  </View>
);

const DateBox = ({
  label,
  value,
  onPress,
}: {
  label: string;
  value: Date | null;
  onPress: () => void;
}) => (
  <View style={{ flex: 1 }}>
    <Text style={styles.label}>{label} *</Text>
    <TouchableOpacity
      style={styles.field}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.fieldText, !value && { color: COLORS.textMuted }]}>
        {value ? toDisplay(value) : "dd/mm/yyyy"}
      </Text>
      <Calendar size={16} color={COLORS.textMuted} />
    </TouchableOpacity>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? 20 : 0,
  },
  hero: {
    borderRadius: 28,
    padding: 15,
    borderWidth: 1,

    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },
  eyebrowRow: { flexDirection: "row", alignItems: "center", marginBottom: 2 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.success,
    marginRight: 8,
  },
  eyebrow: {
    color: COLORS.lime,
    fontWeight: "700",
    letterSpacing: 1.5,
    fontSize: 11,
  },
  heroTitle: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  stat: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    padding: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 0,
    gap: 10,
  },
  statLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 2,
  },

  toolbar: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 22,
    padding: 12,
    marginTop: 14,
    marginBottom: 8,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    paddingVertical: 9,
    marginLeft: 5,
  },
  toolbarRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    gap: 8,
  },
  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.cardElevated,
  },
  tabBtnActive: { backgroundColor: COLORS.primary },
  tabText: { color: COLORS.textSecondary, fontWeight: "700", fontSize: 12 },
  addBtn: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.lime,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addText: { color: "#050807", fontWeight: "800", fontSize: 13 },

  leaveTop: { flexDirection: "row", alignItems: "center" },
  leaveName: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  leaveEmail: { color: COLORS.text, fontSize: 11, marginTop: 2 },
  badge: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  info: { width: "50%", marginBottom: 10 },
  infoLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  infoValue: { color: COLORS.text, fontSize: 14, marginTop: 2 },
  approveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  cancelBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.danger,
    borderRadius: 12,
    paddingVertical: 10,
  },
  approveText: { color: COLORS.text, fontWeight: "800" },
  empty: {
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 40,
    fontSize: 15,
  },

  /* modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  modalTitle: { flex: 1, color: COLORS.text, fontSize: 18, fontWeight: "800" },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  fieldDisabled: { opacity: 0.5 },
  fieldText: { flex: 1, color: COLORS.text, fontSize: 15, marginRight: 8 },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 18,
  },
  closeBtn: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  closeBtnText: { color: COLORS.text, fontWeight: "800" },
  submitBtn: {
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    minWidth: 150,
    alignItems: "center",
  },
  submitText: { color: COLORS.text, fontWeight: "800" },

  /* picker */
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 24,
  },
  pickerSheet: {
    maxHeight: "65%",
    backgroundColor: COLORS.cardElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
  },
  pickerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 10,
  },
  pickerSearch: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  pickerInput: {
    flex: 1,
    color: COLORS.text,
    paddingVertical: 10,
    marginLeft: 8,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  pickerRowActive: { backgroundColor: COLORS.limeGlow },
  pickerRowText: { color: COLORS.text, fontSize: 15, flex: 1 },
  pickerEmpty: { color: COLORS.textMuted, textAlign: "center", padding: 16 },
  leaveCardWrapper: {
    marginBottom: 12,
    position: "relative",
  },
  leaveCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 20,
    padding: 12,
    // remove the old marginBottom from here
  },

  // Floating cancel button – half inside / half outside
  floatingCancel: {
    position: "absolute",
    top: -12, // half outside
    right: -12, // half outside
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    // optional shadow so it floats nicely
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 6,
  },
  /* Custom Confirm Alert */
  confirmBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    padding: 28,
  },
  confirmCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 22,
  },
  confirmTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
  },
  confirmMessage: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 22,
  },
  confirmActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  confirmCancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  confirmCancelText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 14,
  },
  confirmOkBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    minWidth: 110,
    alignItems: "center",
  },
  confirmOkText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 14,
  },
});
