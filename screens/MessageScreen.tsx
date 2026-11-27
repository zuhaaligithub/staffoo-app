import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Platform,
  Modal,
} from "react-native";
import {
  ChevronLeft,
  Plus,
  Search,
  X,
  User as UserIcon,
  Building2,
  Handshake,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";

import {
  CHAT_POLL_MS,
  usePolling,
  playIncomingSound,
  useTypingUsers,
  isMessageRead,
  isSentByMe,
} from "./utils/chatRealtime";
import MessageTicks, { tickStatus } from "./utils/MessageTicks";
import ChatTypingDots from "./utils/ChatTypingDots";
import { BASE_URL, getAuthToken, getConversations } from "../services/authApi";

// ─── Theme Palette (Teal & Lime Dark Modern) ─────────────────────────────────
const COLORS = {
  background: "#070B0A",
  surface: "#0F1614",
  card: "#141E1C",
  cardBorder: "rgba(8, 127, 114, 0.22)",

  // Brand Colors
  teal: "#087F72",
  tealDark: "#055950",
  tealGlow: "rgba(8, 127, 114, 0.25)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166, 190, 78, 0.20)",

  // Neutral High Contrast Text
  text: "#FFFFFF",
  textSecondary: "#A3B8B4",
  textMuted: "#607571",

  // Functional Colors
  success: "#34C88A",
  danger: "#FF5252",
  dangerBg: "rgba(255, 82, 82, 0.12)",
  warning: "#FFB300",
  warningBg: "rgba(255, 179, 0, 0.12)",
};

const ON_PRIMARY = "#FFFFFF";
const ON_LIME = "#070B0A";
const RAISED_BG = "rgba(255, 255, 255, 0.04)";
const RAISED_BORDER = "rgba(255, 255, 255, 0.10)";

const ACCENT_TEAL = COLORS.teal;
const ACCENT_LIME = COLORS.lime;
const BORDER_COLOR = COLORS.cardBorder;

type ChatUser = {
  id: string | number;
  name: string;
  avatar?: any;
  lastMessage?: string;
  timeRaw?: string | number;
  unread?: number;
  online?: boolean;
  seen?: boolean;
  typing?: boolean;
  lastRead?: boolean;
};

type Props = { navigation: any };

// ─── Admin "Support & Chat" types ────────────────────────────────────────────
type AdminTab = "staff" | "client" | "partner";
type DirKind = "staffoo_staff" | "partner_staff" | "client" | "partner";
type StatusFilter = "active" | "inactive";
type StaffSubFilter = "all" | "staffoo" | "partners";

type DirUser = {
  id: string | number;
  name: string;
  email?: string;
  isActive: boolean;
  online: boolean;
  kind: DirKind;
  avatar?: any;
  parentId?: string | number | null; // contractor id (user_id) for partner staff
  parentName?: string;
};

type AdminChat = ChatUser & {
  kind: DirKind;
  email?: string;
  isActive: boolean;
  parentName?: string;
};

const ADMIN_TABS: { key: AdminTab; label: string; Icon: any }[] = [
  { key: "staff", label: "Staff", Icon: UserIcon },
  { key: "client", label: "Client", Icon: Building2 },
  { key: "partner", label: "Resource Partner", Icon: Handshake },
];

const kindToTab = (k: DirKind): AdminTab =>
  k === "client" ? "client" : k === "partner" ? "partner" : "staff";

const kindLabel = (k: DirKind, parentName?: string) =>
  k === "staffoo_staff"
    ? "Staffoo Staff"
    : k === "partner_staff"
    ? parentName
      ? `Contractor Staff – ${parentName}`
      : "Contractor Staff"
    : k === "client"
    ? "Client"
    : "Resource Partner";

// get-staff / get-customers are paginated ({data:{data:[]}}),
// get-contractors is a plain array ({data:[]}) — handle both.
const extractList = (json: any): any[] => {
  const d = json?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(json?.guards)) return json.guards;
  if (Array.isArray(json)) return json;
  return [];
};

// user_type "staff" + user_id 1 (admin) => Staffoo staff
// user_type "staff" + any other user_id (e.g. 129 = contractor id) => contractor staff
const staffKind = (u: any): DirKind =>
  String(u?.user_id) === "1" ? "staffoo_staff" : "partner_staff";

const toDirUser = (u: any, kind: DirKind): DirUser => ({
  parentId: kind === "partner_staff" ? u?.user_id ?? null : null,
  id: u?.id,
  name: u?.name || u?.full_name || u?.email || "User",
  email: u?.email || "",
  isActive: u?.is_active === true || u?.is_active === 1 || u?.is_active === "1",
  online: !!u?.is_online,
  kind,
  avatar: u?.profile_image ? { uri: u.profile_image } : undefined,
});

const isTypingItem = (item: any, user: any) =>
  item?.is_typing === true || item?.typing === true || user?.is_typing === true;

const LIST_QS = "per_page=1000&limit=1000";

const formatMessageRuntime = (value?: string | number | Date) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";

  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;

  if (isToday) return hm; // e.g. 11:44
  if (isYesterday) return "Yesterday";
  return d.toLocaleDateString();
};

export default function MessageScreen({ navigation }: Props) {
  const [chats, setChats] = useState<ChatUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);

  // ── Admin-only state ──
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>("staff");
  const [directory, setDirectory] = useState<DirUser[]>([]);
  const [adminChats, setAdminChats] = useState<AdminChat[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [staffSub, setStaffSub] = useState<StaffSubFilter>("all");
  const directoryRef = useRef<DirUser[]>([]);
  const prevUnreadRef = useRef<number | null>(null);
  const typingUsers = useTypingUsers();
  const isTypingChat = (c: ChatUser) =>
    !!c.typing || typingUsers.has(String(c.id));

  // ding when the total unread count goes up between refreshes
  const notifyIfNew = (list: { unread?: number }[]) => {
    const total = list.reduce((n, c) => n + Number(c.unread || 0), 0);
    if (prevUnreadRef.current !== null && total > prevUnreadRef.current) {
      playIncomingSound();
    }
    prevUnreadRef.current = total;
  };

  const authedGet = async (path: string) => {
    const token = await getAuthToken();
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    return res.json();
  };

  // Detect admin from the cached user
  useEffect(() => {
    (async () => {
      try {
        const cached = await AsyncStorage.getItem("user");
        const u = cached ? JSON.parse(cached) : null;
        setIsAdminUser(String(u?.user_type || "").toLowerCase() === "admin");
      } catch (e) {}
    })();
  }, []);

  // Admin: load the 4 user lists
  const fetchDirectory = async () => {
    const [staffRes, partnerStaffRes, clientRes, partnerRes] =
      await Promise.allSettled([
        authedGet(`/admin/get-staff?${LIST_QS}`),
        // get-contractor-staff/1 — falls back to non-/admin path if needed
        authedGet(`/get-contractor-staff/1?${LIST_QS}`).then((j) =>
          j?.success === false || j?.code === 404
            ? authedGet(`/get-contractor-staff/1?${LIST_QS}`)
            : j,
        ),
        authedGet(`/admin/get-customers?${LIST_QS}`),
        authedGet(`/admin/get-contractors?${LIST_QS}`),
      ]);

    const val = (r: PromiseSettledResult<any>) =>
      r.status === "fulfilled" ? extractList(r.value) : [];

    const partners = val(partnerRes).map((u) => toDirUser(u, "partner"));
    const partnerNameById = new Map(
      partners.map((p) => [String(p.id), p.name]),
    );

    // get-staff and get-contractor-staff both hold user_type "staff";
    // user_id decides Staffoo staff (1) vs contractor staff (contractor id)
    const staffRows = [...val(staffRes), ...val(partnerStaffRes)]
      .filter((u) => !u?.user_type || String(u.user_type) === "staff")
      .map((u) => {
        const d = toDirUser(u, staffKind(u));
        if (d.kind === "partner_staff") {
          d.parentName = partnerNameById.get(String(u?.user_id)) || "";
        }
        return d;
      });

    const all: DirUser[] = [
      ...staffRows,
      ...val(clientRes).map((u) => toDirUser(u, "client")),
      ...partners,
    ];

    // de-dupe by id (first list wins)
    const seen = new Set<string>();
    const unique = all.filter((u) => {
      const k = String(u.id);
      if (!u.id || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    directoryRef.current = unique;
    setDirectory(unique);
  };

  const fetchChats = async (silent: boolean = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await getConversations();
      const rawConvs = res?.data?.data || res?.data || res || [];
      const convs = Array.isArray(rawConvs)
        ? rawConvs
        : Array.isArray(rawConvs.data)
        ? rawConvs.data
        : [];

      // ── Admin: group every conversation into Staff / Client / Partner ──
      const cachedUser = await AsyncStorage.getItem("user");
      const me = cachedUser ? JSON.parse(cachedUser) : null;
      if (String(me?.user_type || "").toLowerCase() === "admin") {
        // make sure the directory is available for classification
        if (directoryRef.current.length === 0) await fetchDirectory();
        const dirMap = new Map(
          directoryRef.current.map((d) => [String(d.id), d]),
        );

        const grouped: AdminChat[] = convs
          .map((item: any) => {
            const user =
              item.user || item.receiver || item.sender || item.admin || {};
            const uid = user?.id ?? item?.id;
            const type = String(user?.user_type || "").toLowerCase();
            if (type === "admin") return null;

            const dirUser = dirMap.get(String(uid));
            let kind: DirKind | undefined = dirUser?.kind;
            if (!kind) {
              if (type === "customer") kind = "client";
              else if (type === "contractor") kind = "partner";
              else if (type === "staff") kind = staffKind(user);
            }
            if (!kind) return null;

            return {
              id: uid,
              name: dirUser?.name || user?.name || user?.full_name || "User",
              avatar: dirUser?.avatar,
              lastMessage: getMessageText(item) || "No messages yet",
              timeRaw: getMessageTimestamp(item),
              unread: getChatUnreadCount(item),
              online: dirUser?.online ?? user?.is_online ?? false,
              seen: isSentByMe(getLatestMessageItem(item), me),
              lastRead: isMessageRead(getLatestMessageItem(item)),
              typing: isTypingItem(item, user),
              kind,
              parentName: dirUser?.parentName,
              email: dirUser?.email || user?.email || "",
              isActive: dirUser?.isActive ?? user?.is_active === true,
            } as AdminChat;
          })
          .filter(Boolean) as AdminChat[];

        notifyIfNew(grouped);
        setAdminChats(grouped);
        return;
      }

      const formatted: ChatUser[] = convs
        .map((item: any) => {
          const user =
            item.user || item.receiver || item.sender || item.admin || {};

          const isAdmin =
            user?.user_type === "admin" ||
            user?.email?.toLowerCase().includes("admin") ||
            user?.name?.toLowerCase().includes("admin") ||
            item?.is_admin === true;

          if (!isAdmin) return null;

          return {
            id: user?.id ?? item?.id,
            name: user?.name || user?.full_name || "Admin",
            avatar: user?.avatar ? { uri: user.avatar } : undefined,
            lastMessage: getMessageText(item) || "No messages yet",
            timeRaw: getMessageTimestamp(item),
            unread: getChatUnreadCount(item),
            online: user?.is_online || false,
            seen: isSentByMe(getLatestMessageItem(item), me),
            lastRead: isMessageRead(getLatestMessageItem(item)),
            typing: isTypingItem(item, user),
          };
        })
        .filter(Boolean);

      notifyIfNew(formatted);
      setChats(formatted);
    } catch (err: any) {
      console.error("Failed to fetch conversations:", err);
      setChats([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFabPress = async () => {
    try {
      setAdminLoading(true);

      const token = await AsyncStorage.getItem("@auth_token");

      const response = await fetch(`${BASE_URL}/admin/support-admin`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const json = await response.json();

      if (json.success) {
        setAdmins(json.data || []);
        setShowAdminModal(true);
      } else {
        Toast.show({
          type: "error",
          text1: "Unable to load admins",
        });
      }
    } catch (e) {
      Toast.show({
        type: "error",
        text1: "Something went wrong",
      });
    } finally {
      setAdminLoading(false);
    }
  };

  const getLatestMessageItem = (item: any) => {
    if (!item) return null;
    if (item.last_message) return item.last_message;
    if (item.message) return item.message;
    return item;
  };

  const getMessageText = (item: any) => {
    const last = getLatestMessageItem(item);
    if (!last) return "";
    return last.message || last.text || last.body || "";
  };

  const getMessageTimestamp = (item: any) => {
    const last = getLatestMessageItem(item);
    return last?.created_at || item?.created_at || "";
  };

  const getChatUnreadCount = (item: any) =>
    item?.unread_count || item?.unread || 0;

  useEffect(() => {
    fetchChats();
  }, []);

  // Refresh the conversation list every 10s while this screen is focused
  usePolling(
    async () => {
      if (navigation.isFocused && !navigation.isFocused()) return;
      await fetchChats(true);
    },
    CHAT_POLL_MS,
    true,
  );

  // admin flag arrives async -> load lists once we know
  useEffect(() => {
    if (isAdminUser) {
      fetchDirectory().then(() => fetchChats());
    }
  }, [isAdminUser]);

  useEffect(() => {
    const unsub = navigation.addListener("focus", () => fetchChats());
    return unsub;
  }, [navigation]);

  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    if (isAdminUser) await fetchDirectory();
    await fetchChats();
    setRefreshing(false);
  };

  // ── Admin derived data ──
  const tabChats = adminChats.filter(
    (c) =>
      kindToTab(c.kind) === adminTab &&
      c.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const tabUnread = (t: AdminTab) =>
    adminChats
      .filter((c) => kindToTab(c.kind) === t)
      .reduce((sum, c) => sum + Number(c.unread || 0), 0);

  const tabDirectory = directory.filter((d) => kindToTab(d.kind) === adminTab);
  const activeCount = tabDirectory.filter((d) => d.isActive).length;
  const inactiveCount = tabDirectory.length - activeCount;

  const pickerUsers = tabDirectory.filter((d) => {
    if (statusFilter === "active" ? !d.isActive : d.isActive) return false;
    if (adminTab === "staff") {
      if (staffSub === "staffoo" && d.kind !== "staffoo_staff") return false;
      if (staffSub === "partners" && d.kind !== "partner_staff") return false;
    }
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      d.name.toLowerCase().includes(q) ||
      (d.email || "").toLowerCase().includes(q)
    );
  });

  const openChatWith = (
    id: string | number,
    name: string,
    online?: boolean,
  ) => {
    setPickerOpen(false);
    setPickerSearch("");
    navigation.navigate("MessageDetail", { chatId: id, name, online });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.navigate("Profile")}
          style={styles.headerIconBtn}
        >
          <ChevronLeft size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>
          {"Support & Chat"}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Admin tabs: Staff / Client / Resource Partner */}
      {isAdminUser && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabBarScroll}
          contentContainerStyle={styles.tabBar}
        >
          {ADMIN_TABS.map(({ key, label, Icon }) => {
            const active = adminTab === key;
            const badge = tabUnread(key);
            return (
              <TouchableOpacity
                key={key}
                activeOpacity={0.85}
                onPress={() => {
                  setAdminTab(key);
                  setSearchQuery("");
                  setStaffSub("all");
                }}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
              >
                <Icon
                  size={15}
                  color={active ? ON_PRIMARY : COLORS.textSecondary}
                />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {label}
                </Text>
                {badge > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{badge}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Search
          size={18}
          color={COLORS.textMuted}
          style={{ marginRight: 10 }}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search conversations..."
          placeholderTextColor={COLORS.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={ACCENT_TEAL}
          />
        }
      >
        {isAdminUser ? (
          loading && adminChats.length === 0 ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={ACCENT_TEAL} />
              <Text style={styles.loadingText}>Loading Conversations...</Text>
            </View>
          ) : tabChats.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.emptyText}>
                {searchQuery
                  ? "No matching conversations found"
                  : "No conversations yet"}
              </Text>
            </View>
          ) : (
            tabChats.map((chat) => (
              <TouchableOpacity
                key={chat.id}
                activeOpacity={0.85}
                onPress={() => openChatWith(chat.id, chat.name, chat.online)}
              >
                <View style={styles.chatItem}>
                  <View style={styles.chatItems}>
                    <View style={styles.avatarContainer}>
                      {chat.avatar ? (
                        <Image source={chat.avatar} style={styles.avatar} />
                      ) : (
                        <View style={styles.avatarInitial}>
                          <Text style={styles.avatarInitialText}>
                            {chat.name?.charAt(0)?.toUpperCase() || "U"}
                          </Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.onlineDot,
                          !chat.isActive && styles.offlineDot,
                        ]}
                      />
                    </View>

                    <View style={styles.chatInfo}>
                      <Text style={styles.chatName} numberOfLines={1}>
                        {chat.name}
                      </Text>
                      <View style={styles.tagRow}>
                        <Text
                          style={[
                            styles.tag,
                            chat.isActive
                              ? styles.tagActive
                              : styles.tagInactive,
                          ]}
                        >
                          {chat.isActive ? "Active" : "Inactive"}
                        </Text>
                        <Text
                          style={[
                            styles.tag,
                            chat.kind === "partner_staff"
                              ? styles.tagPartner
                              : styles.tagStaffoo,
                          ]}
                        >
                          {kindLabel(chat.kind, chat.parentName)}
                        </Text>
                      </View>
                      <View style={styles.lastRow}>
                        {chat.seen && !isTypingChat(chat) && (
                          <View style={{ marginRight: 4 }}>
                            <MessageTicks
                              status={tickStatus(
                                !!chat.lastRead,
                                !!chat.online,
                              )}
                              size={14}
                            />
                          </View>
                        )}
                        {isTypingChat(chat) ? (
                          <ChatTypingDots color={ACCENT_LIME} />
                        ) : (
                          <Text
                            style={[styles.lastMessage, styles.lastMessageFlex]}
                            numberOfLines={1}
                          >
                            {chat.lastMessage || "No messages yet"}
                          </Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.rightColumn}>
                      <Text style={styles.timeText}>
                        {formatMessageRuntime(chat.timeRaw)}
                      </Text>
                      {Number(chat.unread) > 0 && (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadCount}>
                            {String(chat.unread)}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )
        ) : loading && chats.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={ACCENT_TEAL} />
            <Text style={styles.loadingText}>Loading Conversations...</Text>
          </View>
        ) : filteredChats.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.emptyText}>
              {searchQuery
                ? "No matching conversations found"
                : "No conversations yet"}
            </Text>
          </View>
        ) : (
          filteredChats.map((chat) => (
            <TouchableOpacity
              key={chat.id}
              activeOpacity={0.85}
              onPress={() => {
                navigation.navigate("MessageDetail", {
                  chatId: chat.id,
                  name: chat.name,
                  online: chat.online,
                });
              }}
            >
              <View style={styles.chatItem}>
                <View style={styles.chatItems}>
                  <View style={styles.avatarContainer}>
                    {chat.avatar ? (
                      <Image source={chat.avatar} style={styles.avatar} />
                    ) : (
                      <View style={styles.avatarInitial}>
                        <Text style={styles.avatarInitialText}>
                          {chat.name?.charAt(0)?.toUpperCase() || "A"}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.chatInfo}>
                    <View
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      <Text style={styles.chatName}>{chat.name}</Text>
                      <Text style={styles.adminBadge}>Admin</Text>
                    </View>
                    <View style={styles.lastRow}>
                      {chat.seen && !isTypingChat(chat) && (
                        <View style={{ marginRight: 4 }}>
                          <MessageTicks
                            status={tickStatus(!!chat.lastRead, !!chat.online)}
                            size={14}
                          />
                        </View>
                      )}
                      {isTypingChat(chat) ? (
                        <ChatTypingDots color={ACCENT_LIME} />
                      ) : (
                        <Text
                          style={[styles.lastMessage, styles.lastMessageFlex]}
                          numberOfLines={1}
                        >
                          {chat.lastMessage || "No messages yet"}
                        </Text>
                      )}
                    </View>
                  </View>

                  <View style={styles.rightColumn}>
                    <Text style={styles.timeText}>
                      {formatMessageRuntime(chat.timeRaw)}
                    </Text>
                    {Number(chat.unread) > 0 && (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadCount}>
                          {String(chat.unread)}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={isAdminUser ? () => setPickerOpen(true) : handleFabPress}
        disabled={adminLoading}
        activeOpacity={0.9}
      >
        {adminLoading ? (
          <ActivityIndicator color={ON_PRIMARY} />
        ) : (
          <Plus size={24} color={ON_PRIMARY} />
        )}
      </TouchableOpacity>

      {/* Admin Selection Popup Modal */}
      <Modal
        visible={showAdminModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAdminModal(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalOverlay}
          onPress={() => setShowAdminModal(false)}
        >
          <View style={styles.adminPopup}>
            <Text style={styles.popupTitle}>Start Conversation</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {admins.map((admin) => (
                <TouchableOpacity
                  key={admin.id}
                  style={styles.adminItem}
                  onPress={() => {
                    setShowAdminModal(false);

                    navigation.navigate("MessageDetail", {
                      chatId: admin.id,
                      name: admin.name,
                    });
                  }}
                >
                  <View style={styles.avatarInitial}>
                    <Text style={styles.avatarInitialText}>
                      {admin.name.charAt(0)}
                    </Text>
                  </View>

                  <Text style={styles.adminName}>{admin.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Admin: start a conversation (Active/Inactive + Staffoo/Partners) */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setPickerOpen(false)}
          />
          <View style={styles.pickerSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.popupTitleLg}>
                New {ADMIN_TABS.find((t) => t.key === adminTab)?.label} chat
              </Text>
              <TouchableOpacity
                onPress={() => setPickerOpen(false)}
                style={styles.pickerClose}
              >
                <X size={18} color={ON_PRIMARY} />
              </TouchableOpacity>
            </View>

            <View style={styles.chipRow}>
              <TouchableOpacity
                onPress={() => setStatusFilter("active")}
                style={[
                  styles.chip,
                  statusFilter === "active" && styles.chipOn,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    statusFilter === "active" && styles.chipTextOn,
                  ]}
                >
                  Active ({activeCount})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setStatusFilter("inactive")}
                style={[
                  styles.chip,
                  statusFilter === "inactive" && styles.chipOn,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    statusFilter === "inactive" && styles.chipTextOn,
                  ]}
                >
                  Inactive ({inactiveCount})
                </Text>
              </TouchableOpacity>
            </View>

            {adminTab === "staff" && (
              <View style={styles.chipRow}>
                {(
                  [
                    ["all", "All"],
                    ["staffoo", "Staffoo"],
                    ["partners", "Partners"],
                  ] as [StaffSubFilter, string][]
                ).map(([k, label]) => (
                  <TouchableOpacity
                    key={k}
                    onPress={() => setStaffSub(k)}
                    style={[styles.chip, staffSub === k && styles.chipOn]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        staffSub === k && styles.chipTextOn,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.pickerSearch}>
              <Search size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder={`Select ${statusFilter} user...`}
                placeholderTextColor={COLORS.textMuted}
                value={pickerSearch}
                onChangeText={setPickerSearch}
              />
            </View>

            <ScrollView
              style={{ maxHeight: 320 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {pickerUsers.length === 0 ? (
                <Text
                  style={[
                    styles.emptyText,
                    { padding: 20, textAlign: "center" },
                  ]}
                >
                  No {statusFilter} users found
                </Text>
              ) : (
                pickerUsers.map((u) => (
                  <TouchableOpacity
                    key={`${u.kind}-${u.id}`}
                    style={styles.pickerRow}
                    onPress={() => openChatWith(u.id, u.name, u.online)}
                  >
                    <View style={styles.avatarContainer}>
                      <View style={styles.avatarInitial}>
                        <Text style={styles.avatarInitialText}>
                          {u.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.onlineDot,
                          !u.isActive && styles.offlineDot,
                        ]}
                      />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.adminName} numberOfLines={1}>
                        {u.name}
                      </Text>
                      <Text style={styles.pickerEmail} numberOfLines={1}>
                        {u.email}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text
                        style={[
                          styles.tag,
                          u.isActive ? styles.tagActive : styles.tagInactive,
                        ]}
                      >
                        {u.isActive ? "Active" : "Inactive"}
                      </Text>
                      {adminTab === "staff" && (
                        <Text
                          style={[
                            styles.tag,
                            u.kind === "partner_staff"
                              ? styles.tagPartner
                              : styles.tagStaffoo,
                          ]}
                        >
                          {kindLabel(u.kind, u.parentName)}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ==================== STYLES ====================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BORDER,
    paddingTop: 25,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    alignItems: "center",
    justifyContent: "center",
  },
  screenTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: 0.3,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: RAISED_BG,
    margin: 16,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "600",
    paddingVertical: 0,
  },
  scrollView: { flex: 1 },
  scrollContent: { paddingBottom: 100 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 100,
  },
  loadingText: { marginTop: 12, color: COLORS.textSecondary, fontSize: 13 },
  emptyText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "600" },
  chatItems: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    width: "100%",
  },
  chatItem: {
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  avatarContainer: { position: "relative" },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarInitial: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.tealDark,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(8, 127, 114, 0.4)",
  },
  avatarInitialText: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  chatInfo: { flex: 1, marginLeft: 12 },
  chatName: { fontSize: 14, fontWeight: "800", color: COLORS.text },
  adminBadge: {
    color: ACCENT_LIME,
    fontSize: 10,
    fontWeight: "700",
    marginLeft: 6,
    backgroundColor: COLORS.limeGlow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  lastMessage: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    fontWeight: "500",
  },
  rightColumn: { alignItems: "flex-end", minWidth: 60 },
  timeText: { fontSize: 11, color: COLORS.textMuted, fontWeight: "600" },
  unreadBadge: {
    backgroundColor: ACCENT_LIME,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 5,
    marginTop: 6,
  },
  unreadCount: { color: ON_LIME, fontSize: 11, fontWeight: "800" },

  fab: {
    position: "absolute",
    bottom: 80,
    right: 20,
    width: 46,
    height: 46,
    borderRadius: 25,
    backgroundColor: ACCENT_TEAL,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: ACCENT_TEAL,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
  },

  adminPopup: {
    position: "absolute",
    right: 20,
    bottom: 90,
    width: 230,
    maxHeight: 360,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },

  popupTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BORDER,
  },

  adminItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BG,
  },

  adminName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginLeft: 10,
  },

  // ── Admin tabs / picker ──
  tabBarScroll: {
    flexGrow: 0,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  tabBar: { padding: 4, gap: 4, flexGrow: 1 },
  tabBtn: {
    flexGrow: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: ACCENT_TEAL },
  tabText: { fontSize: 12, fontWeight: "700", color: COLORS.textSecondary },
  tabTextActive: { color: ON_PRIMARY },
  tabBadge: {
    backgroundColor: COLORS.danger,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  onlineDot: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.card,
  },
  tagRow: { flexDirection: "row", gap: 6, marginTop: 4, flexWrap: "wrap" },
  tag: {
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  tagActive: {
    color: COLORS.success,
    backgroundColor: "rgba(52,200,138,0.14)",
    borderWidth: 1,
    borderColor: "rgba(52,200,138,0.35)",
  },
  tagInactive: {
    color: COLORS.danger,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(255, 82, 82, 0.35)",
  },
  offlineDot: { backgroundColor: COLORS.danger },
  tagStaffoo: { color: "#7FE0D2", backgroundColor: COLORS.tealGlow },
  tagPartner: { color: "#B9A6FF", backgroundColor: "rgba(139,108,255,0.18)" },
  pickerSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    paddingBottom: 28,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  pickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  popupTitleLg: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  pickerClose: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: ACCENT_TEAL,
    alignItems: "center",
    justifyContent: "center",
  },
  chipRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: RAISED_BG,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  chipOn: { backgroundColor: ACCENT_TEAL, borderColor: ACCENT_TEAL },
  chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  chipTextOn: { color: ON_PRIMARY },
  pickerSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: RAISED_BG,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    marginBottom: 8,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BG,
  },
  pickerEmail: { color: COLORS.textMuted, fontSize: 11 },
  typingLine: { color: ACCENT_LIME, fontStyle: "italic", fontWeight: "700" },
  lastRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  lastMessageFlex: { flex: 1, marginTop: 0 },
});