import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Modal,
} from "react-native";
import {
  ChevronLeft,
  X,
  Check,
  HelpCircle,
  Sparkles,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRoute, useNavigation } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import { BASE_URL } from "../services/authApi";

const { width } = Dimensions.get("window");

type Question = {
  question: string;
  type: string;
  answer: string;
  optiona?: string | null;
  optionb?: string | null;
  optionc?: string | null;
  optiond?: string | null;
};

type QuestionnaireItem = {
  id: number;
  questionnaire_id: number;
  title: string;
  questionnaire: Question[];
  status?: string;
};

type RouteParams = {
  inductionId: number | string;
};

// ─── Theme Design System (Matching StaffInductionScreen & HomeScreen) ───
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

const PASS_MARKS = 80;

export default function InductionQuestionsScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { inductionId: routeInductionId } = route.params as RouteParams;

  const [induction, setInduction] = useState<QuestionnaireItem | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [shortAnswer, setShortAnswer] = useState("");
  const [userAnswers, setUserAnswers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [questionnaireId, setQuestionnaireId] = useState<number | null>(null);

  // Result screen state
  const [result, setResult] = useState<{
    marks: number;
    passed: boolean;
    canTryAgain: boolean;
    certificatePath: string | null;
  } | null>(null);

  // Custom modal states
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<"info" | "success" | "error">(
    "info",
  );
  const [alertAction, setAlertAction] = useState<(() => void) | null>(null);

  const currentQuestion = questions[currentIndex];
  const progress =
    questions.length > 0 ? ((currentIndex + 1) / questions.length) * 100 : 0;

  const showAlert = (
    title: string,
    message: string,
    type: "info" | "success" | "error" = "info",
    onPress?: () => void,
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setAlertAction(() => onPress || null);
    setAlertVisible(true);
  };

  useEffect(() => {
    loadUserAndFetchQuestions();
  }, [routeInductionId]);

  const loadUserAndFetchQuestions = async () => {
    try {
      setLoading(true);
      setError(null);

      const cachedUser = await AsyncStorage.getItem("user");
      if (!cachedUser) {
        setError("User session not found. Please login again.");
        return;
      }

      const parsedUser = JSON.parse(cachedUser);
      const uid =
        parsedUser?.id || parsedUser?.user?.id || parsedUser?.guard_id;

      if (!uid) {
        setError("User ID not found in session");
        return;
      }

      setUserId(uid);
      await fetchInductionQuestions(uid);
    } catch (err) {
      console.error("Error loading user:", err);
      setError("Failed to load user data");
    } finally {
      setLoading(false);
    }
  };

  const fetchInductionQuestions = async (currentUserId: string) => {
    try {
      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) {
        showAlert("Session Expired", "Please login again", "error");
        return;
      }

      const response = await fetch(
        `${BASE_URL}/get-questionnaire/${currentUserId}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        },
      );

      const data = await response.json();

      if (
        !data.success ||
        !Array.isArray(data.data) ||
        data.data.length === 0
      ) {
        setError("No questionnaires found");
        return;
      }

      const selectedInduction = data.data.find(
        (item: any) =>
          item.id === Number(routeInductionId) ||
          item.questionnaire_id === Number(routeInductionId),
      );

      if (!selectedInduction?.questionnaire?.length) {
        setError("Selected questionnaire not found or has no questions");
        return;
      }

      setInduction(selectedInduction);
      setQuestions(selectedInduction.questionnaire);
      setQuestionnaireId(selectedInduction.questionnaire_id);

      const initialAnswers = selectedInduction.questionnaire.map(() => ({
        selectedOption: null,
        shortAnswer: "",
      }));
      setUserAnswers(initialAnswers);
    } catch (err) {
      console.error("Fetch Error:", err);
      setError("Failed to load questions. Please try again.");
    }
  };

  const getOptions = (q: Question) => {
    if (
      q.type?.toLowerCase().includes("true") ||
      q.type?.toLowerCase().includes("false")
    ) {
      return [
        { label: "True", value: "1" },
        { label: "False", value: "2" },
      ];
    }
    const opts: { label: string; value: string }[] = [];
    if (q.optiona) opts.push({ label: q.optiona, value: "1" });
    if (q.optionb) opts.push({ label: q.optionb, value: "2" });
    if (q.optionc) opts.push({ label: q.optionc, value: "3" });
    if (q.optiond) opts.push({ label: q.optiond, value: "4" });
    return opts;
  };

  const handleSelect = (index: number) => {
    setSelectedOption(index);
    const updated = [...userAnswers];
    updated[currentIndex] = { ...updated[currentIndex], selectedOption: index };
    setUserAnswers(updated);
  };

  const handleShortAnswerChange = (text: string) => {
    setShortAnswer(text);
    const updated = [...userAnswers];
    updated[currentIndex] = { ...updated[currentIndex], shortAnswer: text };
    setUserAnswers(updated);
  };

  const calculateMarks = (): number => {
    let correctCount = 0;
    let totalGradedQuestions = 0;

    questions.forEach((question, index) => {
      if (question.type === "MCQs" || question.type === "True/False") {
        totalGradedQuestions++;
        const userAnswer = userAnswers[index];
        const correctAnswerIndex = parseInt(question.answer) - 1;
        if (userAnswer?.selectedOption === correctAnswerIndex) {
          correctCount++;
        }
      }
    });

    const percentage =
      totalGradedQuestions > 0
        ? (correctCount / totalGradedQuestions) * 100
        : 0;
    return Math.round(percentage);
  };

  const submitInduction = async () => {
    if (!userId) {
      showAlert("Error", "User ID not found", "error");
      return;
    }

    try {
      setSubmitting(true);
      const token = await AsyncStorage.getItem("@auth_token");

      if (!token) {
        showAlert("Session Expired", "Please login again", "error");
        return;
      }

      const marks = calculateMarks(); // still used for pass/fail UI only

      // Build answers: { 0: "1", 1: "1", ... }
      const answers: Record<string, string> = {};
      questions.forEach((question, index) => {
        const ua = userAnswers[index];
        if (question.type === "Short Question") {
          answers[String(index)] = (ua?.shortAnswer || "").trim();
        } else if (ua?.selectedOption != null) {
          answers[String(index)] = String(ua.selectedOption + 1);
        }
      });

      const payload = {
        questionnaire_id: Number(routeInductionId),
        guard_id: Number(userId),
        answers,
      };

      console.log("=== submit-guard-questionnaire payload ===");
      console.log(JSON.stringify(payload, null, 2));
      console.log("==========================================");

      const submitFormData = new FormData();
      submitFormData.append("guard_id", String(payload.guard_id));
      submitFormData.append(
        "questionnaire_id",
        String(payload.questionnaire_id),
      );
      Object.entries(answers).forEach(([key, value]) => {
        submitFormData.append(`answers[${key}]`, value);
      });

      const submitResponse = await fetch(
        `${BASE_URL}/submit-guard-questionnaire`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          body: submitFormData,
        },
      );

      const submitData = await submitResponse.json();

      console.log("=== submit-guard-questionnaire response ===");
      console.log("status:", submitResponse.status);
      console.log("body:", JSON.stringify(submitData, null, 2));
      console.log("===========================================");

      if (submitData.success) {
        const statusFormData = new FormData();
        statusFormData.append("guard_id", userId);
        statusFormData.append("id", questionnaireId?.toString() || "1");

        await fetch(`${BASE_URL}/update-induction-read-status`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          body: statusFormData,
        });

        const finalMarks =
          typeof submitData.marks === "number" ? submitData.marks : marks;
        const passed = submitData.status
          ? String(submitData.status).toLowerCase() !== "failed"
          : finalMarks >= PASS_MARKS;

        setResult({
          marks: finalMarks,
          passed,
          canTryAgain: submitData.can_try_again !== false,
          certificatePath: submitData.certificate_path ?? null,
        });
      } else {
        showAlert("Error", submitData.message || "Submission failed", "error");
      }
    } catch (err) {
      console.error("Submission Error:", err);
      showAlert("Error", "Failed to submit induction", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTryAgain = () => {
    setResult(null);
    setCurrentIndex(0);
    setSelectedOption(null);
    setShortAnswer("");
    setUserAnswers(
      questions.map(() => ({ selectedOption: null, shortAnswer: "" })),
    );
  };

  const capitalizeText = (text: string = "") =>
    text
      .toLowerCase()
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");

  const capitalizeSentence = (text: string = "") => {
    if (!text) return "";
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const handleNext = () => {
    if (currentQuestion.type === "Short Question") {
      if (!shortAnswer.trim()) {
        showAlert("Required", "Please enter your answer", "info");
        return;
      }
    } else {
      if (selectedOption === null) {
        showAlert("Required", "Please select an option", "info");
        return;
      }
    }

    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      const nextAnswer = userAnswers[currentIndex + 1];
      setSelectedOption(nextAnswer?.selectedOption ?? null);
      setShortAnswer(nextAnswer?.shortAnswer ?? "");
    } else {
      submitInduction();
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading Questions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || questions.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {error || "No questions available"}
          </Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.primaryButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (result) {
    const { marks, passed, canTryAgain } = result;
    const accent = passed ? COLORS.success : COLORS.danger;
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle="light-content"
          backgroundColor={COLORS.background}
        />
        <View style={styles.resultWrap}>
          <View style={[styles.resultCircle, { backgroundColor: accent }]}>
            {passed ? (
              <Check size={44} color={COLORS.textOnPrimary} strokeWidth={4} />
            ) : (
              <X size={44} color={COLORS.text} strokeWidth={4} />
            )}
          </View>

          <Text style={styles.resultScore}>{marks} / 100</Text>
          <Text style={[styles.resultMessage, { color: accent }]}>
            {passed
              ? "Congratulations — you passed!"
              : `You need ${PASS_MARKS} to pass — try again.`}
          </Text>

          <View style={styles.resultButtons}>
            {!passed && canTryAgain && (
              <TouchableOpacity
                style={styles.resultPrimaryBtn}
                onPress={handleTryAgain}
                activeOpacity={0.85}
              >
                <Text style={styles.resultPrimaryText}>Try Again</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.resultOutlineBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.85}
            >
              <Text style={styles.resultOutlineText}>Back to Inductions</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isShortQuestion = currentQuestion.type === "Short Question";
  const options = !isShortQuestion ? getOptions(currentQuestion) : [];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Hero Header Banner */}
      <View style={styles.fixedHeader}>
        <View style={styles.heroContainer}>
          <LinearGradient
            colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.glowEffectTeal} />
          <View pointerEvents="none" style={styles.glowEffectLime} />

          <View style={styles.headerRow}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButtonCircle}
              activeOpacity={0.8}
            >
              <ChevronLeft size={20} color={COLORS.text} />
            </TouchableOpacity>

            <View style={styles.badgePillHeader}>
              <Sparkles size={12} color={COLORS.lime} />
              <Text style={styles.badgePillText}>
                Question {currentIndex + 1} of {questions.length}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButtonCircle}
              activeOpacity={0.8}
            >
              <X size={20} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          {/* Progress Bar inside Hero */}
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Induction Title */}
        <Text style={styles.inductionTitle}>
          {capitalizeText(induction?.title || "")}
        </Text>

        {/* Question Card */}
        <View style={styles.questionCard}>
          <View style={styles.questionTypeRow}>
            <View style={styles.typeBadge}>
              <HelpCircle size={12} color={COLORS.primaryLight} />
              <Text style={styles.typeText}>{currentQuestion.type}</Text>
            </View>
          </View>

          <Text style={styles.questionText}>
            {capitalizeSentence(currentQuestion.question)}
          </Text>
        </View>

        {/* Short Answer */}
        {isShortQuestion ? (
          <View style={styles.shortAnswerBox}>
            <TextInput
              style={styles.shortAnswerInput}
              placeholder="Type your answer here..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={5}
              value={shortAnswer}
              onChangeText={handleShortAnswerChange}
            />
          </View>
        ) : (
          /* Options */
          <View style={styles.optionsList}>
            {options.map((option, index) => {
              const isSelected = selectedOption === index;
              return (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.85}
                  style={[
                    styles.optionCard,
                    isSelected && styles.optionCardSelected,
                  ]}
                  onPress={() => handleSelect(index)}
                >
                  <View
                    style={[
                      styles.radioOuter,
                      isSelected && styles.radioOuterSelected,
                    ]}
                  >
                    {isSelected && <View style={styles.radioInner} />}
                  </View>

                  <Text
                    style={[
                      styles.optionLabel,
                      isSelected && styles.optionLabelSelected,
                    ]}
                  >
                    {capitalizeSentence(option.label)}
                  </Text>

                  {isSelected && (
                    <View style={styles.checkIcon}>
                      <Check
                        size={14}
                        color={COLORS.textOnPrimary}
                        strokeWidth={3}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Footer / Next Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.nextButton,
            (isShortQuestion ? !shortAnswer.trim() : selectedOption === null) &&
              styles.nextButtonDisabled,
          ]}
          onPress={handleNext}
          disabled={
            submitting ||
            (isShortQuestion ? !shortAnswer.trim() : selectedOption === null)
          }
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.textOnPrimary} />
          ) : (
            <Text style={styles.nextButtonText}>
              {currentIndex === questions.length - 1
                ? "Finish Induction"
                : "Next Question"}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Custom Alert Modal */}
      <Modal
        visible={alertVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View
              style={[
                styles.modalIconWrap,
                {
                  backgroundColor:
                    alertType === "success"
                      ? COLORS.successBg
                      : alertType === "error"
                      ? COLORS.dangerBg
                      : COLORS.primaryGlow,
                  borderColor:
                    alertType === "success"
                      ? COLORS.successBorder
                      : alertType === "error"
                      ? COLORS.dangerBorder
                      : COLORS.primaryBorder,
                },
              ]}
            >
              {alertType === "success" ? (
                <Check size={26} color={COLORS.success} />
              ) : (
                <HelpCircle size={26} color={COLORS.primaryLight} />
              )}
            </View>

            <Text style={styles.modalTitle}>{alertTitle}</Text>
            <Text style={styles.modalMessage}>{alertMessage}</Text>

            <TouchableOpacity
              style={[
                styles.modalButton,
                alertType === "success" && { backgroundColor: COLORS.success },
                alertType === "error" && { backgroundColor: COLORS.danger },
              ]}
              onPress={() => {
                setAlertVisible(false);
                if (alertAction) alertAction();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.modalButtonText}>
                {alertType === "success"
                  ? "Done"
                  : alertType === "error"
                  ? "Okay"
                  : "Got it"}
              </Text>
            </TouchableOpacity>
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
    paddingTop: 25,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  errorText: {
    fontSize: 15,
    color: COLORS.danger,
    textAlign: "center",
    marginBottom: 20,
    fontWeight: "600",
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryButtonText: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 14,
  },

  // Hero Header
  fixedHeader: {
    backgroundColor: COLORS.background,
  },
  heroContainer: {
    paddingTop: 12,
    paddingBottom: 20,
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  backButtonCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  badgePillHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: COLORS.limeBorder,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  badgePillText: {
    color: COLORS.lime,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 3,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.lime,
    borderRadius: 3,
  },

  // Content Scroll
  scrollContent: {
    padding: 16,
    paddingBottom: 110,
  },
  inductionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    textAlign: "center",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },

  // Question Card
  questionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  questionTypeRow: {
    marginBottom: 4,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryGlow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  typeText: {
    color: COLORS.primaryLight,
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  questionText: {
    fontSize: 16,
    lineHeight: 24,
    color: COLORS.text,
    fontWeight: "700",
  },

  // Short Answer Input
  shortAnswerBox: {
    marginBottom: 20,
  },
  shortAnswerInput: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    fontSize: 12,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    minHeight: 140,
    textAlignVertical: "top",
  },

  // Options List
  optionsList: {
    gap: 8,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  optionCardSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryGlow,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.textMuted,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  radioOuterSelected: {
    borderColor: COLORS.primaryLight,
    backgroundColor: COLORS.primaryGlow,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.primaryLight,
  },
  optionLabel: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    fontWeight: "600",
  },
  optionLabelSelected: {
    color: COLORS.text,
    fontWeight: "700",
  },
  checkIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 10,
  },

  // Footer / Next Button
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.background,
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  nextButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  nextButtonDisabled: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.cardBorder,
    opacity: 0.6,
  },
  nextButtonText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },

  // Result screen
  resultWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  resultCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
  },
  resultScore: {
    fontSize: 36,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 10,
  },
  resultMessage: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 32,
  },
  resultButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  resultPrimaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    paddingHorizontal: 28,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  resultPrimaryText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  resultOutlineBtn: {
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    backgroundColor: "transparent",
  },
  resultOutlineText: {
    color: COLORS.primaryLight,
    fontSize: 15,
    fontWeight: "800",
  },

  // Custom Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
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
  modalButton: {
    width: "100%",
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  modalButtonText: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 13.5,
  },
});
