import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RouteProp } from "@react-navigation/native";
import type { RootStackParamList } from "../navigation/types";

import { ChevronLeft, Phone, Send, Trash2 } from "lucide-react-native";

import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import { useCallManagerRN } from "../useCallManagerRN";
import {
  CHAT_POLL_MS,
  TYPING_IDLE_MS,
  TYPING_SEND_THROTTLE_MS,
  usePolling,
  playIncomingSound,
  useTypingUsers,
  sendTypingStatus,
  isMessageRead,
} from "./utils/chatRealtime";
import MessageTicks, { tickStatus } from "./utils/MessageTicks";
import ChatTypingDots from "./utils/ChatTypingDots";
import DeleteMessageModal from "./DeleteMessageModal";
import { BASE_URL, getAuthToken } from "../services/authApi";

type MessageDetailRouteProp = RouteProp<RootStackParamList, "MessageDetail">;
const COLORS = {
  primary: "#A6BE4E", // mint accent
  primaryDark: "#8CA23C",
  background: "#050807",
  surface: "#0A0F0E",
  surface2: "#141C1B",
  card: "rgba(255,255,255,0.06)",
  cardBorder: "rgba(255,255,255,0.08)",
  text: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.7)",
  textMuted: "rgba(255,255,255,0.5)",
  success: "#22C55E",
  warning: "#F59E0B",
  danger: "#EF4444",
  border: "rgba(255,255,255,0.08)",
};
type Message = {
  id: string;
  text: string;
  isMe: boolean;
  time: string;
  createdAt?: string;
  read?: boolean;
};

// DELETE {BASE_URL}/messages/{id}
const deleteMessageApi = async (id: string | number) => {
  const token = await getAuthToken();
  const res = await fetch(`${BASE_URL}/messages/${id}`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    let msg = "Failed to delete message";
    try {
      const j = await res.json();
      msg = j?.message || msg;
    } catch (e) {}
    throw new Error(msg);
  }
};

const dayLabel = (value?: string) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatMessageTime = (value?: string | number | Date) => {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
};

// other person's online flag, wherever the API puts it
const extractOnline = (res: any): boolean | null => {
  const v =
    res?.user?.is_online ??
    res?.receiver?.is_online ??
    res?.other_user?.is_online ??
    res?.data?.user?.is_online ??
    res?.data?.receiver?.is_online;
  if (v === undefined || v === null) return null;
  return v === true || v === 1 || v === "1";
};

export default function MessageDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute<MessageDetailRouteProp>();
  const {
    name = "Admin",
    chatId,
    conversation: passedConversation,
  } = route.params ?? {};
  const routeOnline = (route.params as any)?.online;

  const bottomSheetRef = useRef<BottomSheet>(null);
  const flatListRef = useRef<FlatList>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | number | null>(
    null,
  );
  const [callLoading, setCallLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);
  const { initiateCall, isCurrentlyInCall } = useCallManagerRN();
  const snapPoints = ["65%", "70%"];

  // ── polling / typing ──
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;
  const [otherOnline, setOtherOnline] = useState<boolean>(!!routeOnline);
  const typingUsers = useTypingUsers();
  const otherTyping = chatId != null && typingUsers.has(String(chatId));
  // [TYPING-DBG] remove once typing works
  console.log(
    "[TYPING-DBG] 5. screen chatId:",
    String(chatId),
    "typingUsers:",
    [...typingUsers],
    "otherTyping:",
    otherTyping,
  );
  const sendTyping = (typing: boolean) => {
    if (chatId != null) sendTypingStatus(chatId, typing);
  };
  const typingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  // Refresh the conversation every 10s (silent: no spinner, no flicker)
  usePolling(
    async () => {
      if (!chatId || sending || deletingRef.current || currentUserId == null)
        return;
      const { getConversation } = await import("../services/authApi");
      const res = await getConversation(chatId);
      const next = extractMessagesArray(res).map((m: any) =>
        mapMessage(m, currentUserId),
      );
      const prev = messagesRef.current;
      const sig = (l: Message[]) =>
        l.map((m) => `${m.id}${m.read ? 1 : 0}`).join("|");

      const online = extractOnline(res);
      if (online !== null) setOtherOnline(online);

      if (sig(prev) === sig(next)) return; // nothing new (ids + read state)

      const last = next[next.length - 1];
      const lastChanged =
        prev.length !== next.length || prev[prev.length - 1]?.id !== last?.id;
      if (lastChanged && prev.length > 0 && last && !last.isMe) {
        playIncomingSound();
      }
      setMessages(next);
      if (lastChanged) {
        setTimeout(
          () => flatListRef.current?.scrollToEnd({ animated: true }),
          100,
        );
      }
    },
    CHAT_POLL_MS,
    !!chatId,
  );

  const stopTyping = () => {
    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    typingIdleTimerRef.current = null;
    if (lastTypingSentRef.current) sendTyping(false);
    lastTypingSentRef.current = 0;
  };

  const handleChangeText = (text: string) => {
    setInputText(text);
    if (!chatId) return;
    if (!text.trim()) {
      stopTyping();
      return;
    }
    const now = Date.now();
    if (now - lastTypingSentRef.current > TYPING_SEND_THROTTLE_MS) {
      lastTypingSentRef.current = now;
      sendTyping(true);
    }
    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    typingIdleTimerRef.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  };

  useEffect(() => () => stopTyping(), []);

  const handleCallPress = async () => {
    if (!chatId) {
      Alert.alert("Cannot Call", "No user ID available for this conversation.");
      return;
    }
    if (isCurrentlyInCall) {
      Alert.alert("Already in Call", "You are currently in another call.");
      return;
    }
    setCallLoading(true);
    try {
      await initiateCall({ id: chatId, name });
    } catch (error: any) {
      Alert.alert("Call Failed", error?.message || "Failed to start the call.");
    } finally {
      setCallLoading(false);
    }
  };

  const extractMessagesArray = (res: any) => {
    if (!res) return [];
    if (res.messages?.data && Array.isArray(res.messages.data)) {
      return res.messages.data;
    }
    if (Array.isArray(res)) return res;
    if (res.data?.data) return res.data.data;
    if (res.data) return Array.isArray(res.data) ? res.data : [];
    if (res.messages) return Array.isArray(res.messages) ? res.messages : [];

    return [];
  };

  const mapMessage = (
    m: any,
    currentUserId: string | number | null,
  ): Message => ({
    id: String(m.id ?? Date.now()),
    text: m.message?.trim() || "",
    isMe: String(m.sender_id ?? "") === String(currentUserId),
    time: formatMessageTime(m.created_at),
    createdAt: m.created_at,
    read: isMessageRead(m),
  });

  useEffect(() => {
    const bootstrap = async () => {
      let userId: string | number | null = null;
      try {
        const cached = await AsyncStorage.getItem("user");
        if (cached) {
          const parsed = JSON.parse(cached);
          userId = parsed?.id;
          setCurrentUserId(parsed?.id);
        }
      } catch (e) {}

      if (passedConversation) {
        const source = extractMessagesArray(passedConversation);
        setMessages(source.map((m: any) => mapMessage(m, userId)));
      } else if (chatId) {
        setLoading(true);
        try {
          const { getConversation } = await import("../services/authApi");
          const res = await getConversation(chatId);
          const o = extractOnline(res);
          if (o !== null) setOtherOnline(o);
          const source = extractMessagesArray(res);
          setMessages(source.map((m: any) => mapMessage(m, userId)));
        } catch (err) {
          console.error("Failed to load conversation:", err);
        } finally {
          setLoading(false);
        }
      }

      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: false }),
        150,
      );
    };

    bootstrap();
  }, [chatId, passedConversation]);

  const handleSend = async () => {
    if (!inputText.trim() || !chatId) return;
    setSending(true);
    stopTyping();
    try {
      const { sendMessage, getConversation } = await import(
        "../services/authApi"
      );
      await sendMessage({
        receiver_id: chatId as any,
        message: inputText.trim(),
      });

      const res = await getConversation(chatId);
      const source = extractMessagesArray(res);
      setMessages(source.map((m: any) => mapMessage(m, currentUserId)));

      setInputText("");
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (err) {
      console.error("Send failed:", err);
      Alert.alert("Error", "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    deletingRef.current = true;
    try {
      await deleteMessageApi(deleteTarget.id);
      const removedId = deleteTarget.id;
      setMessages((prev) => prev.filter((m) => m.id !== removedId));
      setDeleteTarget(null);
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to delete message");
    } finally {
      setDeleting(false);
      deletingRef.current = false;
    }
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const prev = messages[index - 1];
    const showDay =
      !!item.createdAt &&
      (!prev ||
        new Date(prev.createdAt || 0).toDateString() !==
          new Date(item.createdAt).toDateString());

    return (
      <View>
        {showDay && (
          <View style={styles.dayWrap}>
            <Text style={styles.dayText}>{dayLabel(item.createdAt)}</Text>
          </View>
        )}

        <View
          style={[
            styles.messageRow,
            item.isMe ? styles.messageRowRight : styles.messageRowLeft,
          ]}
        >
          {/* delete button – only on my own messages */}
          {item.isMe && (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => setDeleteTarget(item)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.7}
            >
              <Trash2 size={14} color="rgba(239,68,68,0.85)" />
            </TouchableOpacity>
          )}

          {!item.isMe && (
            <View style={styles.miniAvatar}>
              <Text style={styles.miniAvatarText}>
                {name?.charAt(0)?.toUpperCase() || "A"}
              </Text>
            </View>
          )}

          <View
            style={[
              styles.bubble,
              item.isMe ? styles.bubbleMe : styles.bubbleOther,
            ]}
          >
            <Text
              style={[styles.messageText, item.isMe && styles.messageTextMe]}
            >
              {item.text}
            </Text>
            <View style={styles.metaRow}>
              <Text style={[styles.timeText, item.isMe && styles.timeTextMe]}>
                {item.time}
              </Text>
              {item.isMe && (
                <View style={{ marginLeft: 4 }}>
                  <MessageTicks
                    status={tickStatus(!!item.read, otherOnline)}
                    size={14}
                  />
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <ChevronLeft size={26} color={COLORS.text} />
        </TouchableOpacity>

        <View style={styles.profileContainer}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatarInitial}>
              <Text style={styles.avatarInitialText}>
                {name?.charAt(0)?.toUpperCase() || "A"}
              </Text>
            </View>
            <View
              style={[
                styles.onlineDot,
                { backgroundColor: otherOnline ? COLORS.success : "#6B7775" },
              ]}
            />
          </View>
          <View style={styles.nameContainer}>
            <Text style={styles.contactName} numberOfLines={1}>
              {name}
            </Text>
            {otherTyping ? (
              <ChatTypingDots color={COLORS.primary} fontSize={12} />
            ) : (
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: otherOnline ? COLORS.success : "#6B7775",
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.onlineText,
                    !otherOnline && { color: COLORS.textMuted },
                  ]}
                >
                  {otherOnline ? "Online" : "Offline"}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* <TouchableOpacity
          style={styles.actionBtn}
          onPress={handleCallPress}
          disabled={callLoading}
        >
          {callLoading ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Phone size={20} color={COLORS.primary} />
          )}
        </TouchableOpacity> */}
      </View>

      {/* Messages Area */}
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {loading && messages.length === 0 ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={COLORS.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            extraData={[otherOnline, messages]}
            renderItem={renderMessage}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>
                  No messages yet. Say hello 👋
                </Text>
              </View>
            }
            ListFooterComponent={
              otherTyping ? (
                <View style={[styles.messageRow, styles.messageRowLeft]}>
                  <View style={styles.miniAvatar}>
                    <Text style={styles.miniAvatarText}>
                      {name?.charAt(0)?.toUpperCase() || "A"}
                    </Text>
                  </View>
                  <View style={[styles.bubble, styles.bubbleOther]}>
                    <ChatTypingDots
                      color={COLORS.textSecondary}
                      fontSize={13}
                    />
                  </View>
                </View>
              ) : null
            }
          />
        )}

        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="Type a message..."
            placeholderTextColor="#7B8B88"
            value={inputText}
            onChangeText={handleChangeText}
            multiline
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (sending || !inputText.trim()) && styles.sendBtnDisabled,
            ]}
            onPress={handleSend}
            disabled={sending || !inputText.trim()}
          >
            {sending ? (
              <ActivityIndicator color="#0A0F0E" size="small" />
            ) : (
              <Send size={20} color="#0A0F0E" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <DeleteMessageModal
        visible={!!deleteTarget}
        messageText={deleteTarget?.text}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      <BottomSheet
        ref={bottomSheetRef}
        index={-1}
        snapPoints={["65%", "70%"]}
        enablePanDownToClose
        backdropComponent={BottomSheetBackdrop}
        backgroundStyle={styles.sheetBackground}
      >
        <BottomSheetView style={styles.sheetContent}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Attachments</Text>
            <TouchableOpacity onPress={() => bottomSheetRef.current?.close()}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.sectionTitle}>Coming Soon</Text>
        </BottomSheetView>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  keyboardAvoid: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginHorizontal: 12,
    marginTop: 30,
    marginBottom: 6,
    borderRadius: 22,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  backBtn: { padding: 8 },
  profileContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 4,
  },
  avatarContainer: { position: "relative" },
  avatarInitial: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#087F72",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(166,190,78,0.5)",
  },
  avatarInitialText: { color: "#fff", fontWeight: "800", fontSize: 17 },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderColor: COLORS.surface2,
    borderWidth: 2,
  },
  nameContainer: { marginLeft: 12, flex: 1 },
  contactName: { fontSize: 16.5, fontWeight: "700", color: COLORS.text },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  onlineText: { fontSize: 12.5, color: COLORS.primary, fontWeight: "600" },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 6,
    backgroundColor: "rgba(166,190,78,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },

  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 14 },

  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  dayWrap: { alignItems: "center", marginVertical: 14 },
  dayText: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: COLORS.textMuted,
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: "hidden",
  },

  messageRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginVertical: 4,
    maxWidth: "88%",
  },
  messageRowLeft: { alignSelf: "flex-start" },
  messageRowRight: { alignSelf: "flex-end" },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#087F72",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    marginBottom: 2,
  },
  miniAvatarText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  deleteBtn: {
    alignSelf: "flex-start",
    marginRight: 1,
    marginTop: 6,
    padding: 2,
    borderRadius: 12,
    backgroundColor: "rgba(239,68,68,0.10)",
  },

  bubble: {
    flexShrink: 1,
    paddingTop: 4,
    paddingBottom: 2,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  bubbleMe: {
    backgroundColor: "#087F72",
    borderBottomRightRadius: 5,
  },
  bubbleOther: {
    backgroundColor: COLORS.surface2,
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  messageText: { fontSize: 12.5, lineHeight: 21, color: COLORS.text },
  messageTextMe: { color: "#ffffff" },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    marginTop: 3,
  },
  timeText: { fontSize: 10.5, color: COLORS.textMuted },
  timeTextMe: { color: "rgba(255,255,255,0.7)" },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: COLORS.surface2,
    marginHorizontal: 16,
    marginBottom: 14,
    marginTop: 8,
    padding: 8,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 12,
    color: COLORS.text,
    marginRight: 5,
  },
  sendBtn: {
    backgroundColor: COLORS.primary,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  sendBtnDisabled: { backgroundColor: "rgba(166,190,78,0.35)" },

  sheetBackground: {
    backgroundColor: COLORS.surface2,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetContent: { flex: 1, padding: 20 },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },
  closeText: { fontSize: 28, color: "#7B8B88" },
  sectionTitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  typingText: { color: COLORS.primary, fontStyle: "italic", fontWeight: "700" },
  typingBubbleText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontStyle: "italic",
  },
});
