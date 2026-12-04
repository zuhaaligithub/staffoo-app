import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  AppState,
  useWindowDimensions,
} from "react-native";
import {
  ArrowLeft,
  Plus,
  X,
  Pencil,
  Trash2,
  Eye,
  ChevronDown,
  Check,
  ClipboardList,
  MessageCircle,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import notifee, { AndroidImportance } from "@notifee/react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";
import GradientBox from "./GradientBox";

// ─── API paths (relative to BASE_URL/admin/) ───
const TASKS_PATH = "admin-tasks";
// Admins dropdown api is GET {BASE_URL}/admin (no extra path)
const ADMINS_PATH = "";
const LIST_QUERY = {
  to_me: "?box=assigned_to_me",
  by_me: "?box=assigned_by_me",
} as const;
// admin/admin-tasks/<id>/status  with payload {status: "pending" | "completed"}
const statusPath = (id: number) => `${TASKS_PATH}/${id}/status`;
// HTTP method isn't visible in the screenshot; these are tried in order
// (the next one is used only if the server answers 405 Method Not Allowed)
const STATUS_METHODS = ["PATCH", "POST", "PUT"];
// TODO: AsyncStorage key(s) where the logged-in user object is saved
const USER_STORAGE_KEYS = ["user", "userData", "authUser"];

// Shows a toast + a local notification that plays the device's default alert tune
const notifyAlert = async (title: string, body: string) => {
  try {
    await notifee.requestPermission();
    const channelId = await notifee.createChannel({
      id: "admin-tasks",
      name: "Admin Tasks",
      importance: AndroidImportance.HIGH,
      sound: "default",
    });
    await notifee.displayNotification({
      title,
      body,
      android: { channelId, sound: "default", pressAction: { id: "default" } },
      ios: {
        sound: "default",
        foregroundPresentationOptions: {
          alert: true,
          sound: true,
          banner: true,
          list: true,
        },
      },
    });
  } catch (e) {
    console.log("ALERT ERROR:", e);
  }
  Toast.show({ type: "info", text1: title, text2: body });
};

const COLORS = {
  background: "#050807",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryGlow: "rgba(8,127,114,0.22)",
  primaryBorder: "rgba(8,127,114,0.40)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  edit: "#6590D9",
  editBg: "rgba(101,144,217,0.15)",
  viewBg: "rgba(255,255,255,0.08)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type Person = {
  id: number;
  name: string;
  email: string;
  profile_image?: string | null;
};
type TaskComment = {
  id: number;
  comment: string;
  created_at: string;
  commented_by: Person | null;
};
type Task = {
  comments?: TaskComment[];
  id: number;
  title: string;
  description: string | null;
  status: string;
  created_at: string;
  completed_at?: string | null;
  assigned_by: Person | null;
  assigned_to: Person | null;
  comments_count?: number;
  has_new_comment?: boolean;
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// 20 Nov 2026, 10:07 am
const fmtDateTime = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  let h = d.getHours();
  const ampm = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${
    MONTHS[d.getMonth()]
  } ${d.getFullYear()}, ${h}:${m} ${ampm}`;
};

const statusStyle = (status: string) => {
  switch ((status || "").toLowerCase()) {
    case "completed":
      return { bg: "rgba(74,222,128,0.15)", fg: "#4ADE80" };
    case "in_progress":
      return { bg: "rgba(101,144,217,0.18)", fg: "#6590D9" };
    default:
      return { bg: "rgba(251,191,36,0.16)", fg: "#FBBF24" };
  }
};

export default function AdminTasksScreen({ navigation }: { navigation: any }) {
  const { height: winH } = useWindowDimensions();
  const dialogMaxH = Math.min(560, Math.round(winH * 0.62));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [admins, setAdmins] = useState<Person[]>([]);
  const [meId, setMeId] = useState<number | null>(null);
  const [tab, setTab] = useState<"to_me" | "by_me">("to_me");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "completed"
  >("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // assign / edit modal
  const [formMode, setFormMode] = useState<"assign" | "edit" | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // view / delete
  const [viewTask, setViewTask] = useState<Task | null>(null);
  const [detail, setDetail] = useState<Task | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [posting, setPosting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toMeNewCount, setToMeNewCount] = useState(0);
  const [byMeNewCount, setByMeNewCount] = useState(0);

  const countNew = (list: Task[]) =>
    list.filter((t) => !!t.has_new_comment).length;

  // ─── API helper (tries /admin/<path>, falls back to /<path> on 404) ───
  const api = async (method: string, path: string, body?: object | null) => {
    const token = await getAuthToken();
    const init: any = {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    };
    const url = path ? `${BASE_URL}/admin/${path}` : `${BASE_URL}/admin`;
    let res = await fetch(url, init);
    if (res.status === 404 && path) {
      res = await fetch(`${BASE_URL}/${path}`, init);
    }
    const json = await res.json().catch(() => null);
    return { ok: res.ok && json?.success !== false, json, status: res.status };
  };

  const loadMe = useCallback(async () => {
    for (const key of USER_STORAGE_KEYS) {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) continue;
        const u = JSON.parse(raw);
        const id = Number(u?.id ?? u?.user?.id);
        if (id) {
          setMeId(id);
          return;
        }
      } catch {}
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    try {
      setError(null);
      const r = await api("GET", `${TASKS_PATH}${LIST_QUERY[tab]}`);
      if (!r.ok) {
        setError(r.json?.message || "Failed to load tasks");
        return;
      }
      const list: Task[] = Array.isArray(r.json?.data) ? r.json.data : [];
      setTasks(list);

      // update badge for the active tab
      if (tab === "to_me") setToMeNewCount(countNew(list));
      else setByMeNewCount(countNew(list));

      if (list[0]) {
        const mine =
          tab === "to_me" ? list[0].assigned_to?.id : list[0].assigned_by?.id;
        if (mine) setMeId(mine);
      }
    } catch (e) {
      console.log("TASKS LIST ERROR:", e);
      setError("Failed to load tasks");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tab]);

  const fetchAdmins = useCallback(async () => {
    try {
      const r = await api("GET", ADMINS_PATH);
      if (r.ok && Array.isArray(r.json?.data)) setAdmins(r.json.data);
    } catch (e) {
      console.log("ADMINS LIST ERROR:", e);
    }
  }, []);

  useEffect(() => {
    loadMe();
    fetchTasks();
  }, [loadMe, fetchTasks]);

  useEffect(() => {
    const unsub = navigation.addListener("focus", fetchTasks);
    return unsub;
  }, [navigation, fetchTasks]);

  // ─── Live updates: poll every 15s and alert on new comments / new tasks ───
  const snapRef = useRef<Record<number, number> | null>(null);
  const viewIdRef = useRef<number | null>(null);

  useEffect(() => {
    viewIdRef.current = viewTask?.id ?? null;
  }, [viewTask]);

  useEffect(() => {
    const poll = async () => {
      if (AppState.currentState !== "active") return;
      try {
        const [toMe, byMe] = await Promise.all([
          api("GET", `${TASKS_PATH}${LIST_QUERY.to_me}`),
          api("GET", `${TASKS_PATH}${LIST_QUERY.by_me}`),
        ]);

        const toMeList: Task[] = Array.isArray(toMe.json?.data)
          ? toMe.json.data
          : [];
        const byMeList: Task[] = Array.isArray(byMe.json?.data)
          ? byMe.json.data
          : [];

        // ✅ counts go HERE (after lists exist)
        setToMeNewCount(countNew(toMeList));
        setByMeNewCount(countNew(byMeList));

        const prev = snapRef.current;
        const next: Record<number, number> = {};

        for (const t of [...toMeList, ...byMeList]) {
          const count = t.comments_count ?? 0;
          next[t.id] = count;
          if (prev && t.id in prev && count > prev[t.id] && t.has_new_comment) {
            if (viewIdRef.current === t.id) {
              fetchDetail(t.id, true);
            } else {
              notifyAlert("New comment", `New comment on "${t.title}"`);
            }
          }
        }

        if (prev) {
          for (const t of toMeList) {
            if (!(t.id in prev)) {
              notifyAlert("New task assigned", t.title);
            }
          }
        }

        snapRef.current = next;

        const cur = tab === "to_me" ? toMe : byMe;
        if (cur.ok && Array.isArray(cur.json?.data)) {
          setTasks(cur.json.data);
        }
      } catch (e) {
        console.log("POLL ERROR:", e);
      }
    };

    poll();
    const id = setInterval(poll, 15000);
    return () => clearInterval(id);
  }, [tab]);

  // Dropdown: everyone except the logged-in admin
  const assignable = admins.filter((a) => a.id !== meId);
  const selectedAdmin = admins.find((a) => a.id === assignedTo) || null;

  const openAssign = () => {
    setFormMode("assign");
    setEditing(null);
    setTitle("");
    setDescription("");
    setAssignedTo(null);
    fetchAdmins(); // fetched every time the modal opens
  };

  const openEdit = (t: Task) => {
    setViewTask(null);
    setFormMode("edit");
    setEditing(t);
    setTitle(t.title);
    setDescription(t.description || "");
    setAssignedTo(t.assigned_to?.id ?? null);
    fetchAdmins();
  };

  const closeForm = () => {
    if (saving) return;
    setFormMode(null);
    setPickerOpen(false);
  };

  const submitForm = async () => {
    if (!title.trim()) {
      Alert.alert("Title", "Please enter a title.");
      return;
    }
    if (!assignedTo) {
      Alert.alert("Assign To", "Please select an admin.");
      return;
    }
    const payload = {
      assigned_to: assignedTo,
      description: description.trim(),
      title: title.trim(),
    };
    try {
      setSaving(true);
      const r =
        formMode === "edit" && editing
          ? await api("PUT", `${TASKS_PATH}/${editing.id}`, payload)
          : await api("POST", TASKS_PATH, payload);
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Something went wrong.");
        return;
      }
      Toast.show({
        type: "success",
        text1:
          r.json?.message ||
          (formMode === "edit" ? "Task updated" : "Task assigned"),
      });
      setFormMode(null);
      await fetchTasks();
    } catch (e) {
      console.log("SAVE TASK ERROR:", e);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      // DELETE admin/admin-tasks/<id> — no payload
      const r = await api("DELETE", `${TASKS_PATH}/${deleteTarget.id}`, null);
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to delete task.");
        return;
      }
      Toast.show({ type: "success", text1: r.json?.message || "Task deleted" });
      setDeleteTarget(null);
      setViewTask(null);
      await fetchTasks();
    } catch (e) {
      console.log("DELETE TASK ERROR:", e);
      Alert.alert("Error", "Failed to delete task.");
    } finally {
      setDeleting(false);
    }
  };

  const fetchDetail = async (id: number, silent = false) => {
    try {
      if (!silent) setDetailLoading(true);
      const r = await api("GET", `${TASKS_PATH}/${id}`);
      if (r.ok && r.json?.data) setDetail(r.json.data);
    } catch (e) {
      console.log("TASK DETAIL ERROR:", e);
    } finally {
      setDetailLoading(false);
    }
  };

  const openView = (t: Task) => {
    setViewTask(t);
    setDetail(null);
    setCommentText("");
    fetchDetail(t.id);
  };

  const closeView = () => {
    setViewTask(null);
    setDetail(null);
    setCommentText("");
    fetchTasks(); // refresh comment counts / viewed flags
  };

  const postComment = async () => {
    const text = commentText.trim();
    if (!text || !viewTask) return;
    try {
      setPosting(true);
      const r = await api("POST", `${TASKS_PATH}/${viewTask.id}/comments`, {
        comment: text,
      });
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to add comment.");
        return;
      }
      Toast.show({
        type: "success",
        text1: r.json?.message || "Comment added.",
      });
      setCommentText("");
      await fetchDetail(viewTask.id, true);
    } catch (e) {
      console.log("POST COMMENT ERROR:", e);
      Alert.alert("Error", "Failed to add comment.");
    } finally {
      setPosting(false);
    }
  };

  const filtered = tasks.filter(
    (t) =>
      statusFilter === "all" || (t.status || "").toLowerCase() === statusFilter,
  );

  const toggleStatus = async (t: Task) => {
    const next =
      (t.status || "").toLowerCase() === "completed" ? "pending" : "completed";
    try {
      setUpdatingId(t.id);
      let r = await api(STATUS_METHODS[0], statusPath(t.id), { status: next });
      for (let i = 1; i < STATUS_METHODS.length && r.status === 405; i++) {
        r = await api(STATUS_METHODS[i], statusPath(t.id), { status: next });
      }
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to update task.");
        return;
      }
      Toast.show({
        type: "success",
        text1:
          r.json?.message ||
          (next === "completed" ? "Task completed" : "Task reopened"),
      });
      setViewTask(null);
      await fetchTasks();
    } catch (e) {
      console.log("TASK STATUS ERROR:", e);
      Alert.alert("Error", "Failed to update task.");
    } finally {
      setUpdatingId(null);
    }
  };

  const StatusBadge = ({ status }: { status: string }) => {
    const s = statusStyle(status);
    return (
      <View style={[styles.badge, { backgroundColor: s.bg }]}>
        <View style={[styles.badgeDot, { backgroundColor: s.fg }]} />
        <Text style={[styles.badgeText, { color: s.fg }]}>
          {String(status || "pending")
            .replace(/_/g, " ")
            .toUpperCase()}
        </Text>
      </View>
    );
  };

  const renderTask = (t: Task) => {
    const done = (t.status || "").toLowerCase() === "completed";
    const busy = updatingId === t.id;
    const s = statusStyle(t.status);

    return (
      <TouchableOpacity
        key={t.id}
        style={[styles.taskCard, !!t.has_new_comment && styles.taskCardNew]}
        activeOpacity={0.92}
        onPress={() => openView(t)}
      >
        {/* left accent bar by status */}
        <View style={[styles.taskAccent, { backgroundColor: s.fg }]} />

        <View style={styles.taskBody}>
          {/* top: title + status */}
          <View style={styles.taskTop}>
            <Text style={styles.taskTitle} numberOfLines={2}>
              {t.title}
            </Text>
            <View style={[styles.badge, { backgroundColor: s.bg }]}>
              <View style={[styles.badgeDot, { backgroundColor: s.fg }]} />
              <Text style={[styles.badgeText, { color: s.fg }]}>
                {String(t.status || "pending")
                  .replace(/_/g, " ")
                  .toUpperCase()}
              </Text>
            </View>
          </View>

          {/* description */}
          {!!t.description && (
            <Text style={styles.taskDesc} numberOfLines={2}>
              {t.description}
            </Text>
          )}

          {/* meta row: person + date + comments */}
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>
                {tab === "to_me" ? "From" : "To"}
              </Text>
              <Text style={styles.metaValue} numberOfLines={1}>
                {tab === "to_me"
                  ? t.assigned_by?.name || "-"
                  : t.assigned_to?.name || "-"}
              </Text>
            </View>
            <View style={styles.metaDivider} />
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>
                {done && t.completed_at ? "Done" : "Created"}
              </Text>
              <Text style={styles.metaValue} numberOfLines={1}>
                {done && t.completed_at
                  ? fmtDateTime(t.completed_at).split(",")[0]
                  : fmtDateTime(t.created_at).split(",")[0]}
              </Text>
            </View>
            <View style={styles.metaDivider} />
            <TouchableOpacity
              style={styles.commentChip}
              onPress={() => openView(t)}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MessageCircle size={13} color={COLORS.textMuted} />
              <Text style={styles.commentCount}>{t.comments_count ?? 0}</Text>
              {!!t.has_new_comment && <View style={styles.newDot} />}
            </TouchableOpacity>
          </View>

          {/* actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.viewBtn]}
              onPress={() => openView(t)}
            >
              <Eye size={15} color={COLORS.textSecondary} />
            </TouchableOpacity>

            {tab === "to_me" ? (
              <TouchableOpacity
                style={[
                  styles.statusBtn,
                  done ? styles.reopenBtn : styles.completeBtn,
                  busy && { opacity: 0.6 },
                ]}
                onPress={() => toggleStatus(t)}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color={COLORS.text} />
                ) : (
                  <Text style={styles.statusBtnText}>
                    {done ? "Reopen" : "Mark Complete"}
                  </Text>
                )}
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.editBtn]}
                  onPress={() => openEdit(t)}
                >
                  <Pencil size={15} color={COLORS.edit} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.deleteActionBtn]}
                  onPress={() => setDeleteTarget(t)}
                >
                  <Trash2 size={15} color={COLORS.danger} />
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchTasks();
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <GradientBox
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={COLORS.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle} numberOfLines={1}>
                Admin Tasks
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.assignBtn}
            onPress={openAssign}
            activeOpacity={0.85}
          >
            <Plus size={16} color={COLORS.text} />
            <Text style={styles.assignText}>Assign Task</Text>
          </TouchableOpacity>
        </GradientBox>

        {/* Tabs */}
        {/* Tabs */}
        <View style={styles.tabs}>
          {(
            [
              ["to_me", "Assigned To Me", toMeNewCount],
              ["by_me", "Assigned By Me", byMeNewCount],
            ] as const
          ).map(([key, label, count]) => (
            <TouchableOpacity
              key={key}
              style={[styles.tab, tab === key && styles.tabActive]}
              onPress={() => {
                if (tab !== key) {
                  setLoading(true);
                  setTab(key);
                }
              }}
              activeOpacity={0.85}
            >
              <View style={styles.tabInner}>
                <Text
                  style={[styles.tabText, tab === key && styles.tabTextActive]}
                >
                  {label}
                </Text>
                {count > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {count > 99 ? "99+" : count}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Status filter */}
        <View style={styles.filterWrap}>
          <TouchableOpacity
            style={styles.filterBtn}
            onPress={() => setFilterOpen((v) => !v)}
            activeOpacity={0.85}
          >
            <Text style={styles.filterText}>
              {statusFilter === "all"
                ? "All Statuses"
                : statusFilter === "pending"
                ? "Pending"
                : "Completed"}
            </Text>
            <ChevronDown size={16} color={COLORS.textSecondary} />
          </TouchableOpacity>
          {filterOpen && (
            <View style={styles.filterMenu}>
              {(
                [
                  ["all", "All Statuses"],
                  ["pending", "Pending"],
                  ["completed", "Completed"],
                ] as const
              ).map(([key, label]) => (
                <TouchableOpacity
                  key={key}
                  style={styles.option}
                  onPress={() => {
                    setStatusFilter(key);
                    setFilterOpen(false);
                  }}
                >
                  <Text style={styles.optionText}>{label}</Text>
                  {statusFilter === key && (
                    <Check size={16} color={COLORS.primaryLight} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.centerText}>Loading tasks...</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                fetchTasks();
              }}
            >
              <Text style={styles.primaryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.center}>
            <ClipboardList size={28} color={COLORS.primaryLight} />
            <Text style={styles.centerText}>No tasks found.</Text>
          </View>
        ) : (
          <View style={styles.list}>{filtered.map(renderTask)}</View>
        )}
      </ScrollView>

      {/* ─── Assign / Edit modal ─── */}
      <Modal
        visible={!!formMode}
        transparent
        animationType="fade"
        onRequestClose={closeForm}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.dialog}>
            <DialogHeader
              title={formMode === "edit" ? "Edit Task" : "Assign New Task"}
              onClose={closeForm}
            />
            <ScrollView
              style={{ maxHeight: dialogMaxH }}
              contentContainerStyle={styles.dialogBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.inputLabel}>Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Review pending contractor documents"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <Text style={[styles.inputLabel, { marginTop: 16 }]}>
                Description (optional)
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Add any extra details"
                placeholderTextColor={COLORS.textMuted}
                style={[styles.input, styles.textArea]}
                multiline
                textAlignVertical="top"
              />

              <Text style={[styles.inputLabel, { marginTop: 16 }]}>
                Assign To
              </Text>
              <TouchableOpacity
                style={styles.select}
                onPress={() => setPickerOpen((v) => !v)}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.selectText,
                    !selectedAdmin && { color: COLORS.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {selectedAdmin
                    ? `${selectedAdmin.name} (${selectedAdmin.email})`
                    : "Select an admin..."}
                </Text>
                <ChevronDown size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>

              {pickerOpen && (
                <View style={styles.options}>
                  {assignable.length === 0 ? (
                    <Text style={styles.noOptions}>No admins available</Text>
                  ) : (
                    assignable.map((a) => (
                      <TouchableOpacity
                        key={a.id}
                        style={styles.option}
                        onPress={() => {
                          setAssignedTo(a.id);
                          setPickerOpen(false);
                        }}
                      >
                        <Text style={styles.optionText} numberOfLines={1}>
                          {a.name} ({a.email})
                        </Text>
                        {assignedTo === a.id && (
                          <Check size={16} color={COLORS.primaryLight} />
                        )}
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              )}

              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={closeForm}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
                  onPress={submitForm}
                  disabled={saving}
                  activeOpacity={0.85}
                >
                  {saving ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={styles.primaryText}>
                      {formMode === "edit" ? "Save Changes" : "Assign Task"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Task details modal ─── */}
      <Modal
        visible={!!viewTask}
        transparent
        animationType="fade"
        onRequestClose={closeView}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.dialog}>
            <DialogHeader title="Task Details" onClose={closeView} />
            {viewTask && (
              <ScrollView
                style={{ maxHeight: dialogMaxH }}
                contentContainerStyle={styles.dialogBody}
                keyboardShouldPersistTaps="handled"
              >
                <Detail label="Title" value={viewTask.title} />
                <Detail
                  label="Description"
                  value={viewTask.description || "-"}
                />
                <Detail
                  label="Assigned By"
                  value={viewTask.assigned_by?.name || "-"}
                />
                <Detail
                  label="Assigned To"
                  value={viewTask.assigned_to?.name || "-"}
                />
                <Text style={styles.detailLabel}>STATUS</Text>
                <View style={{ alignSelf: "flex-start", marginBottom: 14 }}>
                  <StatusBadge status={viewTask.status} />
                </View>
                <Detail
                  label="Created"
                  value={fmtDateTime(viewTask.created_at)}
                />

                {/* Comments */}
                <View style={styles.commentsBox}>
                  <Text style={styles.commentsTitle}>
                    Comments (
                    {detail?.comments?.length ?? viewTask.comments_count ?? 0})
                  </Text>
                  {detailLoading ? (
                    <ActivityIndicator
                      style={{ marginVertical: 16 }}
                      color={COLORS.primary}
                    />
                  ) : !detail?.comments || detail.comments.length === 0 ? (
                    <Text style={styles.noComments}>No comments yet.</Text>
                  ) : (
                    detail.comments.map((c) => {
                      const mine = !!meId && c.commented_by?.id === meId;
                      return (
                        <View
                          key={c.id}
                          style={[
                            styles.commentBubble,
                            mine && styles.commentMine,
                          ]}
                        >
                          <View style={styles.commentHead}>
                            <Text style={styles.commentName} numberOfLines={1}>
                              {c.commented_by?.name || "-"}
                              {mine ? " (You)" : ""}
                            </Text>
                            <Text style={styles.commentTime}>
                              {fmtDateTime(c.created_at)}
                            </Text>
                          </View>
                          <Text style={styles.commentText}>{c.comment}</Text>
                        </View>
                      );
                    })
                  )}
                </View>

                <View style={styles.commentInputRow}>
                  <TextInput
                    value={commentText}
                    onChangeText={setCommentText}
                    placeholder="Write a comment..."
                    placeholderTextColor={COLORS.textMuted}
                    style={[styles.input, styles.commentInput]}
                    multiline
                    textAlignVertical="top"
                  />
                  <TouchableOpacity
                    style={[
                      styles.postBtn,
                      (!commentText.trim() || posting) && { opacity: 0.5 },
                    ]}
                    onPress={postComment}
                    disabled={!commentText.trim() || posting}
                    activeOpacity={0.85}
                  >
                    {posting ? (
                      <ActivityIndicator size="small" color={COLORS.text} />
                    ) : (
                      <Text style={styles.primaryText}>Post</Text>
                    )}
                  </TouchableOpacity>
                </View>

                {tab === "by_me" ? (
                  <View style={styles.dialogButtons}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => openEdit(viewTask)}
                    >
                      <Text style={styles.cancelText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => setDeleteTarget(viewTask)}
                    >
                      <Text style={styles.primaryText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.dialogButtons}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={closeView}
                    >
                      <Text style={styles.cancelText}>Close</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        updatingId === viewTask.id && { opacity: 0.6 },
                      ]}
                      onPress={() => toggleStatus(viewTask)}
                      disabled={updatingId === viewTask.id}
                    >
                      <Text style={styles.primaryText}>
                        {(viewTask.status || "").toLowerCase() === "completed"
                          ? "Reopen"
                          : "Mark Complete"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ─── Delete confirm ─── */}
      <Modal
        visible={!!deleteTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setDeleteTarget(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <DialogHeader
              title="Delete Task?"
              onClose={() => !deleting && setDeleteTarget(null)}
            />
            <View style={styles.dialogBody}>
              <Text style={styles.deleteMessage}>
                Are you sure you want to delete {deleteTarget?.title}? This
                cannot be undone.
              </Text>
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
                  onPress={confirmDelete}
                  disabled={deleting}
                >
                  {deleting ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={styles.primaryText}>Delete</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const Detail = ({ label, value }: { label: string; value: string }) => (
  <View style={{ marginBottom: 14 }}>
    <Text style={styles.detailLabel}>{label.toUpperCase()}</Text>
    <Text style={styles.detailValue}>{value}</Text>
  </View>
);

const DialogHeader = ({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) => (
  <GradientBox
    colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={styles.dialogHeader}
  >
    <Text style={styles.dialogTitle}>{title}</Text>
    <TouchableOpacity
      style={styles.dialogClose}
      onPress={onClose}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <X size={16} color={COLORS.text} />
    </TouchableOpacity>
  </GradientBox>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 40 },
  hero: {
    marginHorizontal: 12,
    marginTop: Platform.OS === "android" ? 25 : 8,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTop: { flexDirection: "row", alignItems: "center" },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  assignBtn: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  assignText: { color: COLORS.text, fontWeight: "800", fontSize: 13.5 },

  tabs: {
    flexDirection: "row",
    marginHorizontal: 12,
    marginTop: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12 },
  tabActive: { borderBottomWidth: 2, borderBottomColor: COLORS.primaryLight },
  tabText: { color: COLORS.textMuted, fontSize: 14, fontWeight: "700" },
  tabTextActive: { color: COLORS.primaryLight },
  filterWrap: { marginHorizontal: 12, marginTop: 12, zIndex: 5 },
  filterBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  filterText: { color: COLORS.text, fontSize: 13.5, fontWeight: "600" },
  filterMenu: {
    marginTop: 6,
    width: 200,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },

  commentRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    marginTop: 8,
  },

  commentsBox: {
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  commentsTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 10,
  },
  noComments: { color: COLORS.textMuted, fontSize: 13.5, marginBottom: 6 },
  commentBubble: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 12,
    marginBottom: 8,
  },
  commentMine: {
    backgroundColor: COLORS.primaryGlow,
    borderColor: COLORS.primaryBorder,
  },
  commentHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
  },
  commentName: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: "800" },
  commentTime: { color: COLORS.textMuted, fontSize: 11 },
  commentText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  commentInputRow: { marginTop: 10, gap: 10 },
  commentInput: { minHeight: 70 },
  postBtn: {
    alignSelf: "flex-end",
    paddingHorizontal: 22,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  taskMeta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 8 },
  taskDate: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },

  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 70,
  },
  centerText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: "600",
  },
  errorText: {
    color: COLORS.danger,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.85)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  dialogTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800", flex: 1 },
  dialogClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogBody: { padding: 18 },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "800",
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14.5,
  },
  textArea: { minHeight: 90 },
  select: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  selectText: { flex: 1, color: COLORS.text, fontSize: 14.5 },
  options: {
    marginTop: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    overflow: "hidden",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.cardBorder,
  },
  optionText: { flex: 1, color: COLORS.text, fontSize: 14 },
  noOptions: { color: COLORS.textMuted, padding: 14, fontSize: 13.5 },

  detailLabel: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  detailValue: { color: COLORS.text, fontSize: 15 },
  deleteMessage: {
    color: COLORS.textSecondary,
    fontSize: 14.5,
    lineHeight: 22,
  },
  dialogButtons: { flexDirection: "row", gap: 12, marginTop: 22 },
  cancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  cancelText: { color: COLORS.primaryLight, fontWeight: "800", fontSize: 14 },
  primaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  deleteBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#C93B32",
  },
  primaryText: { color: COLORS.text, fontWeight: "800", fontSize: 14 },
  list: {
    paddingHorizontal: 12,
    marginTop: 12,
    gap: 12,
  },
  taskCard: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    // subtle depth
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  taskAccent: {
    width: 4,
  },
  taskBody: {
    flex: 1,
    padding: 14,
    paddingLeft: 12,
  },
  taskTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  taskTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15.5,
    fontWeight: "700",
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  taskDesc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.cardBorder,
    gap: 8,
  },
  metaItem: {
    flex: 1,
    minWidth: 0,
  },
  metaLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  metaValue: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  metaDivider: {
    width: 1,
    height: 22,
    backgroundColor: COLORS.cardBorder,
  },
  commentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  commentCount: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    fontWeight: "700",
  },
  newDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primaryLight,
    marginLeft: 2,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 12,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  viewBtn: {
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  editBtn: {
    backgroundColor: COLORS.editBg,
  },
  deleteActionBtn: {
    backgroundColor: COLORS.dangerBg,
  },
  statusBtn: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  completeBtn: {
    backgroundColor: COLORS.primary,
  },
  reopenBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  statusBtnText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "800",
  },
  tabInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: "#E8A33D",
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadgeText: {
    color: "#1A1205",
    fontSize: 10,
    fontWeight: "800",
  },
  taskCardNew: {
    backgroundColor: "rgba(251, 191, 36, 0.14)", // light yellow
    borderColor: "rgba(251, 191, 36, 0.45)",
  },
});
