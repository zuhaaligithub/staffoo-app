import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { ArrowLeft, Check } from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL } from "../services/authApi";
import { POLICY_CONTENT } from "./policyContent";

type UserType = "staff" | "contractor" | "customer";

const VALID_USER_TYPES: UserType[] = ["staff", "contractor", "customer"];

function resolveUserType(raw: string | null): UserType {
  const normalized = (raw || "").toLowerCase();
  return (VALID_USER_TYPES as string[]).includes(normalized)
    ? (normalized as UserType)
    : "customer";
}

/* ────────────────────────────────────────────────
   COLOR THEME
──────────────────────────────────────────────── */
const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.10)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.25)",
  primaryBorder: "rgba(18,144,130,0.25)",
  text: "#FFFFFF",
  textSecondary: "#9AA9A6",
  textMuted: "#6B7C79",
  success: "#34C88A",
  danger: "#F87171",
  dangerBg: "rgba(248,88,88,0.12)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.08)",
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

/* ────────────────────────────────────────────────
   POLICY CONTENT
──────────────────────────────────────────────── */
// Policy text lives in ONE shared file (policyContent.ts)
export { POLICY_CONTENT };

/* ────────────────────────────────────────────────
   COMPONENT
──────────────────────────────────────────────── */
export default function PoliciesScreen() {
  const navigation = useNavigation();

  const [userType, setUserType] = useState<UserType>("customer");
  const [isAccepted, setIsAccepted] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isCheckboxDisabled, setIsCheckboxDisabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalType, setModalType] = useState<"success" | "error">("success");
  const [modalTitle, setModalTitle] = useState("");
  const [modalMessage, setModalMessage] = useState("");

  const showModal = (
    type: "success" | "error",
    title: string,
    message: string,
  ) => {
    setModalType(type);
    setModalTitle(title);
    setModalMessage(message);
    setModalVisible(true);
  };

  const getPolicyKey = (uid: string | null) =>
    uid ? `@policy_accepted_${uid}` : "@policy_accepted";

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadPolicyStatus = async () => {
        setIsLoading(true);

        try {
          const storedUserType = await AsyncStorage.getItem("@user_type");
          const resolvedUserType = resolveUserType(storedUserType);
          if (isActive) setUserType(resolvedUserType);

          const uid = await AsyncStorage.getItem("@user_id");
          const policyKey = getPolicyKey(uid);
          const locallyAccepted = await AsyncStorage.getItem(policyKey);

          if (locallyAccepted === "true") {
            if (isActive) {
              setIsAccepted(true);
              setIsCheckboxDisabled(true);
            }
            return;
          }

          const token = await AsyncStorage.getItem("@auth_token");
          if (!uid || !token) return;

          const response = await fetch(`${BASE_URL}/staff-profile/${uid}`, {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          });

          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data?.message ||
                `Staff profile request failed with status ${response.status}`,
            );
          }

          const isPolicyAccepted =
            data?.success === true &&
            Number(data?.data?.is_policy_accepted) === 1;

          if (isActive) {
            setIsAccepted(isPolicyAccepted);
            setIsCheckboxDisabled(isPolicyAccepted);
          }

          if (isPolicyAccepted) {
            await AsyncStorage.setItem(policyKey, "true");
          }
        } catch (error) {
          console.log("Failed to load policy status:", error);
        } finally {
          if (isActive) setIsLoading(false);
        }
      };

      loadPolicyStatus();

      return () => {
        isActive = false;
      };
    }, []),
  );

  const handleToggleCheckbox = async () => {
    if (isCheckboxDisabled || isUpdating) return;

    const newValue = !isAccepted;
    setIsAccepted(newValue);
    setIsUpdating(true);

    try {
      const uid = await AsyncStorage.getItem("@user_id");
      const token = await AsyncStorage.getItem("@auth_token");

      if (!uid) throw new Error("User session not found");

      const payload = {
        is_policy_accepted: newValue ? "yes" : "no",
      };

      const response = await fetch(`${BASE_URL}/accept-policy/${uid}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(responseData?.message || "Request failed");
      }

      showModal(
        "success",
        "Success",
        responseData.message || "Policy accepted successfully",
      );

      if (newValue) {
        setIsCheckboxDisabled(true);
        const policyKey = getPolicyKey(uid);
        await AsyncStorage.setItem(policyKey, "true");
      }
    } catch (error) {
      console.log("Error:", error);
      setIsAccepted(!newValue);
      showModal("error", "Error", "Failed to update policy preference.");
    } finally {
      setIsUpdating(false);
    }
  };

  const policy = POLICY_CONTENT[userType];

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <ArrowLeft size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.center}>
          <Text style={styles.title}>Privacy Policy</Text>
        </View>
        <View style={styles.backBtn} />
      </View>

      {/* Content Card */}
      <View style={styles.policyBox}>
        {isLoading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          <>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Document Header */}
              <View style={styles.docHeader}>
                <Text style={styles.docBrand}>STAFFOO PLATFORM</Text>
                <Text style={styles.docTitle}>{policy.title}</Text>
                <Text style={styles.docVersion}>{policy.version}</Text>
                <Text style={styles.docIntro}>{policy.intro}</Text>
              </View>

              {/* Sections */}
              {policy.sections.map((section, sIdx) => (
                <View key={sIdx} style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionAccent} />
                    <Text style={styles.sectionHeading}>{section.heading}</Text>
                  </View>

                  {section.items.map((item, iIdx) => (
                    <View key={iIdx} style={styles.item}>
                      {item.title ? (
                        <Text style={styles.itemTitle}>{item.title}</Text>
                      ) : null}
                      <Text style={styles.itemBody}>{item.body}</Text>

                      {item.bullets?.map((bullet, bIdx) => (
                        <View key={bIdx} style={styles.bulletRow}>
                          <Text style={styles.bulletDot}>•</Text>
                          <Text style={styles.bulletText}>{bullet}</Text>
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              ))}

              {/* Footer */}
              <View style={styles.docFooter}>
                <Text style={styles.footerText}>
                  Staffoo • Capital Services Pty Ltd (ABN 48 613 317 838)
                </Text>
                <Text style={styles.footerText}>End of Document</Text>
              </View>
            </ScrollView>

            {/* Accept Checkbox */}
            <View style={styles.boxFooter}>
              <TouchableOpacity
                style={styles.checkboxRow}
                activeOpacity={0.8}
                onPress={handleToggleCheckbox}
                disabled={isUpdating || isCheckboxDisabled || isLoading}
              >
                <View
                  style={[styles.checkbox, isAccepted && styles.checkboxActive]}
                >
                  {isAccepted && (
                    <Check size={14} color="#fff" strokeWidth={3} />
                  )}
                </View>

                <View style={styles.checkboxTextContainer}>
                  <Text
                    style={[
                      styles.checkboxText,
                      isCheckboxDisabled && styles.disabledText,
                    ]}
                  >
                    I have read and agree to the Privacy Policy
                  </Text>
                </View>

                {isUpdating && (
                  <ActivityIndicator
                    size="small"
                    color={COLORS.primary}
                    style={styles.loader}
                  />
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
      </View>
      {/* Custom feedback modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.modalIconCircle,
                {
                  backgroundColor:
                    modalType === "success"
                      ? "rgba(18,144,130,0.15)"
                      : "rgba(248,113,113,0.12)",
                },
              ]}
            >
              {modalType === "success" ? (
                <Check size={28} color={COLORS.primary} strokeWidth={2.5} />
              ) : (
                <Text style={{ fontSize: 26, color: COLORS.danger }}>!</Text>
              )}
            </View>

            <Text style={styles.modalTitle}>{modalTitle}</Text>
            <Text style={styles.modalMessage}>{modalMessage}</Text>

            <TouchableOpacity
              style={[
                styles.modalButton,
                {
                  backgroundColor:
                    modalType === "success" ? COLORS.primary : COLORS.danger,
                },
              ]}
              activeOpacity={0.85}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ────────────────────────────────────────────────
   STYLES
──────────────────────────────────────────────── */
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "ios" ? 50 : 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  center: { flex: 1, alignItems: "center" },
  title: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.text,
  },

  policyBox: {
    flex: 1,
    marginHorizontal: 16,
    marginBottom: Platform.OS === "ios" ? 34 : 20,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },

  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 10,
    paddingTop: 24,
    paddingBottom: 32,
  },

  /* Document Header */
  docHeader: {
    marginBottom: 28,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  docBrand: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  docTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    lineHeight: 28,
    marginBottom: 6,
  },
  docVersion: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  docIntro: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },

  /* Sections */
  section: {
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionAccent: {
    width: 4,
    height: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    marginRight: 10,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    flex: 1,
  },

  item: {
    marginBottom: 16,
    paddingLeft: 14,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 4,
  },
  itemBody: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },

  bulletRow: {
    flexDirection: "row",
    marginTop: 6,
    paddingLeft: 4,
  },
  bulletDot: {
    fontSize: 14,
    color: COLORS.primary,
    marginRight: 8,
    lineHeight: 21,
  },
  bulletText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },

  /* Footer */
  docFooter: {
    marginTop: 12,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  footerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: "center",
    marginBottom: 2,
  },

  /* Checkbox Footer */
  boxFooter: {
    padding: 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent",
  },
  checkboxActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkboxTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  checkboxText: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: "500",
  },
  disabledText: {
    color: COLORS.textMuted,
  },
  loader: {
    marginLeft: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(3,5,8,0.78)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.card,
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
  },
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
  },
  modalButton: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  modalButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});
