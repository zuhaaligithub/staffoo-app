import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  ScrollView,
  Animated,
  useWindowDimensions,
  Modal,
  StatusBar,
} from "react-native";
import { Linking, Modal as RNModal } from "react-native";
import {
  Phone,
  Building2,
  FileText,
  UserRound,
  Mail,
  Lock as LockIcon,
  Eye,
  EyeOff,
  Check,
  X,
  Circle,
  CheckCircle,
} from "lucide-react-native";

import Toast from "react-native-toast-message";
import { registerUser } from "../services/authApi";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LinearGradient from "react-native-linear-gradient";
import { getSignUpPolicyText, getPolicyVersionLine } from "./policyContent";

const LOGO = require("../assets/staffoo.png");

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",

  cardBorder: "rgba(255,255,255,0.10)",

  primary: "#129082",
  primaryDark: "#087F72",
  primaryGlow: "rgba(18,144,130,0.25)",

  text: "#FFFFFF",
  textSecondary: "#C4D0CE",
  textMuted: "#8A9A97",
  danger: "#F87171",

  success: "#087F72",
  warning: "#F59E0B",

  heroBg1: "#0F1514",
  heroBg2: "#050807",

  surface2: "#141C1B",
  border: "rgba(255,255,255,0.08)",
};

/* ------------------------------------------------------------------ */
/*  Legal documents — one per account type                             */
/* ------------------------------------------------------------------ */

// Shown when Account Type = "Client" (customer)
const CLIENT_TERMS_TEXT = getSignUpPolicyText("customer");

// Shown when Account Type = "Staff"
const STAFF_TERMS_TEXT = getSignUpPolicyText("staff");

// Shown when Account Type = "Resource Partner" (contractor)
const RESOURCE_PARTNER_TERMS_TEXT = getSignUpPolicyText("contractor");

/* ------------------------------------------------------------------ */
/*  Per-account-type document config                                  */
/* ------------------------------------------------------------------ */

type UserType = "staff" | "customer" | "contractor";

const POLICY_CONFIG: Record<
  UserType,
  {
    linkLabel: string;
    modalTitle: string;
    modalSubtitle: string;
    versionLine: string;
    body: string;
    acceptLabel: string;
  }
> = {
  customer: {
    linkLabel: "Client Terms & Conditions",
    modalTitle: "Client Terms of Service",
    modalSubtitle: "Customer / Client Booking Agreement",
    versionLine: getPolicyVersionLine("customer"),
    body: CLIENT_TERMS_TEXT,
    acceptLabel: "I Accept the Client Terms of Service",
  },
  staff: {
    linkLabel: "Staff Terms & Conditions",
    modalTitle: "Staff Terms & Conditions",
    modalSubtitle: "Internal & External Staff",
    versionLine: getPolicyVersionLine("staff"),
    body: STAFF_TERMS_TEXT,
    acceptLabel: "I Accept the Staff Terms & Conditions",
  },
  contractor: {
    linkLabel: "Resource Partner Terms & Conditions",
    modalTitle: "Resource Partner Agreement",
    modalSubtitle: "Resource Partner & Subcontractor Agreement",
    versionLine: getPolicyVersionLine("contractor"),
    body: RESOURCE_PARTNER_TERMS_TEXT,
    acceptLabel: "I Accept the Resource Partner Agreement",
  },
};

type ParsedSection = {
  number: string;
  title: string;
  body: string;
};

/** Splits a legal document into numbered sections for highlighted rendering.
 *  Any text before the first numbered heading is kept as an intro section.
 */
const parseLegalSections = (raw: string): ParsedSection[] => {
  const sectionRegex =
    /(?:^|\n)(\d+(?:\.\d+)*)\.\s+([A-Z][A-Z0-9 &\/,–\-\(\)]+)(?=\n|$)/g;

  const matches: { index: number; number: string; title: string }[] = [];
  let m: RegExpExecArray | null;

  while ((m = sectionRegex.exec(raw)) !== null) {
    matches.push({
      index: m.index + (m[0].startsWith("\n") ? 1 : 0),
      number: m[1],
      title: m[2].trim(),
    });
  }

  if (matches.length === 0) {
    return [{ number: "", title: "", body: raw.trim() }];
  }

  const sections: ParsedSection[] = [];

  // Intro text before the first numbered section
  const firstMatchIndex = matches[0].index;
  if (firstMatchIndex > 0) {
    const introBody = raw.slice(0, firstMatchIndex).trim();
    if (introBody) {
      sections.push({
        number: "",
        title: "",
        body: introBody,
      });
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const next = matches[i + 1];

    const start =
      current.index + current.number.length + 2 + current.title.length;
    const end = next ? next.index : raw.length;

    const body = raw.slice(start, end).trim();

    sections.push({
      number: current.number,
      title: current.title,
      body,
    });
  }

  return sections;
};

export default function SignUpScreen({ navigation }: { navigation: any }) {
  const [userType, setUserType] = useState<UserType | null>(null);
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const scale = (size: number) => (width / 375) * size;
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState(""); // Optional
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [nameFocused, setNameFocused] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmFocused, setConfirmFocused] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);

  // Active policy document for the currently selected account type.
  // Falls back to the customer document only for label purposes before
  // a type has been chosen (the checkbox/link are disabled until then).
  const activePolicy = POLICY_CONFIG[userType ?? "customer"];

  useEffect(() => {
    if (Platform.OS === "android") {
      GoogleSignin.configure({
        webClientId:
          "224693258602-a6q3lng2a3c8kte6p0llbu9iiduoiqtq.apps.googleusercontent.com",
      });
    }
  }, []);
  const parsedSections = useMemo(
    () => parseLegalSections(activePolicy.body),
    [activePolicy.body],
  );
  const validatePassword = (password: string) => {
    const passwordRegex = /^(?=.*[A-Za-z])(?=.*[\W_]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return {
        valid: false,
        message:
          "Password must contain at least 8 characters, 1 letter & 1 special character",
      };
    }

    return {
      valid: true,
      message: "",
    };
  };

  const passwordValidation = validatePassword(password);

  const handleUserTypeChange = (newType: UserType) => {
    if (newType === userType) return;
    setUserType(newType);
    setAcceptedPolicy(false); // must re-accept the correct document
  };

  const getDisplayName = (type: UserType) => {
    if (type === "customer") return "Client";
    if (type === "staff") return "Staff";
    return "Resource Partner";
  };

  const handleSignUp = async () => {
    if (!acceptedPolicy) {
      return Toast.show({
        type: "error",
        text1: "Please accept the Privacy Policy & Terms",
      });
    }

    if (!name.trim())
      return Toast.show({ type: "error", text1: "Name is required" });
    if (!email.trim() || !email.includes("@"))
      return Toast.show({ type: "error", text1: "Valid email is required" });

    const passwordRegex = /^(?=.*[A-Za-z])(?=.*[\W_]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return Toast.show({
        type: "error",
        text1: "Weak Password",
        text2:
          "Password must contain at least 8 characters, 1 letter and 1 special character",
      });
    }
    if (password !== confirmPassword)
      return Toast.show({ type: "error", text1: "Passwords do not match" });
    if (!userType) {
      return Toast.show({
        type: "error",
        text1: "Please select account type",
      });
    }

    const payload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      password_confirmation: confirmPassword,
      user_type: userType,
      phone: phone.trim() || undefined,
    };

    setLoading(true);
    try {
      const response = await registerUser(payload);

      // ✅ Show verification modal
      setRegisteredEmail(email.trim().toLowerCase());
      setShowVerifyModal(true);

      Toast.show({
        type: "success",
        text1: "Account created successfully!",
        text2: "Please verify your Email",
      });
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Registration failed",
        text2: error?.message || "Please try again later",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenGmail = async () => {
    try {
      if (Platform.OS === "android") {
        await Linking.openURL("android-app://com.google.android.gm");
      } else {
        const url = "googlegmail://";
        const supported = await Linking.canOpenURL(url);
        if (supported) {
          await Linking.openURL(url);
        } else {
          await Linking.openURL("message://");
        }
      }
    } catch (error) {
      console.log("Failed to open Gmail app:", error);
    }
  };

  const UserTypeOption = ({ type }: { type: UserType }) => {
    const isSelected = userType === type;
    const label = getDisplayName(type);

    return (
      <TouchableOpacity
        style={[styles.radioOption, isSelected && styles.radioOptionSelected]}
        onPress={() => handleUserTypeChange(type)}
        activeOpacity={0.85}
      >
        <View style={styles.radioIconWrapper}>
          {isSelected ? (
            <CheckCircle size={18} color={COLORS.primary} />
          ) : (
            <Circle size={18} color={COLORS.textMuted} />
          )}
        </View>

        <Text
          style={[styles.radioText, isSelected && styles.radioTextSelected]}
        >
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.orbTopRight}>
          <LinearGradient
            colors={[COLORS.primaryGlow, "transparent"]}
            start={{ x: 0.25, y: 0.15 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={styles.orbBottomLeft}>
          <LinearGradient
            colors={[COLORS.primaryGlow, "transparent"]}
            start={{ x: 0.7, y: 0.8 }}
            end={{ x: 0, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={styles.ringOutline} />
        <View style={styles.dotAccent1} />
        <View style={styles.dotAccent2} />
        <View style={styles.dotAccent3} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: isTablet ? width * 0.25 : 24,
            paddingBottom: 24,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.logoContainer}>
            <View style={styles.logoGlow} pointerEvents="none" />
            <Image
              source={LOGO}
              resizeMode="contain"
              style={{ width: width * 0.6, height: width * 0.17 }}
            />
            <Text style={[styles.subtitle, { fontSize: scale(14) }]}>
              Create your account to get started.
            </Text>
          </View>

          <Animated.View style={[styles.formCard, { opacity: fadeAnim }]}>
            {/* Name */}
            <Text style={[styles.label, { fontSize: scale(12) }]}>
              Full Name <Text style={{ color: "red" }}>*</Text>
            </Text>
            <View
              style={[
                styles.inputContainer,
                nameFocused && styles.inputContainerFocused,
              ]}
            >
              <View style={styles.inputInner}>
                <View style={styles.inputIconBadge}>
                  <UserRound size={16} color={COLORS.primary} />
                </View>
                <TextInput
                  style={[styles.input, { color: COLORS.text }]}
                  placeholder="Full name"
                  placeholderTextColor={COLORS.textMuted}
                  value={name}
                  onFocus={() => setNameFocused(true)}
                  onBlur={() => setNameFocused(false)}
                  onChangeText={setName}
                />
              </View>
            </View>

            {/* Email */}
            <Text style={[styles.label, { fontSize: scale(12) }]}>
              Email Address <Text style={{ color: "red" }}>*</Text>
            </Text>
            <View
              style={[
                styles.inputContainer,
                emailFocused && styles.inputContainerFocused,
              ]}
            >
              <View style={styles.inputInner}>
                <View style={styles.inputIconBadge}>
                  <Mail size={16} color={COLORS.primary} />
                </View>
                <TextInput
                  style={[styles.input, { color: COLORS.text }]}
                  placeholder="your@email.com"
                  placeholderTextColor={COLORS.textMuted}
                  value={email}
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setEmailFocused(false)}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            {/* Password */}
            <Text style={[styles.label, { fontSize: scale(12) }]}>
              Password <Text style={{ color: "red" }}>*</Text>
            </Text>
            <View
              style={[
                styles.inputContainer,
                passwordFocused && styles.inputContainerFocused,
              ]}
            >
              <View style={styles.inputInner}>
                <View style={styles.inputIconBadge}>
                  <LockIcon size={16} color={COLORS.primary} />
                </View>
                <TextInput
                  style={[styles.input, { color: COLORS.text }]}
                  placeholder="At least 8 characters"
                  placeholderTextColor={COLORS.textMuted}
                  value={password}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {showPassword ? (
                    <Eye size={22} color="#7B8B88" />
                  ) : (
                    <EyeOff size={22} color="#7B8B88" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
            {password.length > 0 && !passwordValidation.valid && (
              <Text style={styles.passwordError}>
                {passwordValidation.message}
              </Text>
            )}

            {/* Confirm Password */}
            <Text style={[styles.label, { fontSize: scale(12) }]}>
              Confirm Password <Text style={{ color: "red" }}>*</Text>
            </Text>
            <View
              style={[
                styles.inputContainer,
                confirmFocused && styles.inputContainerFocused,
              ]}
            >
              <View style={styles.inputInner}>
                <View style={styles.inputIconBadge}>
                  <LockIcon size={16} color={COLORS.primary} />
                </View>
                <TextInput
                  style={[styles.input, { color: COLORS.text }]}
                  placeholder="Confirm password"
                  placeholderTextColor={COLORS.textMuted}
                  value={confirmPassword}
                  onFocus={() => setConfirmFocused(true)}
                  onBlur={() => setConfirmFocused(false)}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {showConfirmPassword ? (
                    <Eye size={22} color="#7B8B88" />
                  ) : (
                    <EyeOff size={22} color="#7B8B88" />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* Phone */}
            <Text style={[styles.label, { fontSize: scale(12) }]}>
              Phone Number (Optional)
            </Text>
            <View
              style={[
                styles.inputContainer,
                phoneFocused && styles.inputContainerFocused,
              ]}
            >
              <View style={styles.inputInner}>
                <View style={styles.inputIconBadge}>
                  <Phone size={16} color={COLORS.primary} />
                </View>
                <TextInput
                  style={[styles.input, { color: COLORS.text }]}
                  placeholder="Phone number"
                  placeholderTextColor={COLORS.textMuted}
                  value={phone}
                  onFocus={() => setPhoneFocused(true)}
                  onBlur={() => setPhoneFocused(false)}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            {/* Account Type */}
            <Text style={[styles.label, { fontSize: scale(12) }]}>
              Select Account Type <Text style={{ color: "red" }}>*</Text>
            </Text>
            <View style={styles.radioContainer}>
              <View style={styles.radioRow}>
                <UserTypeOption type="customer" />
                <UserTypeOption type="staff" />
                <UserTypeOption type="contractor" />
              </View>
            </View>

            {userType && (
              <TouchableOpacity
                style={styles.policyContainer}
                onPress={() => {
                  setAcceptedPolicy(!acceptedPolicy);
                }}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.checkbox,
                    acceptedPolicy && styles.checkboxChecked,
                  ]}
                >
                  {acceptedPolicy && <Check size={16} color="#fff" />}
                </View>

                <Text style={styles.policyText}>
                  I accept and acknowledge the{" "}
                  <Text
                    style={styles.policyLink}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      setShowPolicyModal(true);
                    }}
                  >
                    {activePolicy.linkLabel}
                  </Text>
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.signUpButton,
                (loading || !acceptedPolicy) && { opacity: 0.7 },
              ]}
              onPress={handleSignUp}
              disabled={loading || !acceptedPolicy}
              activeOpacity={0.88}
            >
              <LinearGradient
                colors={[COLORS.primary, COLORS.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.signUpGradient}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.signUpText}>Create Account</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          <View style={styles.footer}>
            <Text style={{ color: "#fff" }}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate("Login")}>
              <Text style={styles.loginLink}>Login</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Legal Document Modal */}
      <Modal
        visible={showPolicyModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowPolicyModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          {/* ── Header ── */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Image
                source={LOGO}
                style={styles.modalLogo}
                resizeMode="contain"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {activePolicy.modalTitle}
                </Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  {activePolicy.modalSubtitle}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setShowPolicyModal(false)}
              style={styles.closeBtn}
              activeOpacity={0.7}
            >
              <X size={18} color={COLORS.danger} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.metaCard}>
              <View style={styles.metaBadge}>
                <FileText size={14} color={COLORS.primary} />
                <Text style={styles.metaBadgeText}>Legal Document</Text>
              </View>

              <Text style={styles.metaTitle}>{activePolicy.modalTitle}</Text>
              <Text style={styles.metaVersion}>{activePolicy.versionLine}</Text>

              <View style={styles.metaDivider} />

              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Operated by</Text>
                <Text style={styles.metaValue}>Capital Services Pty Ltd</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>ABN</Text>
                <Text style={styles.metaValue}>48 613 317 838</Text>
              </View>
            </View>

            {/* ── Highlighted Sections ── */}
            {parsedSections.map((section, idx) => (
              <View
                key={`${section.number}-${idx}`}
                style={styles.termsSection}
              >
                {/* Heading row with number badge */}
                {(section.number || section.title) && (
                  <View style={styles.termsSectionHeader}>
                    {!!section.number && (
                      <View style={styles.termsNumberBadge}>
                        <Text style={styles.termsNumberText}>
                          {section.number}
                        </Text>
                      </View>
                    )}
                    <Text style={styles.termsSectionTitle}>
                      {section.title || "Introduction"}
                    </Text>
                  </View>
                )}

                {/* Body */}
                {!!section.body && (
                  <Text style={styles.termsSectionBody}>{section.body}</Text>
                )}
              </View>
            ))}
          </ScrollView>

          {/* ── Footer ── */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.acceptBtn}
              activeOpacity={0.85}
              onPress={() => {
                setAcceptedPolicy(true);
                setShowPolicyModal(false);
              }}
            >
              <Check size={20} color="#fff" style={{ marginRight: 10 }} />
              <Text style={styles.acceptBtnText}>
                {activePolicy.acceptLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Email Verification Modal — unchanged */}
      <RNModal
        visible={showVerifyModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowVerifyModal(false)}
      >
        <View style={styles.verifyModalOverlay}>
          <View style={styles.verifyModalContent}>
            {/* Icon */}
            <View style={styles.verifyIconContainer}>
              <Mail size={48} color="#8CA23C" strokeWidth={1.5} />
            </View>

            <Text style={styles.verifyTitle}>Verify your email address</Text>

            <Text style={styles.verifySubtitle}>
              We've sent a verification link to{" "}
              <Text style={styles.emailHighlight}>{registeredEmail}</Text>.
            </Text>

            <Text style={styles.verifyDescription}>
              Please check your inbox to activate your account.
            </Text>

            {/* <TouchableOpacity
              style={styles.openGmailButton}
              onPress={handleOpenGmail}
            >
              <Text style={styles.openGmailText}>📧 Open Email</Text>
            </TouchableOpacity> */}

            <TouchableOpacity
              style={styles.goToLoginButton}
              onPress={() => {
                setShowVerifyModal(false);
                navigation.reset({
                  index: 0,
                  routes: [{ name: "Login" }],
                });
              }}
            >
              <Text style={styles.goToLoginText}>Go to Login Page</Text>
            </TouchableOpacity>
          </View>
        </View>
      </RNModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
    position: "relative",
    overflow: "hidden",
  },

  orbTopRight: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    overflow: "hidden",
  },
  orbBottomLeft: {
    position: "absolute",
    bottom: -110,
    left: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    overflow: "hidden",
  },
  ringOutline: {
    position: "absolute",
    top: "36%",
    right: -46,
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: "rgba(18,144,130,0.18)",
  },
  dotAccent1: {
    position: "absolute",
    top: 90,
    left: 28,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
    opacity: 0.45,
  },
  dotAccent2: {
    position: "absolute",
    top: 160,
    left: 60,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
    opacity: 0.3,
  },
  dotAccent3: {
    position: "absolute",
    bottom: 140,
    right: 40,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.primary,
    opacity: 0.35,
  },

  logoContainer: {
    marginVertical: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  logoGlow: {
    position: "absolute",
    top: -30,
    alignSelf: "center",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: COLORS.primaryGlow,
    opacity: 0.35,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: 10,
    textAlign: "center",
  },

  // ── Floating card that groups the whole form, matching LoginScreen ──
  formCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 20,
    paddingTop: 24,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },

  label: {
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 5,
  },
  inputContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 16,
  },
  inputContainerFocused: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.heroBg1,
  },
  inputInner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 47,
  },
  inputIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.primaryGlow,
    justifyContent: "center",
    alignItems: "center",
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  passwordError: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: -10,
    marginBottom: 12,
    marginLeft: 4,
  },

  // ── Account type tiles — same card language as the inputs, stacked
  // icon-over-label so longer labels ("Resource Partner") wrap cleanly. ──
  radioContainer: { marginBottom: 18 },
  radioRow: { flexDirection: "row", gap: 10 },
  radioOption: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 6,
    minHeight: 76,
  },
  radioOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.heroBg1,
  },
  radioIconWrapper: { alignItems: "center", justifyContent: "center" },
  radioText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "600",
    textAlign: "center",
    minHeight: 34, // reserve space for 2 lines
    lineHeight: 16,
  },
  radioTextSelected: {
    color: COLORS.primary,
    fontWeight: "800",
  },

  // ── Legal document acceptance row ──
  policyContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.primary,
    marginRight: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxChecked: { backgroundColor: COLORS.primary },
  policyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 19,
  },
  policyLink: {
    color: COLORS.primary,
    fontWeight: "700",
  },

  signUpButton: {
    borderRadius: 50,
    height: 52,
    overflow: "hidden",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  signUpGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  signUpText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 16,
  },

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    paddingBottom: 30,
  },
  loginLink: {
    color: COLORS.primary,
    fontWeight: "600",
  },

  highlightedInfo: {
    backgroundColor: "rgba(137,231,208,0.12)",
    padding: 18,
    borderRadius: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(137,231,208,0.18)",
  },

  highlightText: {
    fontSize: 15,
    color: "#fff",
    fontWeight: "600",
    lineHeight: 24,
    marginBottom: 6,
  },

  // Email Verification Modal Styles
  verifyModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  verifyModalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 32,
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },

  verifyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(79, 203, 179, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },

  verifyTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#050807",
    marginBottom: 12,
    textAlign: "center",
  },

  verifySubtitle: {
    fontSize: 16,
    color: "#2A3836",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 22,
  },

  verifyDescription: {
    fontSize: 15,
    color: "#7B8B88",
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 22,
  },

  emailHighlight: {
    color: "#8CA23C",
    fontWeight: "600",
  },

  openGmailButton: {
    backgroundColor: "#8CA23C",
    width: "100%",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 12,
  },

  openGmailText: {
    color: "#050807",
    fontSize: 17,
    fontWeight: "700",
  },

  goToLoginButton: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#E3EAE8",
  },

  goToLoginText: {
    color: "#5E6F6C",
    fontSize: 16,
    fontWeight: "600",
  },
  // ── Policy Modal ──────────────────────────────────────────────────────────
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  modalHeader: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    marginRight: 12,
  },

  modalLogo: {
    width: 64,
    height: 28,
  },

  modalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },

  modalSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },

  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(248,113,113,0.12)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },

  modalScroll: {
    flex: 1,
  },

  modalScrollContent: {
    padding: 18,
    paddingBottom: 32,
  },

  // Highlighted meta card
  metaCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryGlow,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },

  metaBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: COLORS.primaryGlow,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 12,
  },

  metaBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },

  metaTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 4,
    lineHeight: 22,
  },

  metaVersion: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
    marginBottom: 14,
  },

  metaDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 14,
  },

  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
    gap: 12,
  },

  metaLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    width: 90,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },

  metaValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    textAlign: "right",
    lineHeight: 20,
  },

  // Body card
  policyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },

  policyBodyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 24,
    letterSpacing: 0.15,
  },

  lastUpdated: {
    textAlign: "center",
    marginTop: 24,
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "500",
  },

  // Footer
  modalFooter: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  acceptBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },

  acceptBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  // Section cards
  termsSection: {
    marginBottom: 14,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },

  termsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(18,144,130,0.12)",
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primaryGlow,
  },

  termsNumberBadge: {
    minWidth: 32,
    height: 28,
    paddingHorizontal: 6,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  termsNumberText: {
    color: "#03211E",
    fontSize: 13,
    fontWeight: "800",
  },

  termsSectionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.primary,
    lineHeight: 18,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },

  termsSectionBody: {
    padding: 14,
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
});
