import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Headset,
  User,
  Mail,
  Phone,
  Building2,
  Tag,
  MessageSquareText,
  MessageSquare,
  ChevronDown,
  Check,
  Send,
  CheckCircle2,
  ArrowLeft,
  X,
  FileText,
} from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";
import { POLICY_CONTENT } from "./policyContent";

type UserType = "staff" | "contractor" | "customer";

const POLICY_TITLES: Record<UserType, string> = {
  staff: "Staff Policy & Terms",
  contractor: "Resource Partner Agreement",
  customer: "Customer Terms of Service",
};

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

/* ────────────────────────────────────────────────
   POLICY CONTENT
──────────────────────────────────────────────── */
// Policy text lives in ONE shared file (policyContent.ts)

const INQUIRY_TYPES = [
  "General",
  "Hiring Support",
  "Candidate Support",
  "Billing",
  "Technical Issue",
  "Partnership",
] as const;

type InquiryType = (typeof INQUIRY_TYPES)[number];

interface FormState {
  name: string;
  email: string;
  phone: string;
  company: string;
  inquiry_type: InquiryType;
  subject: string;
  message: string;
}

const INITIAL_STATE: FormState = {
  name: "",
  email: "",
  phone: "",
  company: "",
  inquiry_type: "General",
  subject: "",
  message: "",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SupportScreen() {
  const navigation = useNavigation();

  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [agree, setAgree] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});

  const [userType, setUserType] = useState<UserType | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [policyModalVisible, setPolicyModalVisible] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchUser = async () => {
      try {
        const token = await getAuthToken();

        const userJson = await AsyncStorage.getItem("user");
        const storedUser = userJson ? JSON.parse(userJson) : null;
        const userId = storedUser?.id ?? storedUser?.user_id;

        if (!userId) {
          if (isMounted) setLoadingUser(false);
          return;
        }

        const res = await fetch(`${BASE_URL}/user-edit/${userId}`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        const json = await res.json();
        const rawType = json?.data?.user_type;
        const normalized = String(rawType || "")
          .toLowerCase()
          .trim();

        if (
          isMounted &&
          (normalized === "staff" ||
            normalized === "contractor" ||
            normalized === "customer")
        ) {
          setUserType(normalized as UserType);
        }
      } catch (err) {
        console.log("Failed to load user profile for policy lookup:", err);
      } finally {
        if (isMounted) setLoadingUser(false);
      }
    };

    fetchUser();
    return () => {
      isMounted = false;
    };
  }, []);

  const update = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) next.name = "Full name is required";
    if (!form.email.trim()) next.email = "Email is required";
    else if (!EMAIL_REGEX.test(form.email.trim()))
      next.email = "Enter a valid email";
    if (!form.subject.trim()) next.subject = "Subject is required";
    if (!form.message.trim()) next.message = "Please tell us what you need";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCheckboxPress = () => {
    if (agree) {
      setAgree(false);
      return;
    }

    if (loadingUser) {
      Alert.alert(
        "One moment",
        "Still loading your account details, please try again shortly.",
      );
      return;
    }

    if (!userType) {
      Alert.alert(
        "Couldn't load policy",
        "We couldn't determine your account type. Please check your connection and try again.",
      );
      return;
    }

    setPolicyModalVisible(true);
  };

  const confirmAgreeFromPolicy = () => {
    setAgree(true);
    setPolicyModalVisible(false);
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    if (!agree) {
      Alert.alert(
        "Consent required",
        "Please review and agree to the policy before sending your message.",
      );
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      company: form.company.trim(),
      inquiry_type: form.inquiry_type,
      subject: form.subject.trim(),
      message: form.message.trim(),
      source: "mobile-app-support",
      submitted_at: new Date().toISOString(),
    };

    try {
      setSubmitting(true);
      const res = await fetch(`${BASE_URL}/contact-us`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(
          errBody?.message || "Something went wrong. Please try again.",
        );
      }

      setSubmitted(true);
      setForm(INITIAL_STATE);
      setAgree(false);
    } catch (err: any) {
      Alert.alert(
        "Couldn't send message",
        err?.message || "Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    }
  };

  const Header = (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={handleBack}
        style={styles.backBtn}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <ArrowLeft size={20} color={COLORS.text} />
      </TouchableOpacity>
      <Text style={styles.headerTitle}>Support</Text>
      <View style={styles.headerSpacer} />
    </View>
  );

  if (submitted) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {Header}
        <View style={styles.successWrap}>
          <View style={styles.successIconRing}>
            <CheckCircle2 size={46} color={ACCENT_LIME} />
          </View>
          <Text style={styles.successTitle}>Message Sent</Text>
          <Text style={styles.successSubtitle}>
            Thanks for reaching out — our team will review your message and get
            back to you soon.
          </Text>
          <TouchableOpacity
            style={styles.successBtn}
            onPress={() => setSubmitted(false)}
            activeOpacity={0.85}
          >
            <Text style={styles.successBtnText}>Send Another Message</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const policy = userType ? POLICY_CONTENT[userType] : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {Header}

        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero */}
          <View style={styles.hero}>
            <View style={styles.heroIconWrap}>
              <Headset size={50} color={ACCENT_TEAL} />
            </View>
            <Text style={styles.heroTitle}>Send a Message</Text>
            <Text style={styles.heroSubtitle}>
              Tell us what you need and we'll route your message to the right
              team.
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <Row>
              <Field
                label="Full Name"
                required
                icon={<User size={14} color={COLORS.textMuted} />}
                placeholder="Enter your full name"
                value={form.name}
                onChangeText={(v) => update("name", v)}
                error={errors.name}
                half
              />
              <Field
                label="Email Address"
                required
                icon={<Mail size={14} color={COLORS.textMuted} />}
                placeholder="you@example.com"
                value={form.email}
                onChangeText={(v) => update("email", v)}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
                half
              />
            </Row>

            <Row>
              <Field
                label="Phone Number"
                icon={<Phone size={14} color={COLORS.textMuted} />}
                placeholder="Optional"
                value={form.phone}
                onChangeText={(v) => update("phone", v)}
                keyboardType="phone-pad"
                half
              />
              <Field
                label="Company"
                icon={<Building2 size={14} color={COLORS.textMuted} />}
                placeholder="Optional"
                value={form.company}
                onChangeText={(v) => update("company", v)}
                half
              />
            </Row>

            <Row>
              <View style={[styles.fieldWrap, styles.half]}>
                <Text style={styles.label}>Inquiry Type</Text>
                <TouchableOpacity
                  style={styles.inputRow}
                  activeOpacity={0.8}
                  onPress={() => setPickerOpen(true)}
                >
                  <Tag
                    size={14}
                    color={COLORS.textMuted}
                    style={styles.inputIcon}
                  />
                  <Text style={styles.inputText}>{form.inquiry_type}</Text>
                  <ChevronDown size={14} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <Field
                label="Subject"
                required
                icon={<MessageSquareText size={14} color={COLORS.textMuted} />}
                placeholder="What can we help with?"
                value={form.subject}
                onChangeText={(v) => update("subject", v)}
                error={errors.subject}
                half
              />
            </Row>

            {/* Message */}
            <View style={styles.fieldWrap}>
              <Text style={styles.label}>
                Message <Text style={styles.required}>*</Text>
              </Text>
              <View
                style={[
                  styles.inputRow,
                  styles.textAreaRow,
                  errors.message ? styles.inputError : null,
                ]}
              >
                <MessageSquare
                  size={14}
                  color={COLORS.textMuted}
                  style={[styles.inputIcon, { marginTop: 12 }]}
                />
                <TextInput
                  style={styles.textArea}
                  placeholder="Please include details such as timeline, role types, or account issue context."
                  placeholderTextColor={COLORS.textMuted}
                  value={form.message}
                  onChangeText={(v) => update("message", v)}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                />
              </View>
              {errors.message ? (
                <Text style={styles.errorText}>{errors.message}</Text>
              ) : null}
            </View>

            {/* Consent + Policy */}
            <Pressable style={styles.checkboxRow} onPress={handleCheckboxPress}>
              <View style={[styles.checkbox, agree && styles.checkboxChecked]}>
                {loadingUser ? (
                  <ActivityIndicator size="small" color={ACCENT_TEAL} />
                ) : (
                  agree && <Check size={14} color={ON_LIME} strokeWidth={3} />
                )}
              </View>
              <Text style={styles.checkboxLabel}>
                I agree to be contacted regarding my request.{" "}
                {userType && (
                  <Text
                    style={styles.policyLink}
                    onPress={() => setPolicyModalVisible(true)}
                  >
                    View {POLICY_TITLES[userType]}
                  </Text>
                )}
              </Text>
            </Pressable>

            {/* Submit */}
            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color={ON_PRIMARY} />
              ) : (
                <>
                  <Send size={16} color={ON_PRIMARY} />
                  <Text style={styles.submitBtnText}>Submit Message</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Inquiry Type Picker Modal */}
        <Modal
          visible={pickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setPickerOpen(false)}
        >
          <Pressable
            style={styles.modalOverlay}
            onPress={() => setPickerOpen(false)}
          >
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>Inquiry Type</Text>
              <FlatList
                data={INQUIRY_TYPES}
                keyExtractor={(item) => item}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.modalOption}
                    onPress={() => {
                      update("inquiry_type", item);
                      setPickerOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.modalOptionText,
                        item === form.inquiry_type &&
                          styles.modalOptionTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                    {item === form.inquiry_type && (
                      <Check size={18} color={ACCENT_LIME} />
                    )}
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => (
                  <View style={styles.modalSeparator} />
                )}
              />
            </View>
          </Pressable>
        </Modal>

        {/* Policy Modal */}
        <Modal
          visible={policyModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setPolicyModalVisible(false)}
        >
          <View style={styles.policyOverlay}>
            <View style={styles.policyModalWrap}>
              <View style={styles.policyHeader}>
                <FileText size={18} color={ACCENT_TEAL} />
                <Text style={styles.policyHeaderTitle} numberOfLines={1}>
                  {userType ? POLICY_TITLES[userType] : "Policy"}
                </Text>
                <TouchableOpacity
                  onPress={() => setPolicyModalVisible(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <X size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.policyScroll}
                contentContainerStyle={styles.policyScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {policy ? (
                  <>
                    <View style={styles.docHeader}>
                      <Text style={styles.docBrand}>STAFFOO PLATFORM</Text>
                      <Text style={styles.docTitle}>{policy.title}</Text>
                      <Text style={styles.docVersion}>{policy.version}</Text>
                      <Text style={styles.docIntro}>{policy.intro}</Text>
                    </View>

                    {policy.sections.map((section, sIdx) => (
                      <View key={sIdx} style={styles.section}>
                        <View style={styles.sectionHeader}>
                          <View style={styles.sectionAccent} />
                          <Text style={styles.sectionHeading}>
                            {section.heading}
                          </Text>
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

                    <View style={styles.docFooter}>
                      <Text style={styles.footerText}>
                        Staffoo • Capital Services Pty Ltd (ABN 48 613 317 838)
                      </Text>
                      <Text style={styles.footerText}>End of Document</Text>
                    </View>
                  </>
                ) : (
                  <View style={styles.pdfFallback}>
                    <ActivityIndicator color={ACCENT_TEAL} />
                  </View>
                )}
              </ScrollView>

              <TouchableOpacity
                style={styles.policyAgreeBtn}
                onPress={confirmAgreeFromPolicy}
                activeOpacity={0.85}
              >
                <Check size={16} color={ON_LIME} strokeWidth={3} />
                <Text style={styles.policyAgreeBtnText}>
                  I Have Read & Agree
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// Reusable pieces
// ─────────────────────────────────────────────────────────────
function Row({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

interface FieldProps {
  label: string;
  required?: boolean;
  icon: React.ReactNode;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  error?: string;
  half?: boolean;
}

function Field({
  label,
  required,
  icon,
  placeholder,
  value,
  onChangeText,
  keyboardType = "default",
  autoCapitalize = "sentences",
  error,
  half,
}: FieldProps) {
  return (
    <View style={[styles.fieldWrap, half && styles.half]}>
      <Text style={styles.label}>
        {label} {required && <Text style={styles.required}>*</Text>}
      </Text>
      <View style={[styles.inputRow, error ? styles.inputError : null]}>
        {icon}
        <TextInput
          style={[styles.inputText, styles.inputFlex]}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textMuted}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 48,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 12,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BORDER,
    paddingTop: 25,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  headerSpacer: {
    width: 38,
  },

  // Hero
  hero: {
    alignItems: "center",
    marginBottom: 16,
    marginTop: 6,
  },
  heroIconWrap: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: COLORS.tealGlow,
    borderWidth: 1,
    borderColor: "rgba(8, 127, 114, 0.30)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 18,
    paddingHorizontal: 10,
  },

  // Card
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    padding: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },

  row: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 4,
  },
  half: {
    flex: 1,
  },

  fieldWrap: {
    marginBottom: 12,
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  required: {
    color: COLORS.danger,
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: RAISED_BG,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    borderRadius: 8,
    paddingHorizontal: 6,
    height: 38,
    gap: 8,
  },
  inputError: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerBg,
  },
  inputIcon: {
    marginRight: 0,
  },
  inputText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "600",
  },
  inputFlex: {
    flex: 1,
    height: "100%",
  },

  textAreaRow: {
    height: undefined,
    minHeight: 110,
    alignItems: "flex-start",
    paddingVertical: 12,
  },
  textArea: {
    flex: 1,
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 18,
    fontWeight: "600",
  },

  errorText: {
    color: COLORS.danger,
    fontSize: 11,
    marginTop: 4,
  },

  checkboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 18,
    marginTop: 6,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    backgroundColor: RAISED_BG,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: ACCENT_LIME,
    borderColor: ACCENT_LIME,
  },
  checkboxLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
  policyLink: {
    color: ACCENT_LIME,
    fontWeight: "700",
    textDecorationLine: "underline",
  },

  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ACCENT_TEAL,
    borderRadius: 5,
    height: 40,
    shadowColor: ACCENT_TEAL,
    shadowOpacity: 0.35,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  submitBtnText: {
    color: ON_PRIMARY,
    fontSize: 14,
    fontWeight: "800",
  },

  // Success state
  successWrap: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  successIconRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166, 190, 78, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 8,
  },
  successSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  successBtn: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: RAISED_BG,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  successBtnText: {
    color: ACCENT_LIME,
    fontWeight: "700",
    fontSize: 14,
  },

  // Inquiry Type Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    paddingTop: 16,
    paddingBottom: 32,
    paddingHorizontal: 20,
    maxHeight: "60%",
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 8,
  },
  modalOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  modalOptionText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
  modalOptionTextActive: {
    color: ACCENT_LIME,
    fontWeight: "800",
  },
  modalSeparator: {
    height: 1,
    backgroundColor: RAISED_BORDER,
  },

  // Policy Modal
  policyOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  policyModalWrap: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    height: "88%",
    overflow: "hidden",
  },
  policyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BORDER,
    backgroundColor: COLORS.surface,
  },
  policyHeaderTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },

  policyScroll: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  policyScrollContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 32,
  },

  docHeader: {
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: RAISED_BORDER,
  },
  docBrand: {
    fontSize: 10,
    fontWeight: "800",
    color: ACCENT_TEAL,
    letterSpacing: 1.1,
    marginBottom: 4,
  },
  docTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    lineHeight: 22,
    marginBottom: 4,
  },
  docVersion: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 10,
    fontWeight: "600",
  },
  docIntro: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },

  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionAccent: {
    width: 4,
    height: 14,
    backgroundColor: ACCENT_TEAL,
    borderRadius: 2,
    marginRight: 8,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
    flex: 1,
  },

  item: {
    marginBottom: 12,
    paddingLeft: 12,
  },
  itemTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 3,
  },
  itemBody: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },

  bulletRow: {
    flexDirection: "row",
    marginTop: 4,
    paddingLeft: 4,
  },
  bulletDot: {
    fontSize: 12,
    color: ACCENT_LIME,
    marginRight: 6,
    lineHeight: 18,
  },
  bulletText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },

  docFooter: {
    marginTop: 6,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: RAISED_BORDER,
    alignItems: "center",
  },
  footerText: {
    fontSize: 10,
    color: COLORS.textMuted,
    textAlign: "center",
    marginBottom: 2,
  },

  pdfFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 200,
  },

  policyAgreeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ACCENT_LIME,
    height: 50,
    margin: 14,
    borderRadius: 14,
  },
  policyAgreeBtnText: {
    color: ON_LIME,
    fontSize: 15,
    fontWeight: "800",
  },
});
