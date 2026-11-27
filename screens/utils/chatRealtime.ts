import { useEffect, useRef, useState } from "react";
import { AppState, Vibration } from "react-native";
import SoundPlayer from "react-native-sound-player";
import { BASE_URL, getAuthToken } from "../../services/authApi";

// ─── Tunables ────────────────────────────────────────────────────────────────
export const CHAT_POLL_MS = 10000; // conversation(s) refresh
export const TYPING_IDLE_MS = 2500; // stop "typing" after this much silence
export const TYPING_SEND_THROTTLE_MS = 3000;
const TYPING_AUTO_CLEAR_MS = 5000; // hide "typing..." if nothing new arrives
const SOUND_DEBOUNCE_MS = 3000; // never ding twice within 3s

/** Runs `callback` every `intervalMs` while the app is in the foreground. */
export function usePolling(
  callback: () => Promise<void> | void,
  intervalMs: number,
  enabled: boolean = true,
) {
  const cbRef = useRef(callback);
  cbRef.current = callback;

  useEffect(() => {
    if (!enabled) return;
    let busy = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      if (busy) return; // never overlap requests
      busy = true;
      try {
        await cbRef.current();
      } catch (e) {
        // polling is best-effort
      } finally {
        busy = false;
      }
    };
    const start = () => {
      if (!timer) timer = setInterval(tick, intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    start();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        tick();
        start();
      } else {
        stop();
      }
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [intervalMs, enabled]);
}

// ─── Incoming message alert (same sound as useCallManagerRN's "chat") ────────
let _lastDing = 0;
export const playIncomingSound = () => {
  const now = Date.now();
  if (now - _lastDing < SOUND_DEBOUNCE_MS) return;
  _lastDing = now;
  try {
    SoundPlayer.playAsset(require("../../assets/tune/alert.wav"));
  } catch (e) {
    console.warn("[Chat] Sound playback failed:", e);
  }
  try {
    Vibration.vibrate(200);
  } catch (e) {}
};

// ─── Typing: SEND  ->  POST {BASE_URL}/messages/typing ───────────────────────
export const sendTypingStatus = async (
  receiverId: string | number,
  isTyping: boolean,
) => {
  try {
    const token = await getAuthToken();
    const r = await fetch(`${BASE_URL}/messages/typing`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ receiver_id: receiverId, is_typing: isTyping }),
    });
    // [TYPING-DBG] remove once typing works
    console.log(
      "[TYPING-DBG] sendTyping status:",
      r.status,
      "->",
      receiverId,
      isTyping,
    );
  } catch (e) {
    console.log("[TYPING-DBG] sendTyping failed:", e);
  }
};

// ─── Typing: RECEIVE ─────────────────────────────────────────────────────────
// The typing signal reaches the app through the Echo event that useCallManagerRN
// already listens to (".push.notification"). Call `handleTypingEvent(data)` at
// the top of handleEchoEvent; screens read it with useTypingUsers().
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
const typingUsers = new Set<string>();
const typingListeners = new Set<() => void>();
const notifyTyping = () => typingListeners.forEach((l) => l());

export const setUserTyping = (userId: string | number, typing: boolean) => {
  const id = String(userId);
  console.log("[TYPING-DBG] 4. setUserTyping", id, typing, "before:", [
    ...typingUsers,
  ]);
  const t = typingTimers.get(id);
  if (t) clearTimeout(t);
  typingTimers.delete(id);

  if (typing) {
    typingUsers.add(id);
    typingTimers.set(
      id,
      setTimeout(() => {
        typingUsers.delete(id);
        typingTimers.delete(id);
        notifyTyping();
      }, TYPING_AUTO_CLEAR_MS),
    );
  } else {
    typingUsers.delete(id);
  }
  notifyTyping();
};

/** Returns true when the event was a typing event (and was consumed). */
export const handleTypingEvent = (data: any): boolean => {
  if (!data) return false;
  const kind = String(data.type ?? data.event ?? data.action ?? "");
  const flag = data.is_typing ?? data.isTyping ?? data.typing;
  if (!/typing/i.test(kind) && flag === undefined) return false;

  const sender =
    data.sender_id ??
    data.user_id ??
    data.from_id ??
    data.user?.id ??
    data.sender?.id;
  console.log(
    "[TYPING-DBG] 3. parsed typing -> sender:",
    sender,
    "flag:",
    flag,
    "kind:",
    kind,
  );
  if (sender == null) return false;

  const typing =
    flag === undefined ||
    flag === true ||
    flag === 1 ||
    flag === "1" ||
    flag === "true";
  setUserTyping(sender, typing);
  return true;
};

/** Set of user ids currently typing to me (re-renders on change). */
export function useTypingUsers(): Set<string> {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((t) => t + 1);
    typingListeners.add(l);
    return () => {
      typingListeners.delete(l);
    };
  }, []);
  return typingUsers;
}

// ─── Read receipts ───────────────────────────────────────────────────────────
export const isMessageRead = (m: any): boolean =>
  !!m &&
  (m.is_read === true ||
    m.is_read === 1 ||
    m.is_read === "1" ||
    m.read === true ||
    m.read === 1 ||
    m.is_seen === true ||
    m.is_seen === 1 ||
    m.seen === true ||
    !!m.read_at ||
    m.status === "read");

export const isSentByMe = (m: any, me: any): boolean =>
  m?.is_sent_by_me ??
  (me?.id != null &&
    m?.sender_id != null &&
    String(m.sender_id) === String(me.id));
