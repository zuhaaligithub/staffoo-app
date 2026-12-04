import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
  useWindowDimensions,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import SafeModalView from "./SafeModalView";
import { Bell, ListChecks, X } from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";

// ─── Theme (same Staffoo palette as the rest of the admin screens) ──────────
const COLORS = {
  background: "#050807",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  lime: "#A6BE4E",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  danger: "#EF4444",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
};

const REFRESH_MS = 60000;

type Props = {
  userId?: number | string;
  navigation?: any;
};

type NotificationItem = {
  id: number;
  title?: string;
  message?: string;
  created_at?: string;
  read_at?: string | null;
};

// ─── Helpers ────────────────────────────────────────────────────────────────
const pad2 = (n: number) => String(n).padStart(2, "0");

// "2026-11-20T06:07:00.000000Z" -> "20/11/2026 11:07" (device local time)
const fmtDate = (iso?: string): string => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${pad2(d.getDate())}/${pad2(
    d.getMonth() + 1,
  )}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

// The unread response shape isn't known for sure, so read it defensively
const parseUnread = (
  json: any,
): { list: NotificationItem[]; count: number } => {
  const d = json?.data;
  const list: NotificationItem[] = Array.isArray(d)
    ? d
    : Array.isArray(d?.data)
    ? d.data
    : Array.isArray(d?.notifications)
    ? d.notifications
    : Array.isArray(json?.notifications)
    ? json.notifications
    : [];
  const rawCount =
    json?.unread_count ??
    json?.count ??
    d?.unread_count ??
    d?.count ??
    (typeof d === "number" ? d : undefined);
  const n = Number(rawCount);
  return { list, count: Number.isFinite(n) ? n : list.length };
};

const request = async (path: string, method = "GET", body?: any) => {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok && json?.success !== false, json };
};

// ─── Component ──────────────────────────────────────────────────────────────
export default function AdminHeaderActions({ userId, navigation }: Props) {
  const { width: winW } = useWindowDimensions();

  const [unreadCount, setUnreadCount] = useState(0);
  const [dropList, setDropList] = useState<NotificationItem[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [taskCount, setTaskCount] = useState(0);

  const [panel, setPanel] = useState<"none" | "notifications" | "tasks">(
    "none",
  );
  const [panelTop, setPanelTop] = useState(90);
  const [panelLoading, setPanelLoading] = useState(false);

  // Full notifications list (View all)
  const [allOpen, setAllOpen] = useState(false);
  const [allLoading, setAllLoading] = useState(false);
  const [allItems, setAllItems] = useState<NotificationItem[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const rowRef = useRef<View>(null);

  // ── Loaders ───────────────────────────────────────────────────────────────
  const loadUnread = useCallback(async () => {
    if (!userId) return;
    try {
      const r = await request(`notifications/unread/${userId}`);
      if (!r.ok) return;
      const { count } = parseUnread(r.json);
      setUnreadCount(count);
    } catch (e) {
      console.log("HEADER UNREAD ERROR:", e);
    }
  }, [userId]);

  const loadTasks = useCallback(async () => {
    try {
      const r = await request("admin/admin-tasks/pending-for-dashboard");
      if (!r.ok) return;
      const list = Array.isArray(r.json?.data?.tasks) ? r.json.data.tasks : [];
      setTasks(list);
      const n = Number(r.json?.data?.pending_count);
      setTaskCount(Number.isFinite(n) ? n : list.length);
    } catch (e) {
      console.log("HEADER TASKS ERROR:", e);
    }
  }, []);

  useEffect(() => {
    loadUnread();
    loadTasks();
    const t = setInterval(() => {
      loadUnread();
      loadTasks();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [loadUnread, loadTasks]);

  const loadPage = useCallback(
    async (p: number) => {
      if (!userId) return;
      setAllLoading(true);
      try {
        const r = await request(`notifications/user/${userId}?page=${p}`);
        if (r.ok) {
          const d = r.json?.data || {};
          setAllItems(Array.isArray(d.data) ? d.data : []);
          setPage(Number(d.current_page) || p);
          setLastPage(Number(d.last_page) || 1);
          setTotal(Number(d.total) || 0);
        }
      } catch (e) {
        console.log("HEADER ALL NOTIFICATIONS ERROR:", e);
      } finally {
        setAllLoading(false);
      }
    },
    [userId],
  );

  // ── Actions ───────────────────────────────────────────────────────────────
  const markAllRead = useCallback(async () => {
    if (!userId) return;
    try {
      const r = await request(
        `notifications/mark-all-read/${userId}`,
        "POST",
        {},
      );
      if (r.ok) {
        setUnreadCount(0);
        const now = new Date().toISOString();
        setAllItems((prev) =>
          prev.map((n) => (n.read_at ? n : { ...n, read_at: now })),
        );
      }
    } catch (e) {
      console.log("HEADER MARK READ ERROR:", e);
    }
  }, [userId]);

  const openPanel = (which: "notifications" | "tasks") => {
    // Anchor the dropdown just under the icons
    rowRef.current?.measureInWindow((_x, y, _w, h) => {
      setPanelTop(Math.round(y + h + 8));
    });
    setPanel(which);

    if (which === "notifications") {
      (async () => {
        setPanelLoading(true);
        // Show the latest notifications (page 1), then mark everything as read
        try {
          const r = await request(`notifications/user/${userId}?page=1`);
          const d = r.json?.data || {};
          setDropList(Array.isArray(d.data) ? d.data : []);
        } catch (e) {
          console.log("HEADER DROPDOWN ERROR:", e);
        }
        setPanelLoading(false);
        await markAllRead();
      })();
    } else {
      loadTasks();
    }
  };

  const closePanel = () => setPanel("none");

  const openAll = () => {
    closePanel();
    setAllOpen(true);
    loadPage(1);
  };

  const openAllTasks = () => {
    closePanel();
    navigation?.navigate?.("AdminTasks");
  };

  const panelWidth = Math.min(340, winW - 24);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <View ref={rowRef} collapsable={false} style={styles.row}>
        <TouchableOpacity
          style={styles.iconBtn}
          activeOpacity={0.8}
          onPress={() => openPanel("notifications")}
        >
          <Bell size={20} color={COLORS.textSecondary} />
          {unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {unreadCount > 99 ? "99+" : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          activeOpacity={0.8}
          onPress={() => openPanel("tasks")}
        >
          <ListChecks size={20} color={COLORS.textSecondary} />
          {taskCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {taskCount > 99 ? "99+" : taskCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Dropdown (notifications / pending tasks) */}
      <Modal
        visible={panel !== "none"}
        transparent
        animationType="fade"
        onRequestClose={closePanel}
      >
        <Pressable style={styles.backdrop} onPress={closePanel}>
          <Pressable
            style={[styles.panel, { top: panelTop, width: panelWidth }]}
            onPress={() => {}}
          >
            <GradientBox
              colors={[COLORS.heroBg2, COLORS.heroBg1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.panelHeader}
            >
              {panel === "tasks" ? (
                <ListChecks size={16} color={COLORS.primaryLight} />
              ) : (
                <Bell size={16} color={COLORS.primaryLight} />
              )}
              <Text style={styles.panelTitle}>
                {panel === "tasks" ? "Pending Tasks" : "Notifications"}
              </Text>
            </GradientBox>

            <ScrollView style={styles.panelBody} nestedScrollEnabled>
              {panel === "tasks" ? (
                tasks.length === 0 ? (
                  <Text style={styles.emptyText}>No pending tasks</Text>
                ) : (
                  tasks.map((t: any, i: number) => (
                    <TouchableOpacity
                      key={t?.id ?? i}
                      style={styles.item}
                      activeOpacity={0.8}
                      onPress={openAllTasks}
                    >
                      <View style={styles.dot} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {t?.title}
                        </Text>
                        {!!(t?.assigned_by?.name || t?.assigned_by_name) && (
                          <Text style={styles.itemSub} numberOfLines={1}>
                            Assigned by{" "}
                            {t?.assigned_by?.name || t?.assigned_by_name}
                          </Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  ))
                )
              ) : panelLoading ? (
                <ActivityIndicator
                  color={COLORS.lime}
                  style={{ marginVertical: 20 }}
                />
              ) : dropList.length === 0 ? (
                <Text style={styles.emptyText}>No notifications</Text>
              ) : (
                dropList.map((n, i) => (
                  <View
                    key={n?.id ?? i}
                    style={[
                      styles.noteItem,
                      i === dropList.length - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <Text style={styles.noteTitle} numberOfLines={1}>
                      {n.title}
                    </Text>
                    <Text style={styles.noteMsg} numberOfLines={2}>
                      {n.message}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.viewAll}
              activeOpacity={0.8}
              onPress={panel === "tasks" ? openAllTasks : openAll}
            >
              <Text style={styles.viewAllText}>
                {panel === "tasks" ? "View All Tasks" : "View All"}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Full notifications list */}
      <Modal
        visible={allOpen}
        animationType="slide"
        onRequestClose={() => setAllOpen(false)}
      >
        <SafeModalView style={styles.allContainer}>
          <View style={styles.allHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.allTitle}>Notifications</Text>
              <Text style={styles.allSub}>
                You have <Text style={styles.allSubNum}>{unreadCount}</Text>{" "}
                unread messages
              </Text>
            </View>
            <TouchableOpacity
              style={styles.markBtn}
              activeOpacity={0.8}
              onPress={markAllRead}
            >
              <Text style={styles.markBtnText}>Mark all as read</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.closeBtn}
              activeOpacity={0.8}
              onPress={() => setAllOpen(false)}
            >
              <X size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {allLoading ? (
              <ActivityIndicator
                color={COLORS.lime}
                style={{ marginVertical: 40 }}
              />
            ) : allItems.length === 0 ? (
              <Text style={styles.emptyText}>No notifications</Text>
            ) : (
              <View style={styles.allCard}>
                {allItems.map((n, i) => (
                  <View
                    key={n.id}
                    style={[
                      styles.allItem,
                      i === allItems.length - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <View style={styles.allItemTop}>
                      <Text style={styles.allItemTitle}>{n.title}</Text>
                      {!n.read_at && <View style={styles.unreadDot} />}
                    </View>
                    <Text style={styles.allItemMsg}>{n.message}</Text>
                    <Text style={styles.itemDate}>{fmtDate(n.created_at)}</Text>
                  </View>
                ))}
              </View>
            )}

            {!allLoading && allItems.length > 0 && (
              <View style={styles.pager}>
                <Text style={styles.pagerText}>
                  Showing page {page} of {lastPage} ({total} total)
                </Text>
                <View style={styles.pagerBtns}>
                  <TouchableOpacity
                    style={[styles.pagerBtn, page <= 1 && styles.pagerOff]}
                    disabled={page <= 1}
                    onPress={() => loadPage(page - 1)}
                  >
                    <Text style={styles.pagerBtnText}>Previous</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.pagerBtn,
                      page >= lastPage && styles.pagerOff,
                    ]}
                    disabled={page >= lastPage}
                    onPress={() => loadPage(page + 1)}
                  >
                    <Text style={[styles.pagerBtnText, { color: COLORS.lime }]}>
                      Next
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </SafeModalView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 14,
    height: 14,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 8, fontWeight: "800" },

  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  panel: {
    position: "absolute",
    right: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    elevation: 12,
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  panelTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  panelBody: { maxHeight: 380 },
  noteItem: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  noteTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  noteMsg: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primaryLight,
    marginTop: 6,
  },
  itemTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  itemSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  itemDate: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 24,
  },
  viewAll: {
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: COLORS.cardElevated,
  },
  viewAllText: { color: COLORS.lime, fontSize: 14, fontWeight: "800" },

  allContainer: { flex: 1, backgroundColor: COLORS.background },
  allHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  allTitle: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  allSub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  allSubNum: { color: COLORS.lime, fontWeight: "800" },
  markBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(8,127,114,0.40)",
    backgroundColor: "rgba(8,127,114,0.14)",
  },
  markBtnText: { color: COLORS.primaryLight, fontSize: 12, fontWeight: "700" },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  allCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  allItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  allItemTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  allItemTitle: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  allItemMsg: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.lime,
  },
  pager: { marginTop: 16, gap: 12 },
  pagerText: { color: COLORS.textMuted, fontSize: 12 },
  pagerBtns: { flexDirection: "row", gap: 10 },
  pagerBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  pagerOff: { opacity: 0.4 },
  pagerBtnText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
});
