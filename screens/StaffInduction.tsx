import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Alert,
  FlatList,
  StyleSheet,
  Image,
  ActivityIndicator,
  Modal,
  Linking,
} from "react-native";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle,
  FileQuestion,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LinearGradient from "react-native-linear-gradient";
import { BASE_URL, getAuthToken } from "../services/authApi";

// ─── Theme Design System (Matching HomeScreen & AcceptedJobsScreen) ───────
const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryGlow: "rgba(8,127,114,0.22)",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166,190,78,0.16)",
  limeBorder: "rgba(166,190,78,0.40)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  successBg: "rgba(52,200,138,0.14)",
  successBorder: "rgba(52,200,138,0.32)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.10)",
  warningBorder: "rgba(245,166,35,0.32)",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  dangerBorder: "rgba(248,113,113,0.32)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
  textOnPrimary: "#050807",
};

const isFailed = (status: string = "") => status.toLowerCase() === "failed";

const isCompleted = (status: string = "") =>
  ["completed", "passed"].includes(status.toLowerCase());

export default function StaffInductionScreen({
  navigation,
}: {
  navigation: any;
}) {
  const [inductions, setInductions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [user, setUser] = useState<any>(null);
  const [profileImage, setProfileImage] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedInduction, setSelectedInduction] = useState<any>(null);
  const [isAlreadyCompleted, setIsAlreadyCompleted] = useState(false);

  useEffect(() => {
    loadUserAndInductions();
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      loadUserAndInductions();
    });
    return unsubscribe;
  }, [navigation]);

  const loadUserAndInductions = async () => {
    try {
      setLoading(true);
      setError(null);
      const cachedUserId = await AsyncStorage.getItem("@user_id");
      const cachedUser = await AsyncStorage.getItem("user");
      const token = await getAuthToken();
      if (!token) {
        setError("Session expired. Please login again.");
        setLoading(false);
        return;
      }
      let userId: string | null = cachedUserId || null;
      if (cachedUser) {
        const parsedUser = JSON.parse(cachedUser);
        setUser(parsedUser);
        userId =
          userId ||
          parsedUser?.id ||
          parsedUser?.user?.id ||
          parsedUser?.staff?.id ||
          parsedUser?.contractor?.id ||
          parsedUser?.customer?.id ||
          parsedUser?.guard_id ||
          null;
        let imageUri: string | null = null;
        if (parsedUser?.user_type === "staff") {
          imageUri = parsedUser?.staff?.profile_image;
        } else if (parsedUser?.user_type === "contractor") {
          imageUri = parsedUser?.contractor?.profile_image;
        } else if (parsedUser?.user_type === "customer") {
          imageUri =
            parsedUser?.customer?.profile_image || parsedUser?.profile_image;
        }
        if (imageUri) {
          const fullImage = imageUri.startsWith("http")
            ? imageUri
            : `https://apis-staging.staffoo.com.au/storage/${imageUri}`;
          setProfileImage(fullImage);
        }
      }

      if (!userId) {
        setError("User ID not found. Please login again.");
        setLoading(false);
        return;
      }

      await fetchInductions(userId, token);
    } catch (err) {
      console.log("LOAD INDUCTION ERROR:", err);
      setError("Failed to load data");
      setLoading(false);
    }
  };

  const fetchInductions = async (userId: string, token: string) => {
    try {
      const response = await fetch(`${BASE_URL}/get-questionnaire/${userId}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      const data = await response.json();
      if (
        !data.success ||
        !Array.isArray(data.data) ||
        data.data.length === 0
      ) {
        setInductions([]);
        return;
      }

      const formatted = data.data
        .sort(
          (a: any, b: any) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .map((item: any) => ({
          id: item.id,
          title: item.title,
          subtitle: item.sub_heading?.[0] || "",
          status: item.status || "pending",
          marks: item.marks ?? item.score ?? null,
          questions: item.questionnaire?.length || 0,
          certificatePath: item.certificate_path || null,
          date: item.created_at
            ? new Date(item.created_at).toLocaleDateString("en-AU", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "Recently Added",
          questionnaire: item.questionnaire,
          created_at: item.created_at,
        }));

      setInductions(formatted);
    } catch (err) {
      setError("Failed to load inductions");
      setInductions([]);
    } finally {
      setLoading(false);
    }
  };

  const capitalizeText = (text: string = "") => {
    return text
      .toLowerCase()
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const getInitials = (name: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ").filter(Boolean);
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return parts[0][0].toUpperCase() + parts[parts.length - 1][0].toUpperCase();
  };

  const handleStartInduction = (item: any) => {
    const done = isCompleted(item.status);
    setSelectedInduction(item);
    setIsAlreadyCompleted(done);
    setModalVisible(true);
  };

  const openCertificate = async (url?: string | null) => {
    if (!url) {
      Alert.alert("Certificate", "Certificate is not available yet.");
      return;
    }
    try {
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert("Certificate", "Unable to open the certificate link.");
    }
  };

  const userName = capitalizeText(
    user?.name ||
      user?.staff?.name ||
      user?.contractor?.name ||
      user?.customer?.name ||
      "User",
  );

  const renderInductionItem = ({ item }: { item: any }) => {
    const done = isCompleted(item.status);
    const failed = isFailed(item.status);
    const score =
      item.marks != null ? Math.round(Number(item.marks)) : failed ? 0 : 100;

    return (
      <TouchableOpacity
        activeOpacity={0.9}
        style={styles.inductionCard}
        onPress={() => handleStartInduction(item)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardIcon}>
            <BookOpen size={20} color={COLORS.primaryLight} />
          </View>

          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {capitalizeText(item.title)}
            </Text>
            <Text style={styles.cardDate}>{item.date}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              done
                ? styles.completedBadge
                : failed
                ? styles.failedBadge
                : styles.pendingBadge,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                {
                  color: done
                    ? COLORS.success
                    : failed
                    ? COLORS.danger
                    : COLORS.warning,
                },
              ]}
            >
              {done
                ? `PASSED (${score}/100)`
                : failed
                ? `FAILED (${score}/100)`
                : "PENDING"}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardFooter}>
          <View style={styles.questionsBox}>
            <FileQuestion size={16} color={COLORS.textSecondary} />
            <Text style={styles.questionsText}>
              {item.questions} {item.questions === 1 ? "Question" : "Questions"}
            </Text>
          </View>

          {!done && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleStartInduction(item)}
            >
              <Text style={styles.actionButtonText}>
                {failed ? "Try Again" : "Start"}
              </Text>
            </TouchableOpacity>
          )}

          {done && !!item.certificatePath && (
            <TouchableOpacity
              style={[styles.actionButton, styles.certButton]}
              activeOpacity={0.85}
              onPress={() => openCertificate(item.certificatePath)}
            >
              <Text style={styles.actionButtonText}>Certificate</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading inductions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const completedCount = inductions.filter((i) => isCompleted(i.status)).length;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Hero Header Banner */}
      <View style={styles.fixedHeader}>
        <LinearGradient
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroContainer}
        >
          <View pointerEvents="none" style={styles.glowEffectTeal} />
          <View pointerEvents="none" style={styles.glowEffectLime} />

          {/* Row 1: Back button + greeting text in one row */}
          <View style={styles.heroHeaderTopRow}>
            <TouchableOpacity
              style={styles.backButtonCircle}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={COLORS.text} />
            </TouchableOpacity>

            <View style={styles.headerTextWrap}>
              <Text style={styles.greeting} numberOfLines={1}>
                Hello, {userName}
              </Text>
              <Text style={styles.welcomeSubtitle} numberOfLines={2}>
                Complete your compliance & training inductions below.
              </Text>
            </View>
          </View>

          <View style={styles.metricsContainer}>
            <View style={styles.metricCard}>
              <View style={styles.metricIconWrap}>
                <BookOpen size={14} color={COLORS.lime} />
              </View>
              <View>
                <Text style={styles.metricLabel}>TOTAL ASSIGNED</Text>
                <Text style={styles.metricValue}>{inductions.length}</Text>
              </View>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCard}>
              <View style={styles.metricIconWrap}>
                <CheckCircle size={14} color={COLORS.success} />
              </View>
              <View>
                <Text style={styles.metricLabel}>COMPLETED</Text>
                <Text style={styles.metricValue}>{completedCount}</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {error && <Text style={styles.errorText}>{error}</Text>}

        {inductions.length > 0 ? (
          <>
            <View style={styles.sectionHeaderWrap}>
              <View style={styles.sectionHeaderBar} />
              <Text style={styles.sectionTitle}>Available Inductions</Text>
            </View>

            <FlatList
              data={inductions}
              renderItem={renderInductionItem}
              keyExtractor={(item, index) => `${item.id || index}`}
              scrollEnabled={false}
            />
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBox}>
              <BookOpen size={28} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.emptyText}>No induction programs found.</Text>
          </View>
        )}
      </ScrollView>

      {/* Custom Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.modalIconWrap,
                {
                  backgroundColor: isAlreadyCompleted
                    ? COLORS.successBg
                    : COLORS.primaryGlow,
                  borderColor: isAlreadyCompleted
                    ? COLORS.successBorder
                    : COLORS.primaryBorder,
                },
              ]}
            >
              {isAlreadyCompleted ? (
                <CheckCircle size={26} color={COLORS.success} />
              ) : (
                <BookOpen size={26} color={COLORS.primaryLight} />
              )}
            </View>

            <Text style={styles.modalTitle}>
              {isAlreadyCompleted
                ? "Already Completed"
                : capitalizeText(selectedInduction?.title || "Induction")}
            </Text>

            <Text style={styles.modalMessage}>
              {isAlreadyCompleted
                ? "You have already passed this training induction successfully."
                : `This module contains ${selectedInduction?.questions || 0} ${
                    selectedInduction?.questions === 1
                      ? "question"
                      : "questions"
                  }.\nAre you ready to begin?`}
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              {isAlreadyCompleted && !!selectedInduction?.certificatePath && (
                <TouchableOpacity
                  style={styles.modalStartBtn}
                  onPress={() => {
                    setModalVisible(false);
                    openCertificate(selectedInduction?.certificatePath);
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalStartText}>Certificate</Text>
                </TouchableOpacity>
              )}

              {!isAlreadyCompleted && (
                <TouchableOpacity
                  style={styles.modalStartBtn}
                  onPress={() => {
                    setModalVisible(false);
                    navigation.navigate("InductionQuestions", {
                      inductionId: selectedInduction?.id,
                    });
                  }}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalStartText}>Start Now</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  fixedHeader: {
    backgroundColor: COLORS.background,
  },
  heroContainer: {
    paddingTop: 30,
    paddingBottom: 15,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 6,
  },
  glowEffectTeal: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: COLORS.primaryGlow,
    top: -110,
    right: -60,
  },
  glowEffectLime: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.limeGlow,
    bottom: -80,
    left: -40,
  },

  headerTitleCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  headerUserNameText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  avatarSmall: { width: 32, height: 32, borderRadius: 16 },
  initialsAvatarSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  initialsTextSmall: { color: COLORS.text, fontSize: 10, fontWeight: "800" },
  welcomeSection: {
    marginBottom: 16,
  },

  metricsContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  metricCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metricIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: "800",
    color: COLORS.textMuted,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 12,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 60,
  },
  sectionHeaderWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  sectionHeaderBar: {
    width: 4,
    height: 18,
    borderRadius: 4,
    backgroundColor: COLORS.lime,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.2,
  },
  inductionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "700",
    lineHeight: 18,
  },
  cardDate: {
    color: COLORS.textMuted,
    marginTop: 4,
    fontSize: 10.5,
    fontWeight: "600",
  },
  cardDivider: {
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginVertical: 12,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  questionsBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  questionsText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  actionButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  certButton: {
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  actionButtonText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12.5,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  completedBadge: {
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
  },
  pendingBadge: {
    backgroundColor: COLORS.warningBg,
    borderColor: COLORS.warningBorder,
  },
  failedBadge: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  errorText: {
    color: COLORS.danger,
    textAlign: "center",
    marginBottom: 14,
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.85)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  modalIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 8,
  },
  modalMessage: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    width: "100%",
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
  },
  modalCancelText: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 13.5,
  },
  modalStartBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
  },
  modalStartText: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 13.5,
  },
  heroHeaderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  backButtonCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  greeting: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: -0.3,
    marginBottom: 2,
  },
  welcomeSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: "500",
    lineHeight: 17,
  },
});
