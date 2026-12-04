import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LinearGradient from "react-native-linear-gradient";
import { Rocket, CheckCircle2, BookOpen } from "lucide-react-native";

type UserType = "customer" | "staff" | "contractor";

type Props = {
  userType?: string | null;
  userId?: string | number | null;
  /** Called when the user taps "Full Guide" – navigate to the HowToUse page */
  onOpenGuide?: () => void;
  /** Called after the user taps "Got it" (modal already closed) */
  onGotIt?: (isFirstTime: boolean) => void;
  /** Called whenever the modal opens or closes */
  onVisibleChange?: (visible: boolean) => void;
  /**
   * Active users never see the modal.
   * Inactive users see it on every new login until the profile is active.
   * Admin users never see it.
   */
  isActive?: boolean;
};

const { height } = Dimensions.get("window");

const COLORS = {
  overlay: "rgba(0,0,0,0.78)",
  card: "#0F1514",
  surface: "#0A0F0E",
  border: "rgba(255,255,255,0.08)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.22)",
  text: "#FFFFFF",
  textSecondary: "#7b818a",
  textMuted: "#6F86A6",
  heroBg1: "#141C1B",
  heroBg2: "#0A0F0E",
};

const CONTENT: Record<
  UserType,
  {
    badge: string;
    title: string;
    intro: string;
    steps: { t: string; d: string }[];
    footer: string;
  }
> = {
  staff: {
    badge: "STAFF",
    title: "Welcome! Let’s activate your profile",
    intro: "Complete these steps in order to unlock jobs:",
    steps: [
      {
        t: "Allow permissions",
        d: "Allow Location, Camera and Notifications when asked.",
      },
      {
        t: "Personal Information",
        d: "Profile → Personal Information. Fill in every field (licence number, visa, DOB, etc.) and save.",
      },
      {
        t: "Documents (100 points)",
        d: "Upload ID and licence documents. Passport 70, Driver Licence 70, Security Licence 40, Medicare 25, Birth Certificate 25.",
      },
      {
        t: "Verification Forms",
        d: "Complete and sign the TFN, Superannuation and Onboarding forms.",
      },
      {
        t: "Start working",
        d: "Once active, accept jobs, sign in with a selfie, report and sign out.",
      },
    ],
    footer: "Locked cards show a padlock — tap one to see what is missing.",
  },
  contractor: {
    badge: "RESOURCE PARTNER",
    title: "Welcome! Let’s activate your profile",
    intro: "Complete these steps in order to start accepting jobs:",
    steps: [
      {
        t: "Allow permissions",
        d: "Allow Location, Camera and Notifications when asked.",
      },
      {
        t: "Personal Information",
        d: "Profile → Personal Information. Add name, phone, email, address and city, then save.",
      },
      {
        t: "Documents",
        d: "Upload the required documents for each state you are licensed in.",
      },
      {
        t: "My Rates & Staff",
        d: "Set your rates, then add your guards in Staff Management.",
      },
      {
        t: "Accept jobs",
        d: "Accept jobs, assign your staff, and track every shift.",
      },
    ],
    footer:
      "Keep documents up to date — expired ones can deactivate your profile.",
  },
  customer: {
    badge: "CLIENT",
    title: "Welcome! Let’s get you started",
    intro: "Three quick steps to your first job:",
    steps: [
      {
        t: "Complete your profile",
        d: "Profile → Personal Information. Add your contact details and save.",
      },
      {
        t: "Add a payment card",
        d: "Profile → Manage Cards to add your card.",
      },
      {
        t: "Post a job",
        d: "Tap the + button, enter site, date, time and guards, then confirm.",
      },
    ],
    footer: "You will be notified when staff accept and sign in to your job.",
  },
};

function normalizeType(t?: string | null): UserType {
  const v = (t || "").toString().toLowerCase().trim();
  if (v === "customer" || v === "client") return "customer";
  if (v === "contractor" || v === "resource_partner") return "contractor";
  return "staff";
}

const isAdminType = (t?: string | null) =>
  (t || "").toString().toLowerCase().includes("admin");

export default function InstructionsModal({
  userType,
  userId,
  onOpenGuide,
  onGotIt,
  onVisibleChange,
  isActive = true,
}: Props) {
  const [visible, setVisible] = useState(false);
  const isAdmin = isAdminType(userType);
  const type = normalizeType(userType);
  const content = CONTENT[type];
  const [resolvedId, setResolvedId] = useState<string | null>(
    userId ? String(userId) : null,
  );
  const storageKey = `@instructions_seen_${resolvedId ?? "guest"}`;
  const wasSeenBefore = useRef(false);
  // makes sure the modal is decided only once per app open / screen mount
  const handledThisMount = useRef(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // The profile payload may not contain `user_id` for every user type,
  // so fall back to the id saved at login.
  useEffect(() => {
    if (userId) {
      setResolvedId(String(userId));
      return;
    }
    (async () => {
      try {
        const id = await AsyncStorage.getItem("@user_id");
        if (id) setResolvedId(id);
      } catch {}
    })();
  }, [userId]);

  useEffect(() => {
    // Admin or already-active user -> never show (and hide if it was open)
    if (isAdmin || isActive) {
      setVisible(false);
      return;
    }
    if (!resolvedId || handledThisMount.current) return;
    handledThisMount.current = true;
    (async () => {
      try {
        const seen = (await AsyncStorage.getItem(storageKey)) === "true";
        wasSeenBefore.current = seen;
        // Inactive profile -> show on every app open / login
        if (isMounted.current) setVisible(true);
      } catch {
        if (isMounted.current) setVisible(true);
      }
    })();
  }, [storageKey, resolvedId, isActive, isAdmin]);

  useEffect(() => {
    onVisibleChange?.(visible);
  }, [visible]);

  const markSeen = async () => {
    setVisible(false);
    try {
      await AsyncStorage.setItem(storageKey, "true");
    } catch {}
  };

  const handleGotIt = async () => {
    const firstTime = !wasSeenBefore.current;
    await markSeen();
    onGotIt?.(firstTime);
  };

  const handleOpenGuide = async () => {
    await markSeen();
    onOpenGuide?.();
  };

  if (isAdmin) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleGotIt}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <LinearGradient
            colors={[COLORS.heroBg2, COLORS.heroBg1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{content.badge}</Text>
            </View>
            <Text style={styles.title}>{content.title}</Text>
          </LinearGradient>

          <ScrollView
            style={styles.body}
            contentContainerStyle={{
              padding: 18,
              paddingBottom: 8,
              backgroundColor: COLORS.card,
            }}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.intro}>{content.intro}</Text>

            {content.steps.map((s, i) => (
              <View key={s.t} style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>{s.t}</Text>
                  <Text style={styles.stepDesc}>{s.d}</Text>
                </View>
              </View>
            ))}

            <View style={styles.footerBox}>
              <CheckCircle2 size={16} color={COLORS.primary} />
              <Text style={styles.footerText}>{content.footer}</Text>
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.guideBtn}
              activeOpacity={0.85}
              onPress={handleOpenGuide}
            >
              <BookOpen size={16} color={COLORS.primary} />
              <Text style={styles.guideBtnText}>Full Guide</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.gotItBtn}
              activeOpacity={0.85}
              onPress={handleGotIt}
            >
              <Text style={styles.gotItText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: COLORS.overlay,
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    overflow: "hidden",
    maxHeight: height * 0.85,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: { padding: 20, paddingBottom: 18 },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryGlow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    marginBottom: 5,
  },
  badgeText: {
    color: COLORS.primary,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 15,
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
    backgroundColor: COLORS.card,
  },
  intro: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 16,
    marginBottom: 14,
  },
  stepRow: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 10,
    marginBottom: 5,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { color: "#04121A", fontWeight: "800", fontSize: 10.5 },
  stepTitle: { color: COLORS.text, fontSize: 12.5, fontWeight: "700" },
  stepDesc: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 3,
  },
  footerBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: COLORS.primaryGlow,
    borderRadius: 12,
    padding: 12,
    marginTop: 2,
    marginBottom: 6,
  },
  footerText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  guideBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    height: 45,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  guideBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 14.5 },
  gotItBtn: {
    flex: 1,
    height: 45,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  gotItText: { color: "#04121A", fontWeight: "800", fontSize: 15 },
});
