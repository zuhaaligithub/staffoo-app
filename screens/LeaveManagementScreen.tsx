import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import { ChevronLeft, Plus, Calendar, XCircle } from "lucide-react-native";
import BottomTab from "./BottomTab";
import {
  getLeaveDetails,
  postWithAuth,
  getContractor,
  getContractors,
  BASE_URL,
} from "../services/authApi";
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import SafeModalView from "./SafeModalView";
import { Picker } from "@react-native-picker/picker";

type Props = { navigation: any };

// iOS: the native wheel <Picker> ignores `height` and overflows the sheet,
// so a compact list is used there. Android keeps the normal <Picker>.
function OptionList({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: any }[];
  value: any;
  onChange: (v: any) => void;
}) {
  return (
    <ScrollView style={{ maxHeight: 170 }} nestedScrollEnabled>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <TouchableOpacity
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            style={[styles.optRow, active && styles.optRowActive]}
          >
            <Text style={[styles.optText, active && styles.optTextActive]}>
              {o.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

type Guard = {
  id: number;
  name: string;
};

export default function LeaveManagementScreen({ navigation }: Props) {
  const [userId, setUserId] = useState<string | null>(null);
  const [userType, setUserType] = useState<string | null>(null);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"Pending" | "Approved">("Pending");
  const [loading, setLoading] = useState(true);

  // Modal states
  const [modalVisible, setModalVisible] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(new Date());
  const [isSelectingStart, setIsSelectingStart] = useState(true);

  // Guards for Contractor
  const [guards, setGuards] = useState<Guard[]>([]);
  const [selectedGuardId, setSelectedGuardId] = useState<number | undefined>(
    undefined,
  );
  const [loadingGuards, setLoadingGuards] = useState(false);

  const [form, setForm] = useState({
    reason: "annual",
    startDate: "",
    endDate: "",
    startDateObj: new Date(),
    endDateObj: new Date(),
  });

  // Load User Data
  useEffect(() => {
    const loadUserData = async () => {
      const id = await AsyncStorage.getItem("@user_id");
      let type = await AsyncStorage.getItem("@user_type");
      if (!type) type = await AsyncStorage.getItem("@role");

      if (id) setUserId(id);
      if (type) setUserType(type.toLowerCase().trim());
    };
    loadUserData();
  }, []);

  // Fetch Leaves
  useEffect(() => {
    if (userId) fetchLeaves();
  }, [userId]);

  const fetchLeaves = async () => {
    try {
      const res = await getLeaveDetails(userId!);
      setLeaves(res?.data || []);
    } catch (e) {
      console.log("❌ Leave fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  const filteredLeaves = leaves.filter(
    (item) => item.status?.toLowerCase() === activeTab.toLowerCase(),
  );

  const isContractor = userType === "contractor" || userType === "contractors";

  const fetchGuards = async () => {
    if (!userId || !isContractor) return;

    setLoadingGuards(true);
    try {
      const res = await getContractors(userId); // Pass userId here
      if (res.success && Array.isArray(res.guards)) {
        setGuards(res.guards);
        if (res.guards.length > 0) {
          setSelectedGuardId(res.guards[0].id);
        }
      } else {
        Alert.alert("Error", res.message || "Failed to load staff list");
      }
    } catch (error: any) {
      console.error("Error fetching guards:", error);
      Alert.alert("Error", error.message || "Failed to load staff list");
    } finally {
      setLoadingGuards(false);
    }
  };

  const openModal = () => {
    setModalVisible(true);
    setSelectedGuardId(undefined);
    if (isContractor) {
      fetchGuards();
    }
  };

  const approveLeave = async (leaveId: number) => {
    Alert.alert("Approve Leave", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Approve",
        onPress: async () => {
          try {
            await postWithAuth(`${BASE_URL}/approveLeave`, {
              id: leaveId,
            });

            Alert.alert("Success", "Leave approved successfully!");
            fetchLeaves();
          } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to approve");
          }
        },
      },
    ]);
  };

  // Action on Approved Leave (Red X Button)
  const actionOnApproved = async (leaveId: number) => {
    Alert.alert("Action", "Perform action on this approved leave?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Proceed",
        style: "destructive",
        onPress: async () => {
          try {
            await postWithAuth(`${BASE_URL}/approveLeave`, {
              id: leaveId,
            });
            Alert.alert("Success", "Action completed!");
            fetchLeaves();
          } catch (error: any) {
            Alert.alert("Error", error.message || "Action failed");
          }
        },
      },
    ]);
  };

  // Date Picker
  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      const formattedDate = selectedDate.toISOString().split("T")[0];
      if (isSelectingStart) {
        setForm((prev) => ({
          ...prev,
          startDate: formattedDate,
          startDateObj: selectedDate,
        }));
      } else {
        if (selectedDate < form.startDateObj) {
          Alert.alert("Invalid", "End date cannot be before start date");
          return;
        }
        setForm((prev) => ({
          ...prev,
          endDate: formattedDate,
          endDateObj: selectedDate,
        }));
      }
    }
  };

  // Submit Leave
  const submitLeave = async () => {
    if (!form.startDate || !form.endDate) {
      Alert.alert("Error", "Please select both start and end dates");
      return;
    }

    let guardId = parseInt(userId || "0");
    if (isContractor) {
      if (!selectedGuardId) {
        Alert.alert("Error", "Please select a staff member");
        return;
      }
      guardId = selectedGuardId;
    }

    const payload = {
      admin_id: parseInt(userId || "0"),
      guard_id: guardId,
      reason: form.reason,
      date: `${form.startDate} - ${form.endDate}`,
    };

    try {
      await postWithAuth(`${BASE_URL}/addAdminLeaveRequest`, payload);
      Alert.alert("Success", "Leave request submitted successfully!");
      setModalVisible(false);
      setForm({
        reason: "annual",
        startDate: "",
        endDate: "",
        startDateObj: new Date(),
        endDateObj: new Date(),
      });
      setSelectedGuardId(undefined);
      fetchLeaves();
    } catch (error: any) {
      Alert.alert("Failed", error.message || "Submission failed");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050807" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBox}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft size={26} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Leave Management</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openModal}>
          <Plus size={20} color="#0A0F0E" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {["Pending", "Approved"].map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab as "Pending" | "Approved")}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
          >
            <Text
              style={{
                color: activeTab === tab ? "#fff" : "#2A3836",
                fontWeight: "600",
              }}
            >
              {tab} Leaves
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.listContent}
      >
        {loading ? (
          <Text style={styles.empty}>Loading...</Text>
        ) : filteredLeaves.length === 0 ? (
          <Text style={styles.empty}>
            No {activeTab.toLowerCase()} leaves found
          </Text>
        ) : (
          filteredLeaves.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.infoRow}>
                <Text style={styles.name}>{item.guardss?.name || "Staff"}</Text>
                <Text style={styles.value}>{item.guardss?.email}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Reason</Text>
                <Text style={styles.value}>{item.reason}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Start Date</Text>
                <Text style={styles.value}>{item.start_date}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>End Date</Text>
                <Text style={styles.value}>{item.end_date}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Days</Text>
                <Text style={styles.value}>{item.days}</Text>
              </View>

              <View style={styles.footer}>
                {!isContractor && item.status?.toLowerCase() === "pending" && (
                  <Text style={styles.footerText}>● Pending Approval</Text>
                )}

                {isContractor && item.status?.toLowerCase() === "pending" && (
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={() => approveLeave(item.id)}
                  >
                    <Text style={styles.approveBtnText}>Approve Leave</Text>
                  </TouchableOpacity>
                )}

                {isContractor && item.status?.toLowerCase() === "approved" && (
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => actionOnApproved(item.id)}
                  >
                    <XCircle size={32} color="#EF4444" strokeWidth={3} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <BottomTab navigation={navigation} activeTab="Leaves" />

      {/* Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeModalView style={styles.modalBg} edges={["top", "bottom"]}>
          <View style={styles.modal}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>New Leave Request</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <XCircle size={22} color="#9AA9A6" />
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {isContractor && (
                <>
                  <Text style={styles.modalLabel}>Select Staff</Text>
                  <View style={styles.pickerContainer}>
                    {loadingGuards ? (
                      <ActivityIndicator
                        size="small"
                        color="#087F72"
                        style={{ padding: 15 }}
                      />
                    ) : guards.length === 0 ? (
                      <Text style={{ padding: 15, color: "#9AA9A6" }}>
                        No staff found
                      </Text>
                    ) : Platform.OS === "ios" ? (
                      <OptionList
                        options={guards.map((g) => ({
                          label: g.name,
                          value: g.id,
                        }))}
                        value={selectedGuardId}
                        onChange={(v) => setSelectedGuardId(v)}
                      />
                    ) : (
                      <Picker
                        selectedValue={selectedGuardId}
                        onValueChange={(value: number) =>
                          setSelectedGuardId(value)
                        }
                        style={styles.picker}
                      >
                        <Picker.Item label="Select Staff" value={undefined} />
                        {guards.map((guard) => (
                          <Picker.Item
                            key={guard.id}
                            label={guard.name}
                            value={guard.id}
                          />
                        ))}
                      </Picker>
                    )}
                  </View>
                </>
              )}

              <Text style={styles.modalLabel}>Reason</Text>
              <View style={styles.pickerContainer}>
                {Platform.OS === "ios" ? (
                  <OptionList
                    options={[
                      { label: "Annual Leave", value: "annual" },
                      { label: "Sick Leave", value: "sick" },
                      { label: "Unpaid Leave", value: "unpaid" },
                    ]}
                    value={form.reason}
                    onChange={(v) =>
                      setForm((prev) => ({ ...prev, reason: v }))
                    }
                  />
                ) : (
                  <Picker
                    selectedValue={form.reason}
                    onValueChange={(value) =>
                      setForm((prev) => ({ ...prev, reason: value }))
                    }
                    style={styles.picker}
                  >
                    <Picker.Item label="Annual Leave" value="annual" />
                    <Picker.Item label="Sick Leave" value="sick" />
                    <Picker.Item label="Unpaid Leave" value="unpaid" />
                  </Picker>
                )}
              </View>

              <Text style={styles.modalLabel}>Select Dates</Text>

              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => {
                  setIsSelectingStart(true);
                  setTempDate(form.startDateObj);
                  setShowDatePicker(true);
                }}
              >
                <Calendar size={20} color="#7B8B88" />
                <Text style={styles.dateButtonText}>
                  Start Date: {form.startDate || "Select"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dateButton}
                onPress={() => {
                  if (!form.startDate) {
                    Alert.alert("Please select Start Date first");
                    return;
                  }
                  setIsSelectingStart(false);
                  setTempDate(form.endDateObj);
                  setShowDatePicker(true);
                }}
              >
                <Calendar size={20} color="#7B8B88" />
                <Text style={styles.dateButtonText}>
                  End Date: {form.endDate || "Select"}
                </Text>
              </TouchableOpacity>

              <View style={styles.modalBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.submitBtn}
                  onPress={submitLeave}
                >
                  <Text style={styles.submitText}>Submit Request</Text>
                </TouchableOpacity>
              </View>

              {Platform.OS === "ios" && showDatePicker && (
                <View style={styles.iosPickerWrap}>
                  <DateTimePicker
                    value={tempDate}
                    mode="date"
                    display="spinner"
                    themeVariant="dark"
                    textColor="#FFFFFF"
                    onChange={(_e: any, d?: Date) => d && setTempDate(d)}
                    minimumDate={new Date()}
                  />
                  <TouchableOpacity
                    style={styles.iosPickerDone}
                    onPress={() => onDateChange(null, tempDate)}
                  >
                    <Text style={styles.submitText}>Done</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        </SafeModalView>
      </Modal>

      {Platform.OS === "android" && showDatePicker && (
        <DateTimePicker
          value={isSelectingStart ? form.startDateObj : form.endDateObj}
          mode="date"
          display="default"
          onChange={onDateChange}
          minimumDate={new Date()}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050807",
    paddingTop: Platform.OS === "android" ? 20 : 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#FFFFFF" },
  addBtn: { backgroundColor: "#A6BE4E", padding: 10, borderRadius: 999 },

  tabs: { flexDirection: "row", paddingHorizontal: 16, marginVertical: 8 },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    backgroundColor: "#141C1B",
    borderRadius: 20,
    marginRight: 10,
  },
  activeTab: { backgroundColor: "#087F72" },

  scrollView: { flex: 1 },
  listContent: { padding: 16, paddingBottom: 100 },

  card: {
    backgroundColor: "#0F1514",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 5,
    borderColor: "rgba(255,255,255,0.10)",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  name: { fontSize: 18, fontWeight: "700", color: "#FFFFFF" },
  email: { fontSize: 14, color: "#8A9A97", marginTop: 2 },

  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  pending: { backgroundColor: "rgba(245,166,35,0.16)" },
  approved: { backgroundColor: "rgba(52,200,138,0.16)" },
  statusText: { fontWeight: "600", fontSize: 13 },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  label: { color: "#8A9A97", fontSize: 15 },
  value: { fontWeight: "600", color: "#FFFFFF", fontSize: 15 },

  footer: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.10)",
    alignItems: "center",
  },
  footerText: { color: "#D97706", fontWeight: "600" },

  approveBtn: {
    backgroundColor: "#087F72",
    paddingVertical: 14,
    borderRadius: 10,
    width: "100%",
    alignItems: "center",
  },
  approveBtnText: { color: "#fff", fontWeight: "700", fontSize: 16 },

  actionBtn: {
    width: 55,
    height: 55,
    borderRadius: 30,
    borderWidth: 2.5,
    borderColor: "#EF4444",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(248,113,113,0.10)",
  },

  empty: {
    textAlign: "center",
    marginTop: 100,
    fontSize: 16,
    color: "#9AA9A6",
  },

  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: "#0F1514",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 20,
    maxHeight: "100%",
    borderColor: "rgba(255,255,255,0.10)",
  },
  modalHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  modalClose: { width: 28, alignItems: "flex-end" },
  optRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  optRowActive: { backgroundColor: "#087F72", borderColor: "#087F72" },
  optText: { color: "#C4D0CE", fontSize: 15, fontWeight: "600" },
  optTextActive: { color: "#FFFFFF" },
  iosPickerWrap: {
    backgroundColor: "#141C1B",
    borderRadius: 12,
    marginTop: 12,
    paddingBottom: 10,
  },
  iosPickerDone: {
    marginHorizontal: 12,
    padding: 12,
    alignItems: "center",
    backgroundColor: "#087F72",
    borderRadius: 10,
  },
  modalTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    color: "#FFFFFF",
    marginLeft: 28,
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 8,
    color: "#C4D0CE",
  },

  pickerContainer: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    borderRadius: 10,
    marginBottom: 20,
    backgroundColor: "#141C1B",
  },
  picker: { height: 55, color: "#FFFFFF" },

  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141C1B",
    padding: 15,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  dateButtonText: { marginLeft: 12, fontSize: 16, color: "#FFFFFF" },

  modalBtns: { flexDirection: "row", marginTop: 30, gap: 12 },
  cancelBtn: {
    flex: 1,
    padding: 16,
    alignItems: "center",
    backgroundColor: "#141C1B",
    borderRadius: 10,
  },
  cancelText: { color: "#C4D0CE", fontWeight: "600" },
  submitBtn: {
    flex: 1,
    padding: 16,
    alignItems: "center",
    backgroundColor: "#087F72",
    borderRadius: 10,
  },
  submitText: { color: "#fff", fontWeight: "700" },
});
