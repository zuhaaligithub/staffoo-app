import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getConversations } from "../../services/authApi";
import { CHAT_POLL_MS, usePolling } from "./chatRealtime";

const unreadOf = (item: any) =>
  Number(item?.unread_count || item?.unread || 0) || 0;

const isAdminUser = (u: any) =>
  u?.user_type === "admin" ||
  u?.email?.toLowerCase?.().includes("admin") ||
  u?.name?.toLowerCase?.().includes("admin");

/**
 * Total unread chat messages for the logged-in user (any role).
 * - Admin: unread from staff / clients / partners
 * - Everyone else: unread from admins (Support & Chat)
 * Refreshes every 10s while the app is open, and again whenever
 * `refreshKey` changes (pass the active tab so the badge clears
 * as soon as you come back from reading a chat).
 */
export default function useUnreadMessagesCount(refreshKey?: string | number) {
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const cached = await AsyncStorage.getItem("user");
      const me = cached ? JSON.parse(cached) : null;
      const meIsAdmin = String(me?.user_type || "").toLowerCase() === "admin";

      const res = await getConversations();
      const raw = res?.data?.data || res?.data || res || [];
      const list: any[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : [];

      const total = list.reduce((sum, item) => {
        const user =
          item?.user || item?.receiver || item?.sender || item?.admin || {};
        const fromAdmin = isAdminUser(user) || item?.is_admin === true;
        // admin counts non-admin chats, everyone else counts admin chats
        if (meIsAdmin ? fromAdmin : !fromAdmin) return sum;
        return sum + unreadOf(item);
      }, 0);

      setCount(total);
    } catch (e) {
      // badge is best-effort; keep the last known count
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  usePolling(load, CHAT_POLL_MS, true);

  return count;
}