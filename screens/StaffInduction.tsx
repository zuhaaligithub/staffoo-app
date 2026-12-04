import React, { useEffect, useRef, useState } from "react";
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
  useWindowDimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle,
  FileQuestion,
  Eye,
  Pencil,
  Trash2,
  Share2,
  Plus,
  Download,
  FileText,
  User as UserIcon,
  X,
  Check,
  ChevronDown,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import SafeModalView from "./SafeModalView";
import {
  pick as pickDocument,
  types as pickerTypes,
  keepLocalCopy,
  isErrorWithCode,
  errorCodes as pickerErrorCodes,
} from "@react-native-documents/picker";
import { BASE_URL, getAuthToken } from "../services/authApi";

type QuestionForm = {
  question: string;
  type: string;
  answer: string; // "1".."4" => option a..d
  optiona: string;
  optionb: string;
  optionc: string;
  optiond: string;
  document: { uri: string; name: string; type: string } | null;
};

const STATE_OPTIONS = [
  { code: "ACT", name: "Australian Capital Territory" },
  { code: "NSW", name: "New South Wales" },
  { code: "NT", name: "Northern Territory" },
  { code: "QLD", name: "Queensland" },
  { code: "SA", name: "South Australia" },
  { code: "TAS", name: "Tasmania" },
  { code: "VIC", name: "Victoria" },
  { code: "WA", name: "Western Australia" },
];

// "Victoria" / "vic" / "VIC" -> "VIC"
const normalizeState = (v?: string | null) => {
  const t = String(v || "")
    .trim()
    .toUpperCase();
  if (!t) return "";
  const hit = STATE_OPTIONS.find(
    (o) => o.code === t || o.name.toUpperCase() === t,
  );
  return hit ? hit.code : t;
};

const emptyQuestion = (): QuestionForm => ({
  question: "",
  type: "MCQs",
  answer: "1",
  optiona: "",
  optionb: "",
  optionc: "",
  optiond: "",
  document: null,
});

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

  // ─── Admin view state ───
  const { width: screenWidth } = useWindowDimensions();
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminInductions, setAdminInductions] = useState<any[]>([]);
  const [adminTab, setAdminTab] = useState<"staff" | "contractor">("staff");

  // ─── Induction history modal state ───
  const HISTORY_PER_PAGE = 10;
  const [historyInduction, setHistoryInduction] = useState<any>(null);
  const [historyAll, setHistoryAll] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const historyReqId = useRef(0);

  // ─── Create / Edit induction form state ───
  const [formVisible, setFormVisible] = useState(false);
  const [formId, setFormId] = useState<number | null>(null);
  const [formAdminId, setFormAdminId] = useState<number | string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<"staff" | "contractor">("staff");
  const [formSubHeadings, setFormSubHeadings] = useState<string[]>([""]);
  const [formQuestions, setFormQuestions] = useState<QuestionForm[]>([
    emptyQuestion(),
  ]);
  const [formSaving, setFormSaving] = useState(false);

  // ─── Assign induction to staff (share) state ───
  const [assignInduction, setAssignInduction] = useState<any>(null);
  const [assignState, setAssignState] = useState<string | null>(null);
  const [assignStaffIds, setAssignStaffIds] = useState<number[]>([]);
  const [assignStaffList, setAssignStaffList] = useState<any[]>([]);
  const [assignStaffLoading, setAssignStaffLoading] = useState(false);
  const [assignStaffError, setAssignStaffError] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState<"state" | "staff" | null>(null);
  const [assignSearch, setAssignSearch] = useState("");
  const [assignSubmitting, setAssignSubmitting] = useState(false);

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
      let adminUser = false;
      if (cachedUser) {
        const parsedUser = JSON.parse(cachedUser);
        setUser(parsedUser);
        adminUser =
          String(parsedUser?.user_type || "")
            .toLowerCase()
            .trim() === "admin";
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

      if (adminUser) {
        setIsAdmin(true);
        await fetchAdminInductions(token);
        return;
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

  const fetchAdminInductions = async (token: string) => {
    try {
      const response = await fetch(`${BASE_URL}/questionnaire-list`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const data = await response.json();
      if (!data?.success || !Array.isArray(data.data)) {
        setAdminInductions([]);
        return;
      }
      const sorted = [...data.data].sort(
        (a: any, b: any) =>
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime(),
      );
      setAdminInductions(sorted);
    } catch (err) {
      console.log("ADMIN INDUCTION LIST ERROR:", err);
      setError("Failed to load inductions");
      setAdminInductions([]);
    } finally {
      setLoading(false);
    }
  };

  // Backend type "contractor" is shown as "Resource Partner" in the UI
  const typeLabel = (type?: string) =>
    String(type || "").toLowerCase() === "contractor"
      ? "Resource Partner"
      : "Staff";

  // The API returns the full history in one response, so paging is done here.
  const fetchHistory = async (inductionId: number | string) => {
    const reqId = ++historyReqId.current;
    try {
      setHistoryLoading(true);
      setHistoryError(null);
      const token = await getAuthToken();
      const response = await fetch(
        `${BASE_URL}/induction-history/${inductionId}?page=1&per_page=${HISTORY_PER_PAGE}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        },
      );
      const json = await response.json();
      if (reqId !== historyReqId.current) return; // stale response
      setHistoryAll(Array.isArray(json?.data) ? json.data : []);
      setHistoryPage(1);
    } catch (err) {
      if (reqId !== historyReqId.current) return;
      console.log("INDUCTION HISTORY ERROR:", err);
      setHistoryError("Failed to load induction history");
      setHistoryAll([]);
    } finally {
      if (reqId === historyReqId.current) setHistoryLoading(false);
    }
  };

  const openHistory = (item: any) => {
    setHistoryInduction(item);
    setHistoryAll([]);
    setHistoryPage(1);
    fetchHistory(item.id);
  };

  const closeHistory = () => {
    historyReqId.current++;
    setHistoryInduction(null);
  };

  const getCertificateUrl = (path?: string | null) => {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path;
    const clean = path.replace(/^\/+/, "");
    return clean.startsWith("uploads/")
      ? `https://apis-staging.staffoo.com.au/${clean}`
      : `https://apis-staging.staffoo.com.au/uploads/${clean}`;
  };

  const downloadHistoryCertificate = async (row: any) => {
    const url = getCertificateUrl(row?.certificate_path);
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

  // completed = has certificate, open = started/read but no certificate yet
  const historyStatus = (row: any): "completed" | "open" | "incomplete" => {
    if (row?.certificate_path) return "completed";
    if (Number(row?.read_status) === 1) return "open";
    return "incomplete";
  };

  const openForm = (item?: any) => {
    if (item) {
      setFormId(item.id);
      setFormAdminId(item.admin_id ?? null);
      setFormTitle(item.title || "");
      setFormType(
        String(item.type || "").toLowerCase() === "contractor"
          ? "contractor"
          : "staff",
      );
      const subs = Array.isArray(item.sub_heading)
        ? item.sub_heading.filter((x: any) => x != null).map(String)
        : [];
      setFormSubHeadings(subs.length ? subs : [""]);
      const qs: QuestionForm[] = (item.questionnaire || []).map((q: any) => ({
        question: q.question || "",
        type: q.type || "MCQs",
        answer:
          q.type === "Short Question"
            ? String(q.answer ?? "")
            : String(q.answer || "1"),
        optiona: q.optiona || "",
        optionb: q.optionb || "",
        optionc: q.optionc || "",
        optiond: q.optiond || "",
        document: null,
      }));
      setFormQuestions(qs.length ? qs : [emptyQuestion()]);
    } else {
      setFormId(null);
      setFormAdminId(null);
      setFormTitle("");
      setFormType(adminTab);
      setFormSubHeadings([""]);
      setFormQuestions([emptyQuestion()]);
    }
    setFormVisible(true);
  };

  const closeForm = () => {
    if (formSaving) return;
    setFormVisible(false);
  };

  const handleAdminCreate = () => openForm();
  const handleAdminEdit = (item: any) => openForm(item);

  const updateQuestion = (idx: number, patch: Partial<QuestionForm>) =>
    setFormQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    );

  const changeQuestionType = (idx: number, type: string) =>
    updateQuestion(idx, { type, answer: type === "Short Question" ? "" : "1" });

  const removeQuestion = (idx: number) =>
    setFormQuestions((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx),
    );

  const pickQuestionPdf = async (idx: number) => {
    try {
      const [picked] = await pickDocument({
        type: [pickerTypes.pdf],
        allowMultiSelection: false,
      });
      if (!picked) return;
      const name = picked.name || `question_${idx + 1}_${Date.now()}.pdf`;
      const [copy] = await keepLocalCopy({
        files: [{ uri: picked.uri, fileName: name }],
        destination: "cachesDirectory",
      });
      if (copy.status !== "success") throw new Error(copy.copyError);
      updateQuestion(idx, {
        document: { uri: copy.localUri, name, type: "application/pdf" },
      });
    } catch (e) {
      if (
        isErrorWithCode(e) &&
        e.code === pickerErrorCodes.OPERATION_CANCELED
      ) {
        return;
      }
      Alert.alert("File", "Unable to select the file.");
    }
  };

  const saveInduction = async () => {
    const title = formTitle.trim();
    const subs = formSubHeadings.map((x) => x.trim()).filter(Boolean);

    if (!title) {
      Alert.alert("Missing title", "Please enter the induction title.");
      return;
    }
    if (formQuestions.length === 0) {
      Alert.alert("Missing questions", "Please add at least one question.");
      return;
    }
    for (let i = 0; i < formQuestions.length; i++) {
      const q = formQuestions[i];
      if (!q.question.trim()) {
        Alert.alert("Incomplete question", `Please enter Question ${i + 1}.`);
        return;
      }
      if (
        q.type === "MCQs" &&
        (!q.optiona.trim() ||
          !q.optionb.trim() ||
          !q.optionc.trim() ||
          !q.optiond.trim())
      ) {
        Alert.alert(
          "Incomplete question",
          `Please fill all four options for Question ${i + 1}.`,
        );
        return;
      }
      if (q.type === "Short Question" && !q.answer.trim()) {
        Alert.alert(
          "Incomplete question",
          `Please enter the expected answer for Question ${i + 1}.`,
        );
        return;
      }
    }

    try {
      setFormSaving(true);
      const token = await getAuthToken();
      const adminId = user?.id ?? user?.admin?.id ?? formAdminId;

      const fd = new FormData();
      if (formId != null) fd.append("id", String(formId));
      fd.append("title", title);
      fd.append("type", formType);
      if (adminId != null) fd.append("admin_id", String(adminId));
      subs.forEach((sub, i) => fd.append(`sub_heading[${i}]`, sub));
      formQuestions.forEach((q, i) => {
        fd.append(`questionnaire[${i}][question]`, q.question.trim());
        fd.append(`questionnaire[${i}][type]`, q.type || "MCQs");
        fd.append(
          `questionnaire[${i}][answer]`,
          q.type === "Short Question" ? q.answer.trim() : String(q.answer),
        );
        if (q.type === "MCQs") {
          fd.append(`questionnaire[${i}][optiona]`, q.optiona.trim());
          fd.append(`questionnaire[${i}][optionb]`, q.optionb.trim());
          fd.append(`questionnaire[${i}][optionc]`, q.optionc.trim());
          fd.append(`questionnaire[${i}][optiond]`, q.optiond.trim());
        }
        // NOTE: confirm the exact field name your API expects for the PDF
        if (q.document) {
          fd.append(`questionnaire[${i}][document]`, q.document as any);
        }
      });

      const response = await fetch(`${BASE_URL}/questionnaire-save`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: fd,
      });
      const json = await response.json().catch(() => null);
      console.log("questionnaire-save response:", json);

      if (!response.ok || json?.success === false) {
        Alert.alert(
          "Error",
          json?.message || "Failed to save induction. Please try again.",
        );
        return;
      }

      setFormVisible(false);
      if (token) await fetchAdminInductions(token);
    } catch (err) {
      console.log("SAVE INDUCTION ERROR:", err);
      Alert.alert("Error", "Failed to save induction. Please try again.");
    } finally {
      setFormSaving(false);
    }
  };

  const deleteInduction = async (item: any) => {
    try {
      const token = await getAuthToken();
      const response = await fetch(
        `${BASE_URL}/questionnaire-delete/${item.id}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        },
      );
      const json = await response.json().catch(() => null);
      console.log("questionnaire-delete response:", json);

      if (!response.ok || json?.success === false) {
        Alert.alert("Error", json?.message || "Failed to delete induction.");
        return;
      }
      if (token) await fetchAdminInductions(token);
    } catch (err) {
      console.log("DELETE INDUCTION ERROR:", err);
      Alert.alert("Error", "Failed to delete induction.");
    }
  };

  const handleAdminDelete = (item: any) => {
    Alert.alert(
      "Delete Induction",
      `Are you sure you want to delete "${item?.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteInduction(item),
        },
      ],
    );
  };

  const fetchAssignStaff = async (partner: boolean) => {
    try {
      setAssignStaffLoading(true);
      setAssignStaffError(null);
      const token = await getAuthToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };
      const endpoint = partner
        ? "get-contractors?per_page=500&limit=500"
        : "get-staffoo-staff";

      // Try the /admin route first; fall back to the plain path on a 404
      let response = await fetch(`${BASE_URL}/admin/${endpoint}`, {
        method: "GET",
        headers,
      });
      if (response.status === 404) {
        response = await fetch(`${BASE_URL}/${endpoint}`, {
          method: "GET",
          headers,
        });
      }
      const json = await response.json();
      // Laravel paginator: { data: { data: [...] } } or a plain { data: [...] }
      const list: any[] = Array.isArray(json?.data?.data)
        ? json.data.data
        : Array.isArray(json?.data)
        ? json.data
        : [];
      const mapped = list
        .map((x: any) => ({
          id: Number(x.id ?? x.guard_id ?? x.staff_id),
          name:
            x.name ||
            x.contractor?.name ||
            x.contractor?.company_name ||
            [x.first_name, x.last_name].filter(Boolean).join(" ") ||
            x.email ||
            `${partner ? "Resource Partner" : "Staff"} ${x.id}`,
          state: normalizeState(x.state),
        }))
        .filter((x: any) => !Number.isNaN(x.id));
      setAssignStaffList(mapped);
    } catch (err) {
      console.log("GET ASSIGN LIST ERROR:", err);
      setAssignStaffError("Failed to load list");
      setAssignStaffList([]);
    } finally {
      setAssignStaffLoading(false);
    }
  };

  // Share icon -> open "Assign Induction to Staff"
  const handleAdminShare = (item: any) => {
    setAssignInduction(item);
    setAssignState(null);
    setAssignStaffIds([]);
    setAssignOpen(null);
    setAssignSearch("");
    setAssignStaffList([]);
    fetchAssignStaff(String(item?.type).toLowerCase() === "contractor");
  };

  const closeAssign = () => {
    if (assignSubmitting) return;
    setAssignInduction(null);
  };

  const toggleAssignStaff = (id: number) =>
    setAssignStaffIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const submitAssign = async () => {
    if (!assignInduction || !assignState || assignStaffIds.length === 0) return;
    try {
      setAssignSubmitting(true);
      const token = await getAuthToken();
      const response = await fetch(`${BASE_URL}/assign-questionnaire`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          questionnaire_id: assignInduction.id,
          state: assignState,
          staff_ids: assignStaffIds,
        }),
      });
      const json = await response.json().catch(() => null);
      console.log("assign-questionnaire response:", json);

      if (!response.ok || json?.success === false) {
        Alert.alert(
          "Error",
          json?.message || "Failed to assign induction. Please try again.",
        );
        return;
      }
      setAssignInduction(null);
      Alert.alert(
        "Success",
        json?.message || "Induction assigned successfully.",
      );
    } catch (err) {
      console.log("ASSIGN INDUCTION ERROR:", err);
      Alert.alert("Error", "Failed to assign induction. Please try again.");
    } finally {
      setAssignSubmitting(false);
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

  if (isAdmin) {
    const filtered = adminInductions.filter(
      (i) => String(i.type || "").toLowerCase() === adminTab,
    );
    const numColumns = screenWidth >= 700 ? 2 : 1;

    const historyTotalPages = Math.max(
      1,
      Math.ceil(historyAll.length / HISTORY_PER_PAGE),
    );
    const historyRows = historyAll.slice(
      (historyPage - 1) * HISTORY_PER_PAGE,
      historyPage * HISTORY_PER_PAGE,
    );
    const historyHasNext = historyPage < historyTotalPages;
    const assignIsPartner =
      String(assignInduction?.type).toLowerCase() === "contractor";
    const assignWho = assignIsPartner ? "Resource Partner" : "Staff";

    // all staff are listed (not filtered by state); only the search applies
    const assignVisibleStaff = assignStaffList.filter((x) => {
      const q = assignSearch.trim().toLowerCase();
      return !q || String(x.name).toLowerCase().includes(q);
    });
    const assignStateName =
      STATE_OPTIONS.find((o) => o.code === assignState)?.name || "";

    const renderAdminCard = ({ item }: { item: any }) => (
      <View style={[adminStyles.cardWrap, numColumns === 2 && { flex: 1 }]}>
        <View style={adminStyles.card}>
          <LinearGradient
            colors={[COLORS.primary, COLORS.lime]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={adminStyles.cardStrip}
          />
          <View style={adminStyles.cardBody}>
            <Text style={adminStyles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={adminStyles.typeChip}>
              <Text style={adminStyles.typeChipText}>
                {typeLabel(item.type)}
              </Text>
            </View>
            <Text style={adminStyles.cardSub} numberOfLines={2}>
              {item.sub_heading?.[0] || ""}
            </Text>
          </View>
          <View style={adminStyles.cardDivider} />
          <View style={adminStyles.cardFooter}>
            <View style={adminStyles.adminWrap}>
              {item.admin?.profile_image ? (
                <Image
                  source={{
                    uri: item.admin.profile_image.startsWith("http")
                      ? item.admin.profile_image
                      : `https://apis-staging.staffoo.com.au/storage/${item.admin.profile_image}`,
                  }}
                  style={adminStyles.adminAvatar}
                />
              ) : (
                <View style={adminStyles.adminAvatar}>
                  <UserIcon size={14} color={COLORS.textSecondary} />
                </View>
              )}
              <Text style={adminStyles.adminName} numberOfLines={1}>
                {item.admin?.name || "Admin"}
              </Text>
            </View>
            <View style={adminStyles.actions}>
              <TouchableOpacity
                style={adminStyles.iconBtn}
                onPress={() => openHistory(item)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Eye size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={adminStyles.iconBtn}
                onPress={() => handleAdminEdit(item)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Pencil size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity
                style={adminStyles.iconBtn}
                onPress={() => handleAdminDelete(item)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Trash2 size={18} color={COLORS.danger} />
              </TouchableOpacity>
              <TouchableOpacity
                style={adminStyles.iconBtn}
                onPress={() => handleAdminShare(item)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Share2 size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    );

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle="light-content"
          backgroundColor={COLORS.background}
        />
        <ScrollView
          contentContainerStyle={adminStyles.scroll}
          showsVerticalScrollIndicator={false}
        >
          <GradientBox
            colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={adminStyles.hero}
          >
            <View style={adminStyles.heroTopRow}>
              <TouchableOpacity
                style={styles.backButtonCircle}
                onPress={() => navigation.goBack()}
                activeOpacity={0.8}
              >
                <ArrowLeft size={16} color={COLORS.text} />
              </TouchableOpacity>
              <View style={adminStyles.eyebrowRow}>
                <View style={adminStyles.eyebrowDot} />
                <Text style={adminStyles.eyebrowText}>ONBOARDING</Text>
              </View>
            </View>
            <Text style={adminStyles.heroTitle}>Induction</Text>
            <Text style={adminStyles.heroSub}>
              Create and manage staff induction questionnaires.
            </Text>
            <TouchableOpacity
              style={adminStyles.createBtn}
              activeOpacity={0.85}
              onPress={handleAdminCreate}
            >
              <Plus size={14} color={COLORS.text} />
              <Text style={adminStyles.createBtnText}>Create Induction</Text>
            </TouchableOpacity>
          </GradientBox>

          <View style={adminStyles.tabs}>
            {(
              [
                { key: "staff", label: "Staff" },
                { key: "contractor", label: "Resource Partner" },
              ] as const
            ).map((t) => {
              const active = adminTab === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  activeOpacity={0.85}
                  style={[adminStyles.tab, active && adminStyles.tabActive]}
                  onPress={() => setAdminTab(t.key)}
                >
                  <Text
                    style={[
                      adminStyles.tabText,
                      active && adminStyles.tabTextActive,
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {error && <Text style={styles.errorText}>{error}</Text>}

          {filtered.length > 0 ? (
            <FlatList
              key={`cols-${numColumns}`}
              data={filtered}
              renderItem={renderAdminCard}
              keyExtractor={(item, index) => `${item.id || index}`}
              numColumns={numColumns}
              columnWrapperStyle={numColumns === 2 ? { gap: 14 } : undefined}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconBox}>
                <BookOpen size={28} color={COLORS.primaryLight} />
              </View>
              <Text style={styles.emptyText}>
                No {typeLabel(adminTab).toLowerCase()} inductions found.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Induction history */}
        <Modal
          visible={!!historyInduction}
          transparent
          animationType="fade"
          onRequestClose={closeHistory}
        >
          <View style={styles.modalOverlay}>
            <View style={adminStyles.histCard}>
              <GradientBox
                colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={adminStyles.histHeader}
              >
                <Text style={adminStyles.histTitle}>Induction History</Text>
                <TouchableOpacity
                  style={adminStyles.histClose}
                  onPress={closeHistory}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={16} color={COLORS.text} />
                </TouchableOpacity>
              </GradientBox>

              <View style={adminStyles.histTableHead}>
                <Text style={[adminStyles.histHeadText, { flex: 3 }]}>
                  STAFF NAME
                </Text>
                <Text style={[adminStyles.histHeadText, { flex: 2.2 }]}>
                  DATE
                </Text>
                <Text style={[adminStyles.histHeadText, { flex: 2.4 }]}>
                  STATUS
                </Text>
                <Text
                  style={[
                    adminStyles.histHeadText,
                    { flex: 1.2, textAlign: "right" },
                  ]}
                >
                  ACTION
                </Text>
              </View>

              <ScrollView
                style={{ maxHeight: 420 }}
                showsVerticalScrollIndicator={false}
              >
                {historyLoading ? (
                  <View style={adminStyles.histCenter}>
                    <ActivityIndicator color={COLORS.primary} />
                  </View>
                ) : historyError ? (
                  <View style={adminStyles.histCenter}>
                    <Text style={styles.errorText}>{historyError}</Text>
                  </View>
                ) : historyRows.length === 0 ? (
                  <View style={adminStyles.histCenter}>
                    <Text style={styles.emptyText}>No history found.</Text>
                  </View>
                ) : (
                  historyRows.map((row: any, idx: number) => {
                    const status = historyStatus(row);
                    const [d, t] = String(row.date || "").split(" ");
                    return (
                      <View
                        key={`${row.guard_id}-${idx}`}
                        style={adminStyles.histRow}
                      >
                        <Text
                          style={[adminStyles.histName, { flex: 3 }]}
                          numberOfLines={2}
                        >
                          {row.name}
                        </Text>
                        <View style={{ flex: 2.2 }}>
                          <Text style={adminStyles.histDate}>{d}</Text>
                          {!!t && <Text style={adminStyles.histTime}>{t}</Text>}
                        </View>
                        <View style={{ flex: 2.4, alignItems: "flex-start" }}>
                          <View
                            style={[
                              adminStyles.pill,
                              status === "completed" &&
                                adminStyles.pillCompleted,
                              status === "open" && adminStyles.pillOpen,
                            ]}
                          >
                            <Text
                              style={[
                                adminStyles.pillText,
                                status === "completed" && {
                                  color: COLORS.success,
                                },
                                status === "open" && { color: COLORS.warning },
                              ]}
                            >
                              {status === "completed"
                                ? "Completed"
                                : status === "open"
                                ? "Open"
                                : "Incomplete"}
                            </Text>
                          </View>
                        </View>
                        <View style={{ flex: 1.2, alignItems: "flex-end" }}>
                          {status !== "incomplete" && (
                            <TouchableOpacity
                              activeOpacity={0.8}
                              style={[
                                adminStyles.dlBtn,
                                status === "open" && adminStyles.dlBtnOpen,
                              ]}
                              onPress={() => downloadHistoryCertificate(row)}
                            >
                              <Download
                                size={16}
                                color={
                                  status === "open"
                                    ? COLORS.warning
                                    : COLORS.success
                                }
                              />
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>

              <View style={adminStyles.histFooter}>
                <Text style={adminStyles.histPageText}>
                  {`Page ${historyPage} of ${historyTotalPages}`}
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity
                    disabled={historyPage <= 1 || historyLoading}
                    style={[
                      adminStyles.pageBtn,
                      (historyPage <= 1 || historyLoading) &&
                        adminStyles.pageBtnDisabled,
                    ]}
                    onPress={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  >
                    <Text style={adminStyles.pageBtnText}>Previous</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={!historyHasNext || historyLoading}
                    style={[
                      adminStyles.pageBtn,
                      (!historyHasNext || historyLoading) &&
                        adminStyles.pageBtnDisabled,
                    ]}
                    onPress={() =>
                      setHistoryPage((p) => Math.min(historyTotalPages, p + 1))
                    }
                  >
                    <Text style={adminStyles.pageBtnText}>Next</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </Modal>
        {/* Create / Edit induction */}
        <Modal
          visible={formVisible}
          animationType="slide"
          onRequestClose={closeForm}
        >
          <SafeModalView style={styles.container}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={formStyles.header}
            >
              <Text style={adminStyles.histTitle}>
                {formId != null ? "Edit Induction" : "Create Induction"}
              </Text>
              <TouchableOpacity
                style={adminStyles.histClose}
                onPress={closeForm}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>

            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
              <ScrollView
                contentContainerStyle={formStyles.body}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <View style={formStyles.section}>
                  <Text style={formStyles.label}>Main Induction Title</Text>
                  <TextInput
                    value={formTitle}
                    onChangeText={setFormTitle}
                    placeholder="Induction title"
                    placeholderTextColor={COLORS.textMuted}
                    style={[formStyles.input, formStyles.titleInput]}
                  />

                  <Text style={[formStyles.label, { marginTop: 10 }]}>
                    Audience
                  </Text>
                  <View style={formStyles.chipRow}>
                    {(
                      [
                        { key: "staff", label: "Staff" },
                        { key: "contractor", label: "Resource Partner" },
                      ] as const
                    ).map((o) => (
                      <TouchableOpacity
                        key={o.key}
                        activeOpacity={0.85}
                        style={[
                          formStyles.chip,
                          formType === o.key && formStyles.chipActive,
                        ]}
                        onPress={() => setFormType(o.key)}
                      >
                        <Text
                          style={[
                            formStyles.chipText,
                            formType === o.key && formStyles.chipTextActive,
                          ]}
                        >
                          {o.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={formStyles.hint}>
                    Decides who this induction is automatically assigned to on
                    registration.
                  </Text>

                  <Text style={[formStyles.label, { marginTop: 10 }]}>
                    Subheadings
                  </Text>
                  {formSubHeadings.map((sub, i) => (
                    <View key={i} style={formStyles.subRow}>
                      <TextInput
                        value={sub}
                        onChangeText={(t) =>
                          setFormSubHeadings((prev) =>
                            prev.map((x, xi) => (xi === i ? t : x)),
                          )
                        }
                        placeholder="Subheading"
                        placeholderTextColor={COLORS.textMuted}
                        style={[formStyles.input, { flex: 1 }]}
                      />
                      {formSubHeadings.length > 1 && (
                        <TouchableOpacity
                          style={{ marginLeft: 10 }}
                          onPress={() =>
                            setFormSubHeadings((prev) =>
                              prev.filter((_, xi) => xi !== i),
                            )
                          }
                        >
                          <Trash2 size={18} color={COLORS.danger} />
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                  <TouchableOpacity
                    style={formStyles.addLink}
                    onPress={() => setFormSubHeadings((prev) => [...prev, ""])}
                  >
                    <Plus size={14} color={COLORS.text} />
                    <Text style={formStyles.addLinkText}>Add Subheading</Text>
                  </TouchableOpacity>
                </View>

                <View style={formStyles.questionsHeader}>
                  <Text style={formStyles.questionsTitle}>
                    Questions ({formQuestions.length})
                  </Text>
                </View>

                {formQuestions.map((q, idx) => (
                  <View key={idx} style={formStyles.section}>
                    <View style={formStyles.qTopRow}>
                      <View style={formStyles.qBadge}>
                        <Text style={formStyles.qBadgeText}>
                          Question {idx + 1}
                        </Text>
                      </View>
                      {formQuestions.length > 1 && (
                        <TouchableOpacity
                          onPress={() => removeQuestion(idx)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Trash2 size={18} color={COLORS.danger} />
                        </TouchableOpacity>
                      )}
                    </View>

                    <Text style={formStyles.label}>Question Text</Text>
                    <TextInput
                      value={q.question}
                      onChangeText={(t) => updateQuestion(idx, { question: t })}
                      placeholder="Enter question"
                      placeholderTextColor={COLORS.textMuted}
                      multiline
                      style={[formStyles.input, formStyles.multiline]}
                    />

                    <Text style={[formStyles.label, { marginTop: 14 }]}>
                      Question Type
                    </Text>
                    <View style={formStyles.chipRow}>
                      {(
                        [
                          { key: "MCQs", label: "Multiple Choice" },
                          { key: "True/False", label: "True / False" },
                          { key: "Short Question", label: "Short Question" },
                        ] as const
                      ).map((o) => (
                        <TouchableOpacity
                          key={o.key}
                          activeOpacity={0.85}
                          style={[
                            formStyles.chip,
                            q.type === o.key && formStyles.chipActive,
                          ]}
                          onPress={() => changeQuestionType(idx, o.key)}
                        >
                          <Text
                            style={[
                              formStyles.chipText,
                              q.type === o.key && formStyles.chipTextActive,
                            ]}
                          >
                            {o.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[formStyles.label, { marginTop: 14 }]}>
                      Question Document (PDF Only)
                    </Text>
                    <TouchableOpacity
                      activeOpacity={0.85}
                      style={formStyles.fileBox}
                      onPress={() => pickQuestionPdf(idx)}
                    >
                      <View style={formStyles.fileBtn}>
                        <FileText size={14} color={COLORS.text} />
                        <Text style={formStyles.fileBtnText}>Choose file</Text>
                      </View>
                      <Text style={formStyles.fileName} numberOfLines={1}>
                        {q.document?.name || "No file chosen"}
                      </Text>
                    </TouchableOpacity>

                    {q.type === "MCQs" && (
                      <>
                        {(
                          [
                            ["a", "optiona"],
                            ["b", "optionb"],
                            ["c", "optionc"],
                            ["d", "optiond"],
                          ] as const
                        ).map(([letter, key]) => (
                          <View key={key} style={formStyles.optionRow}>
                            <View style={formStyles.optionLetter}>
                              <Text style={formStyles.optionLetterText}>
                                {letter}
                              </Text>
                            </View>
                            <TextInput
                              value={q[key]}
                              onChangeText={(t) =>
                                updateQuestion(idx, { [key]: t } as any)
                              }
                              placeholder={`Option ${letter.toUpperCase()}`}
                              placeholderTextColor={COLORS.textMuted}
                              style={formStyles.optionInput}
                            />
                          </View>
                        ))}

                        <View style={formStyles.answerBox}>
                          <Text style={formStyles.answerLabel}>
                            Correct Answer:
                          </Text>
                          <View style={formStyles.answerChips}>
                            {["1", "2", "3", "4"].map((n) => {
                              const active = q.answer === n;
                              return (
                                <TouchableOpacity
                                  key={n}
                                  activeOpacity={0.85}
                                  style={[
                                    formStyles.answerChip,
                                    active && formStyles.answerChipActive,
                                  ]}
                                  onPress={() =>
                                    updateQuestion(idx, { answer: n })
                                  }
                                >
                                  <Text
                                    style={[
                                      formStyles.answerChipText,
                                      active && { color: COLORS.success },
                                    ]}
                                  >
                                    Option {["A", "B", "C", "D"][Number(n) - 1]}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      </>
                    )}

                    {q.type === "True/False" && (
                      <View style={formStyles.answerBox}>
                        <Text style={formStyles.answerLabel}>
                          Correct Answer:
                        </Text>
                        <View style={formStyles.answerChips}>
                          {[
                            { v: "1", label: "True" },
                            { v: "2", label: "False" },
                          ].map((o) => {
                            const active = q.answer === o.v;
                            return (
                              <TouchableOpacity
                                key={o.v}
                                activeOpacity={0.85}
                                style={[
                                  formStyles.answerChip,
                                  active && formStyles.answerChipActive,
                                ]}
                                onPress={() =>
                                  updateQuestion(idx, { answer: o.v })
                                }
                              >
                                <Text
                                  style={[
                                    formStyles.answerChipText,
                                    active && { color: COLORS.success },
                                  ]}
                                >
                                  {o.label}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    )}

                    {q.type === "Short Question" && (
                      <View style={formStyles.answerBox}>
                        <Text style={formStyles.answerLabel}>
                          Expected Answer / Guidelines
                        </Text>
                        <TextInput
                          value={q.answer}
                          onChangeText={(t) =>
                            updateQuestion(idx, { answer: t })
                          }
                          placeholder="Type the expected answer"
                          placeholderTextColor={COLORS.textMuted}
                          multiline
                          style={[formStyles.input, formStyles.multiline]}
                        />
                      </View>
                    )}
                  </View>
                ))}

                <TouchableOpacity
                  style={formStyles.addQuestionBtn}
                  activeOpacity={0.85}
                  onPress={() =>
                    setFormQuestions((prev) => [...prev, emptyQuestion()])
                  }
                >
                  <Plus size={14} color={COLORS.primaryLight} />
                  <Text style={formStyles.addQuestionText}>Add Question</Text>
                </TouchableOpacity>
              </ScrollView>

              <View style={formStyles.footer}>
                <TouchableOpacity
                  style={formStyles.cancelBtn}
                  disabled={formSaving}
                  onPress={closeForm}
                >
                  <Text style={formStyles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[formStyles.saveBtn, formSaving && { opacity: 0.6 }]}
                  disabled={formSaving}
                  onPress={saveInduction}
                  activeOpacity={0.85}
                >
                  {formSaving ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={formStyles.saveText}>Save Induction</Text>
                  )}
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          </SafeModalView>
        </Modal>
        {/* Assign induction to staff */}
        <Modal
          visible={!!assignInduction}
          transparent
          animationType="fade"
          onRequestClose={closeAssign}
        >
          <View style={styles.modalOverlay}>
            <View style={assignStyles.card}>
              <GradientBox
                colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={adminStyles.histHeader}
              >
                <Text style={[adminStyles.histTitle, { flex: 1 }]}>
                  {`Assign Induction to ${assignWho}`}
                </Text>
                <TouchableOpacity
                  style={adminStyles.histClose}
                  onPress={closeAssign}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={16} color={COLORS.text} />
                </TouchableOpacity>
              </GradientBox>

              <ScrollView
                style={{ maxHeight: 460 }}
                contentContainerStyle={assignStyles.body}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
              >
                {/* Select State */}
                <Text style={formStyles.label}>Select State *</Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[
                    assignStyles.select,
                    assignOpen === "state" && assignStyles.selectActive,
                  ]}
                  onPress={() =>
                    setAssignOpen(assignOpen === "state" ? null : "state")
                  }
                >
                  <Text
                    style={[
                      assignStyles.selectText,
                      !assignState && { color: COLORS.textMuted },
                    ]}
                    numberOfLines={1}
                  >
                    {assignState ? assignStateName : "Select state..."}
                  </Text>
                  {!!assignState && (
                    <TouchableOpacity
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() => setAssignState(null)}
                    >
                      <X size={16} color={COLORS.textSecondary} />
                    </TouchableOpacity>
                  )}
                  <ChevronDown
                    size={18}
                    color={COLORS.textSecondary}
                    style={{ marginLeft: 10 }}
                  />
                </TouchableOpacity>
                {assignOpen === "state" && (
                  <View style={assignStyles.dropdown}>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 200 }}>
                      {STATE_OPTIONS.map((o) => (
                        <TouchableOpacity
                          key={o.code}
                          style={assignStyles.option}
                          onPress={() => {
                            setAssignState(o.code);
                            setAssignOpen(null);
                          }}
                        >
                          <Text
                            style={[
                              assignStyles.optionText,
                              assignState === o.code && {
                                color: COLORS.primaryLight,
                                fontWeight: "800",
                              },
                            ]}
                          >
                            {o.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Select Staff */}
                <Text style={[formStyles.label, { marginTop: 18 }]}>
                  {`Select ${assignWho}${assignIsPartner ? "s" : ""} *`}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[
                    assignStyles.select,
                    assignOpen === "staff" && assignStyles.selectActive,
                  ]}
                  onPress={() =>
                    setAssignOpen(assignOpen === "staff" ? null : "staff")
                  }
                >
                  <Text
                    style={[
                      assignStyles.selectText,
                      assignStaffIds.length === 0 && {
                        color: COLORS.textMuted,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {assignStaffIds.length > 0
                      ? `${assignStaffIds.length} ${assignWho.toLowerCase()}${
                          assignIsPartner && assignStaffIds.length !== 1
                            ? "s"
                            : ""
                        } selected`
                      : `Search and select ${assignWho.toLowerCase()}${
                          assignIsPartner ? "s" : ""
                        }...`}
                  </Text>
                  <ChevronDown
                    size={18}
                    color={COLORS.textSecondary}
                    style={{ marginLeft: 10 }}
                  />
                </TouchableOpacity>

                {assignStaffIds.length > 0 && (
                  <View style={assignStyles.chips}>
                    {assignStaffIds.map((id) => {
                      const st = assignStaffList.find((x) => x.id === id);
                      return (
                        <View key={id} style={assignStyles.chip}>
                          <Text style={assignStyles.chipText} numberOfLines={1}>
                            {st?.name || id}
                          </Text>
                          <TouchableOpacity
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            onPress={() => toggleAssignStaff(id)}
                          >
                            <X size={12} color={COLORS.textSecondary} />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}

                {assignOpen === "staff" && (
                  <View style={assignStyles.dropdown}>
                    <TextInput
                      value={assignSearch}
                      onChangeText={setAssignSearch}
                      placeholder={`Search ${assignWho.toLowerCase()}${
                        assignIsPartner ? "s" : ""
                      }...`}
                      placeholderTextColor={COLORS.textMuted}
                      style={assignStyles.search}
                    />
                    {assignStaffLoading ? (
                      <ActivityIndicator
                        color={COLORS.primary}
                        style={{ paddingVertical: 18 }}
                      />
                    ) : assignStaffError ? (
                      <Text style={[styles.errorText, { padding: 12 }]}>
                        {assignStaffError}
                      </Text>
                    ) : assignVisibleStaff.length === 0 ? (
                      <Text style={assignStyles.emptyText}>
                        {`No ${assignWho.toLowerCase()}${
                          assignIsPartner ? "s" : ""
                        } found.`}
                      </Text>
                    ) : (
                      <ScrollView
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="handled"
                        style={{ maxHeight: 200 }}
                      >
                        {assignVisibleStaff.map((st) => {
                          const checked = assignStaffIds.includes(st.id);
                          return (
                            <TouchableOpacity
                              key={st.id}
                              style={assignStyles.option}
                              onPress={() => toggleAssignStaff(st.id)}
                            >
                              <View
                                style={[
                                  assignStyles.checkbox,
                                  checked && assignStyles.checkboxOn,
                                ]}
                              >
                                {checked && (
                                  <Check size={12} color={COLORS.text} />
                                )}
                              </View>
                              <Text
                                style={assignStyles.optionText}
                                numberOfLines={1}
                              >
                                {st.name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}
                  </View>
                )}
              </ScrollView>

              <View style={assignStyles.footer}>
                <TouchableOpacity
                  style={formStyles.cancelBtn}
                  disabled={assignSubmitting}
                  onPress={closeAssign}
                >
                  <Text style={formStyles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={
                    !assignState ||
                    assignStaffIds.length === 0 ||
                    assignSubmitting
                  }
                  style={[
                    formStyles.saveBtn,
                    { minWidth: 110 },
                    (!assignState ||
                      assignStaffIds.length === 0 ||
                      assignSubmitting) && { opacity: 0.45 },
                  ]}
                  onPress={submitAssign}
                >
                  {assignSubmitting ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={formStyles.saveText}>Assign</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  const completedCount = inductions.filter((i) => isCompleted(i.status)).length;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Hero Header Banner */}
      <View style={styles.fixedHeader}>
        <GradientBox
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
        </GradientBox>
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
    paddingTop: Platform.OS === "android" ? 30 : 10,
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

const adminStyles = StyleSheet.create({
  scroll: { paddingBottom: 40 },
  hero: {
    marginHorizontal: 12,
    marginTop: 12,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  eyebrowRow: { flexDirection: "row", alignItems: "center", marginLeft: 12 },
  eyebrowDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: COLORS.success,
    marginRight: 5,
  },
  eyebrowText: {
    color: COLORS.primaryLight,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  heroTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 6,
    marginTop: 10,
  },
  createBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    marginLeft: 5,
  },
  tabs: {
    flexDirection: "row",
    alignSelf: "flex-start",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    padding: 4,
    marginHorizontal: 8,
    marginTop: 10,
    marginBottom: 0,
  },
  tab: { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 6 },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  tabTextActive: { color: COLORS.text },
  cardWrap: { paddingHorizontal: 12, marginTop: 12 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  cardStrip: { height: 5 },
  cardBody: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 14 },
  cardTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  typeChip: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryGlow,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 8,
  },
  typeChipText: {
    color: COLORS.primaryLight,
    fontSize: 12,
    fontWeight: "600",
  },
  cardSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 10 },
  cardDivider: {
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 18,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  adminWrap: { flexDirection: "row", alignItems: "center", flex: 1 },
  adminAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.cardElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  adminName: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginLeft: 8,
    flexShrink: 1,
  },
  actions: { flexDirection: "row", alignItems: "center" },
  iconBtn: { marginLeft: 16 },

  // ─── Induction history modal ───
  histCard: {
    width: "100%",
    maxWidth: 560,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  histHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  histTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  histClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  histTableHead: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.primary,
  },
  histHeadText: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  histRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  histName: { color: COLORS.text, fontSize: 12.5, fontWeight: "600" },
  histDate: { color: COLORS.textSecondary, fontSize: 11.5 },
  histTime: { color: COLORS.textMuted, fontSize: 10.5, marginTop: 1 },
  histCenter: { paddingVertical: 40, alignItems: "center" },
  pill: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillCompleted: { backgroundColor: COLORS.successBg },
  pillOpen: { backgroundColor: COLORS.warningBg },
  pillText: { color: COLORS.textSecondary, fontSize: 10.5, fontWeight: "700" },
  dlBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  dlBtnOpen: { borderColor: COLORS.warningBorder },
  histFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  histPageText: { color: COLORS.textSecondary, fontSize: 12 },
  pageBtn: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
});

const formStyles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  body: { padding: 14, paddingBottom: 30 },
  section: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
    marginBottom: 8,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: "800",
    marginBottom: 4,
  },
  input: {
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: COLORS.text,
    fontSize: 11.5,
  },
  titleInput: { fontSize: 12, fontWeight: "800" },
  multiline: { minHeight: 64, textAlignVertical: "top" },
  hint: { color: COLORS.textMuted, fontSize: 11.5, marginTop: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 7,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  chipActive: {
    backgroundColor: COLORS.primaryGlow,
    borderColor: COLORS.primaryBorder,
  },
  chipText: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: "700" },
  chipTextActive: { color: COLORS.text },
  subRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  addLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 6,
  },
  addLinkText: {
    color: COLORS.primaryLight,
    fontSize: 12.5,
    fontWeight: "700",
    marginLeft: 8,
  },
  questionsHeader: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
    paddingBottom: 8,
    marginTop: 6,
    marginBottom: 14,
  },
  questionsTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  qTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  qBadge: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  qBadgeText: { color: COLORS.text, fontSize: 12.5, fontWeight: "800" },
  fileBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    overflow: "hidden",
  },
  fileBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRightWidth: 1,
    borderRightColor: COLORS.cardBorder,
  },
  fileBtnText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "700",
    marginLeft: 6,
  },
  fileName: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 12.5,
    paddingHorizontal: 12,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 10,
  },
  optionLetter: {
    width: 38,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderRightWidth: 1,
    borderRightColor: COLORS.cardBorder,
  },
  optionLetterText: { color: COLORS.textSecondary, fontWeight: "800" },
  optionInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 13.5,
  },
  answerBox: {
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
  },
  answerLabel: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "800",
    marginBottom: 10,
  },
  answerChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  answerChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  answerChipActive: {
    borderColor: COLORS.successBorder,
    backgroundColor: COLORS.successBg,
  },
  answerChipText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "700",
  },
  addQuestionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
    borderRadius: 14,
    paddingVertical: 14,
  },
  addQuestionText: {
    color: COLORS.primaryLight,
    fontWeight: "800",
    fontSize: 13.5,
    marginLeft: 8,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    backgroundColor: COLORS.surface,
  },
  cancelBtn: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  cancelText: { color: COLORS.textSecondary, fontWeight: "700", fontSize: 14 },
  saveBtn: {
    minWidth: 140,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
  },
  saveText: { color: COLORS.text, fontWeight: "800", fontSize: 14 },
});

const assignStyles = StyleSheet.create({
  card: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  body: { padding: 16 },
  select: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectActive: { borderColor: COLORS.primary, borderWidth: 2 },
  selectText: { flex: 1, color: COLORS.text, fontSize: 14 },
  dropdown: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    marginTop: 6,
    overflow: "hidden",
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  optionText: { flex: 1, color: COLORS.textSecondary, fontSize: 13.5 },
  search: {
    color: COLORS.text,
    fontSize: 13.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: 18,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  checkboxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primaryGlow,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: "100%",
    gap: 6,
  },
  chipText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 10,
    padding: 14,
  },
});
