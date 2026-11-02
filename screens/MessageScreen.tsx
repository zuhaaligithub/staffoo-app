import React, { useState, useEffect } from "react";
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
import { ChevronLeft, Plus, Search } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";

import { BASE_URL, getConversations } from "../services/authApi";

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
};

type Props = { navigation: any };

const formatMessageRuntime = (value?: string | number | Date) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffSec < 10) return "Just now";
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;

  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  const hour = d.getHours();
  const minute = String(d.getMinutes()).padStart(2, "0");
  const ampm = hour >= 12 ? "PM" : "AM";
  const hour12 = ((hour + 11) % 12) + 1;

  if (isToday) return `${hour12}:${minute} ${ampm}`;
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

  const fetchChats = async () => {
    setLoading(true);
    try {
      const res = await getConversations();
      const rawConvs = res?.data?.data || res?.data || res || [];
      const convs = Array.isArray(rawConvs)
        ? rawConvs
        : Array.isArray(rawConvs.data)
        ? rawConvs.data
        : [];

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
            seen: getLatestMessageItem(item)?.is_sent_by_me ?? false,
          };
        })
        .filter(Boolean);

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

  useEffect(() => {
    const unsub = navigation.addListener("focus", fetchChats);
    return unsub;
  }, [navigation]);

  const filteredChats = chats.filter((chat) =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchChats();
    setRefreshing(false);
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
        <Text style={styles.screenTitle}>Messages</Text>
        <View style={{ width: 38 }} />
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Search size={18} color={COLORS.textMuted} style={{ marginRight: 10 }} />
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
        {loading && chats.length === 0 ? (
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
                    <Text style={styles.lastMessage} numberOfLines={1}>
                      {chat.lastMessage || "No messages yet"}
                    </Text>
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
        onPress={handleFabPress}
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
    paddingTop:25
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
  lastMessage: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4, fontWeight: "500" },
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
});