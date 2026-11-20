import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Modal,
  Switch,
  Alert,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Phone,
  Mail,
  Check,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "./axiosInterceptor";
import { BASE_URL } from "../services/authApi";
import BottomTab from "./BottomTab";
import AdminUserFormModal from "./AdminUserFormModal";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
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
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

/** Staffoo's own account – its staff are listed under this id */
const STAFFOO_OWNER_ID = 1;
const PER_PAGE_OPTIONS = [10, 20, 50];

const STATES: { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "vic", label: "Victoria" },
  { key: "nsw", label: "New South Wales" },
  { key: "qld", label: "Queensland" },
  { key: "wa", label: "Western Australia" },
  { key: "sa", label: "South Australia" },
  { key: "tas", label: "Tasmania" },
  { key: "act", label: "ACT" },
  { key: "nt", label: "Northern Territory" },
];

const getHeaders = async () => {
  const token = await AsyncStorage.getItem("@auth_token");
  return { Authorization: `Bearer ${token}` };
};

const fmtDate = (iso?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1,
  ).padStart(2, "0")}/${d.getFullYear()}`;
};

const initials = (name?: string) =>
  (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const pageList = (cur: number, last: number): (number | string)[] => {
  if (last <= 5) return Array.from({ length: last }, (_, i) => i + 1);
  const out: (number | string)[] = [1];
  if (cur > 3) out.push("…");
  for (let p = Math.max(2, cur - 1); p <= Math.min(last - 1, cur + 1); p++)
    out.push(p);
  if (cur < last - 2) out.push("…");
  out.push(last);
  return out;
};

export default function WFMStaffScreen({ navigation }: { navigation: any }) {
  const [staff, setStaff] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [stateCounts, setStateCounts] = useState<Record<string, number>>({});
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [stateFilter, setStateFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [perPageOpen, setPerPageOpen] = useState(false);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [formModal, setFormModal] = useState<{ visible: boolean; user: any }>({
    visible: false,
    user: null,
  });

  /* ----- GET get-contractor-staff/1?page=&per_page=&limit= ----- */
  const fetchStaff = useCallback(async (p: number, pp: number, st: string) => {
    setLoading(true);
    try {
      const params: any = { page: p, per_page: pp, limit: pp };
      if (st !== "all") params.state = st;
      const res = await axios.get(
        `${BASE_URL}/get-contractor-staff/${STAFFOO_OWNER_ID}`,
        { headers: await getHeaders(), params },
      );
      setStaff(res.data?.guards || []);
      setTotal(res.data?.total ?? 0);
      setStateCounts(res.data?.state_counts || {});
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || "Failed to load staff",
        position: "bottom",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff(page, perPage, stateFilter);
  }, [page, perPage, stateFilter, fetchStaff]);

  const allCount = Object.values(stateCounts).reduce((a, b) => a + (b || 0), 0);
  const lastPage = Math.max(1, Math.ceil(total / perPage));

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((u) => {
      // Remove or comment out the stateFilter check.
      // The server already filtered by state.

      if (!q) return true;
      return [u.name, u.email, u.phone, u.staffo_id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [staff, search]);

  /* ----- POST user-approved-status/{id}  { admin_approved: 0|1 } ----- */
  const toggleApprove = async (u: any, next: boolean) => {
    if (approvingId != null) return;
    const apply = (v: number) =>
      setStaff((prev) =>
        prev.map((x) => (x.id === u.id ? { ...x, admin_approved: v } : x)),
      );
    setApprovingId(u.id);
    apply(next ? 1 : 0);
    try {
      const res = await axios.post(
        `${BASE_URL}/user-approved-status/${u.id}`,
        { admin_approved: next ? 1 : 0 },
        { headers: await getHeaders() },
      );
      Toast.show({
        type: "success",
        text1: res.data?.message || "Approval updated",
        position: "bottom",
      });
    } catch (e: any) {
      apply(next ? 0 : 1); // roll back
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || "Failed to update approval",
        position: "bottom",
      });
    } finally {
      setApprovingId(null);
    }
  };

  /* ----- DELETE admin/staff-delete/{id} ----- */
  const deleteStaff = (u: any) => {
    Alert.alert("Delete staff", `Delete ${u.name}? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await axios.delete(`${BASE_URL}/admin/staff-delete/${u.id}`, {
              headers: await getHeaders(),
            });
            Toast.show({
              type: "success",
              text1: "Staff deleted",
              position: "bottom",
            });
            fetchStaff(page, perPage, stateFilter);
          } catch (e: any) {
            Toast.show({
              type: "error",
              text1: e?.response?.data?.message || "Failed to delete",
              position: "bottom",
            });
          }
        },
      },
    ]);
  };

  const openForm = (user: any | null) => setFormModal({ visible: true, user });
  const closeForm = () => setFormModal((f) => ({ ...f, visible: false }));
  const onFormChanged = (message?: string) => {
    if (message)
      Toast.show({ type: "success", text1: message, position: "bottom" });
    fetchStaff(page, perPage, stateFilter);
  };

  const renderCard = ({ item: u }: { item: any }) => {
    const active = !!u.is_active;
    const place = [u.city, u.state ? `(${String(u.state).toUpperCase()})` : ""]
      .filter(Boolean)
      .join(" ");
    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(u.name)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {u.name}
            </Text>
            <View style={styles.metaRow}>
              <Mail size={12} color={COLORS.textMuted} />
              <Text style={styles.metaText} numberOfLines={1}>
                {u.email}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.statusChip,
              {
                backgroundColor: active
                  ? "rgba(52,200,138,0.15)"
                  : "rgba(248,113,113,0.15)",
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: active ? COLORS.success : COLORS.danger },
              ]}
            >
              {active ? "Active" : "Inactive"}
            </Text>
          </View>
        </View>

        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <Phone size={13} color={COLORS.textMuted} />
            <Text style={styles.infoText}>{u.phone || "N/A"}</Text>
          </View>
          <View style={styles.infoItem}>
            <MapPin size={13} color={COLORS.textMuted} />
            <Text style={styles.infoText} numberOfLines={1}>
              {place || "—"}
            </Text>
          </View>
        </View>

        <View style={styles.cardBottom}>
          <View>
            <Text style={styles.smallLabel}>CREATED</Text>
            <Text style={styles.smallValue}>{fmtDate(u.created_at)}</Text>
          </View>
          <View style={{ alignItems: "center" }}>
            <Text style={styles.smallLabel}>APPROVED</Text>
            <Switch
              value={u.admin_approved === 1 || u.admin_approved === true}
              onValueChange={(v) => toggleApprove(u, v)}
              disabled={approvingId === u.id}
              trackColor={{ false: "#2A3836", true: COLORS.primary }}
              thumbColor="#FFFFFF"
              style={{ transform: [{ scale: 0.75 }] }} 
            />
          </View>
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => openForm(u)}
            >
              <Pencil size={16} color={COLORS.text} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.actionBtn,
                { backgroundColor: "rgba(248,113,113,0.15)" },
              ]}
              onPress={() => deleteStaff(u)}
            >
              <Trash2 size={16} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const header = (
    <>
      <LinearGradient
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
            <ChevronLeft size={20} color={COLORS.text} strokeWidth={2.5} />
          </TouchableOpacity>
          <View style={styles.dot} />
          <Text style={styles.eyebrow}>STAFFOO</Text>
        </View>
        <Text style={styles.heroTitle}>Staff Management</Text>
        <Text style={styles.heroSub}>
          Manage permissions and details for your team members.
        </Text>
      </LinearGradient>

      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search staff..."
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <View style={styles.toolbarRow}>
          <TouchableOpacity
            style={styles.perPageBtn}
            onPress={() => setPerPageOpen(true)}
          >
            <Text style={styles.perPageText}>{perPage} / page</Text>
            <ChevronDown size={14} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => openForm(null)}
          >
            <Plus size={16} color="#050807" strokeWidth={3} />
            <Text style={styles.addText}>Add Staff</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {STATES.map((s) => {
          const count = s.key === "all" ? allCount : stateCounts[s.key] || 0;
          const active = stateFilter === s.key;
          return (
            <TouchableOpacity
              key={s.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => {
                setPage(1);
                setStateFilter(s.key);
              }}
            >
              <Text style={[styles.chipText, active && { color: COLORS.text }]}>
                {s.label}
              </Text>
              <View
                style={[styles.chipCount, active && styles.chipCountActive]}
              >
                <Text
                  style={[styles.chipCountText, active && { color: "#050807" }]}
                >
                  {count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <Text style={styles.totalText}>Total: {total} records</Text>
    </>
  );

  const footer = loading ? null : (
    <View style={styles.pager}>
      <Text style={styles.showing}>
        {total
          ? `Showing ${(page - 1) * perPage + 1} to ${Math.min(
              page * perPage,
              total,
            )} of ${total} records`
          : ""}
      </Text>
      <View style={styles.pagerRow}>
        <TouchableOpacity
          style={[styles.pageBtn, page === 1 && { opacity: 0.4 }]}
          disabled={page === 1}
          onPress={() => setPage(page - 1)}
        >
          <ChevronLeft size={14} color={COLORS.text} />
          <Text style={styles.pageText}>Prev</Text>
        </TouchableOpacity>
        {pageList(page, lastPage).map((p, i) =>
          typeof p === "string" ? (
            <Text key={"e" + i} style={styles.ellipsis}>
              …
            </Text>
          ) : (
            <TouchableOpacity
              key={p}
              style={[styles.pageNum, p === page && styles.pageNumActive]}
              onPress={() => setPage(p)}
            >
              <Text
                style={[styles.pageText, p === page && { color: "#050807" }]}
              >
                {p}
              </Text>
            </TouchableOpacity>
          ),
        )}
        <TouchableOpacity
          style={[styles.pageBtn, page === lastPage && { opacity: 0.4 }]}
          disabled={page === lastPage}
          onPress={() => setPage(page + 1)}
        >
          <Text style={styles.pageText}>Next</Text>
          <ChevronRight size={14} color={COLORS.text} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <FlatList
        data={loading ? [] : shown}
        keyExtractor={(u) => String(u.id)}
        renderItem={renderCard}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              color={COLORS.lime}
              size="large"
              style={{ marginTop: 40 }}
            />
          ) : (
            <Text style={styles.empty}>No staff found.</Text>
          )
        }
        ListFooterComponent={footer}
      />

      {/* Add / Edit Staffoo staff — Personal Information → Documents → Verification Forms */}
      <AdminUserFormModal
        visible={formModal.visible}
        mode="staffoo"
        user={formModal.user}
        onClose={closeForm}
        onChanged={onFormChanged}
      />

      {/* Per page picker */}
      <Modal
        visible={perPageOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPerPageOpen(false)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setPerPageOpen(false)}
        >
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Items per page</Text>
            {PER_PAGE_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                style={[
                  styles.sheetRow,
                  n === perPage && { backgroundColor: COLORS.limeGlow },
                ]}
                onPress={() => {
                  setPerPageOpen(false);
                  if (n !== perPage) {
                    setPage(1);
                    setPerPage(n);
                  }
                }}
              >
                <Text
                  style={[
                    styles.sheetRowText,
                    n === perPage && { color: COLORS.lime },
                  ]}
                >
                  {n} / page
                </Text>
                {n === perPage ? <Check size={16} color={COLORS.lime} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingTop: 20 },
  hero: {
    borderRadius: 28,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  topRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 6,
  },
  eyebrow: {
    color: COLORS.lime,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: { color: COLORS.text, fontSize: 24, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 3 },

  toolbar: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 22,
    padding: 12,
    marginTop: 14,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 9,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    paddingVertical: 8,
    marginLeft: 5,
  },
  toolbarRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 7,
    gap: 10,
  },
  perPageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  perPageText: { color: COLORS.text, fontWeight: "700", fontSize: 12 },
  addBtn: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.lime,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 7,
  },
  addText: { color: "#050807", fontWeight: "800", fontSize: 13 },

  chipsRow: { gap: 8, paddingVertical: 14 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primaryLight,
  },
  chipText: { color: COLORS.textSecondary, fontWeight: "700", fontSize: 11 },
  chipCount: {
    minWidth: 20,
    paddingHorizontal: 6,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.cardElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  chipCountActive: { backgroundColor: COLORS.lime },
  chipCountText: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
  },
  totalText: { color: COLORS.textMuted, fontSize: 12, marginBottom: 10 },

  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 22,
    padding: 14,
    marginBottom: 10,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: COLORS.text, fontWeight: "800", fontSize: 12 },
  name: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 1 },
  metaText: { color: COLORS.textSecondary, fontSize: 11, flex: 1 },
  statusChip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 2 },
  statusText: { fontSize: 11, fontWeight: "800" },
  infoGrid: { flexDirection: "row", gap: 16, marginTop: 12 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  infoText: { color: COLORS.textSecondary, fontSize: 11, flex: 1 },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  smallLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  smallValue: { color: COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  actions: { flexDirection: "row", gap: 8 },
  actionBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 40,
    fontSize: 15,
  },

  pager: { marginTop: 8, alignItems: "center" },
  showing: { color: COLORS.textMuted, fontSize: 12, marginBottom: 10 },
  pagerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  pageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pageNum: {
    minWidth: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pageNumActive: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  pageText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },
  ellipsis: {
    color: COLORS.textMuted,
    fontWeight: "800",
    paddingHorizontal: 2,
  },

  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    backgroundColor: COLORS.cardElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
  },
  sheetTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 8,
  },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  sheetRowText: { color: COLORS.text, fontSize: 15 },
});
