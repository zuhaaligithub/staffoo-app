import React, {
  useEffect,
  useState,
  useMemo,
  useRef,
  useCallback,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  ScrollView,
  Keyboard,
  Platform,
  KeyboardAvoidingView,
  Image,
  Linking,
  Dimensions,
  TouchableWithoutFeedback,
} from "react-native";
import {
  MapPin,
  Pencil,
  Trash2,
  User,
  Phone,
  ChevronDown,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  CloudUpload,
  X,
  Eye,
  Lock,
  PlusCircle,
  ExternalLink,
  Mail,
  Search,
  CalendarIcon,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import Toast, { BaseToast, ErrorToast } from "react-native-toast-message";
import { launchImageLibrary } from "react-native-image-picker";
import axios from "./axiosInterceptor";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL, uploadFile } from "../services/authApi";
import RNFS from "react-native-fs";
import {
  extractDocumentText,
  textContainsDocumentNumber,
  textContainsDate,
  textHasAnyDate,
  toDateKey,
} from "./utils/documentOcr";
import {
  evaluateDocumentText,
  resolveDocumentTypeKey,
} from "./utils/documentValidationRules";
const Base_Url = "https://apis-staging.staffoo.com.au";
// const Base_Url = "https://apis.staffoo.com.au";
const { width } = Dimensions.get("window");

// const COLORS = {
//   background: "#050807",
//   surface: "#0A0F0E",
//   card: "#0F1514",
//   cardBorder: "rgba(255,255,255,0.10)",
//   primary: "#129082",
//   primaryGlow: "rgba(18,144,130,0.25)",
//   primaryBorder: "rgba(18,144,130,0.25)",
//   text: "#FFFFFF",
//   textSecondary: "#9AA9A6",
//   textMuted: "#6B7C79",
//   success: "#34C88A",
//   danger: "#F87171",
//   dangerBg: "rgba(248,88,88,0.12)",
//   warning: "#F5A623",
//   warningBg: "rgba(245,166,35,0.08)",
// };
const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "#292828",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166,190,78,0.16)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  danger: "#F87171",
  warning: "#F5A623",
  blue: "#4B9EF5",
  purple: "#A78BFA",
  slate: "#8C9BB5",
  amber: "#D9792B",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
  dangerBg: "rgba(248,88,88,0.12)",
};

const GOOGLE_API_KEY = "AIzaSyCS-DB39Kk-Z25C5GWymVGshXIALbjXPGY";
const FILE_BASE_URL = "https://apis-staging.staffoo.com.au/staff_documents/";
// const FILE_BASE_URL = "https://apis.staffoo.com.au/staff_documents/";
const Api_Url = "https://apis.thescouts.com.au/api";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const DOC_NO_MAX = 20;
const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/jpg",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const VERIFIABLE_DOCUMENT_NAMES = ["visa", "security license"];

const ALLOWED_DOC_NAMES: string[] = [
  "passport",
  "visa",
  "driver license front",
  "driver license back",
  "security license",
  "working with children",
  "working with children check",
  "wwcc",
  "employment application form",
  "application form",
  "tfn declaration",
  "superannuation form",
  "first aid",
  "first aid certificate",
  "cpr",
  "cpr certificate",
  "vaccination",
  "vaccination certificate",
  "citizen ship",
  "medicare",
  "birth certificate",
  "white card",
  "police check",

  // ← ADD THESE
  "msic card",
  "msic_card",
  "control room certificate",
  "control_room_certificate",
  "ras certificate",
  "ras_certificate",
];

const DOCUMENT_DISPLAY_NAME: Record<string, string> = {
  passport: "Passport",
  visa: "Visa",
  "driver license front": "Driver Licence (Front)",
  "driver license back": "Driver Licence (Back)",
  "security license": "Security Licence",
  "working with children": "Working With Children Check (WWCC)",
  "working with children check": "Working With Children Check (WWCC)",
  wwcc: "Working With Children Check (WWCC)",
  "employment application form": "Employment Application Form",
  "application form": "Employment Application Form",
  "tfn declaration": "TFN Declaration",
  "superannuation form": "Superannuation Form",
  "first aid": "First Aid Certificate",
  "first aid certificate": "First Aid Certificate",
  cpr: "CPR Certificate",
  "cpr certificate": "CPR Certificate",
  vaccination: "Vaccination Certificate",
  "vaccination certificate": "Vaccination Certificate",
  "citizen ship": "Citizen Ship",
  medicare: "Medicare",
  "birth certificate": "Birth Certificate",
  "white card": "White Card",
  "police check": "Police Check",
  "control room": "Control Room Certificate",
  control_room: "Control Room Certificate",
  "control room ": "Control Room Certificate", // because of the space left after remove

  ras: "RAS Certificate",
  "ras ": "RAS Certificate",
  "msic card": "MSIC Card",
  msic: "MSIC Card",
};

const getDisplayName = (docName?: string): string => {
  if (!docName) return "Unknown Document";

  let key = docName
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, " "); // normalize underscores & multiple spaces

  // Special cases
  key = key.replace(/check \(wwcc\)/i, "working with children");
  key = key.replace(/working with children check/i, "working with children");

  // Try exact match first
  if (DOCUMENT_DISPLAY_NAME[key]) {
    return DOCUMENT_DISPLAY_NAME[key];
  }

  // Fallback: try without the word "certificate"
  const keyWithoutCert = key.replace(/\s*certificate\s*/i, " ").trim();
  if (DOCUMENT_DISPLAY_NAME[keyWithoutCert]) {
    return DOCUMENT_DISPLAY_NAME[keyWithoutCert];
  }

  // Final fallback
  return docName.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()); // "Control Room Certificate"
};

const isAllowedDocument = (docName?: string): boolean => {
  if (!docName) return false;
  const key = docName
    .toLowerCase()
    .replace(/[\s_]+/g, " ")
    .trim();
  return ALLOWED_DOC_NAMES.some((allowed) => {
    const a = allowed.replace(/[\s_]+/g, " ").trim();
    return key === a || key.includes(a) || a.includes(key);
  });
};

const THEME = {
  background: "#050807",

  accent: "#366bf0",
  teal: "#A6BE4E",
  textLight: "#FFFFFF",
  textMuted: "#6C7A89",
  border: "rgba(255, 255, 255, 0.1)",

  tealDark: "#0077b6",
  bgDark: "#141929",
  cardBg: "#1e2538",

  textMain: "#ffffff",

  error: "#ff6b6b",
  success: "#2ec4b6",
};

interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  status: "Inactive" | "Active";
  profileImage: string | null;
}

interface StaffDocument {
  id: number;
  user_id: number;
  document_category: string;
  document_name: string;
  document_type?: string;
  document_no?: string;
  document_expiry?: string;
  file?: string;
  exp?: boolean;
  no?: boolean;
}

interface AddStaffForm {
  name: string;
  email: string;
  // password: string;
  phone: string;
  security_license_no: string;
  gender: string;
  address: string;
  city?: string;
  state?: string;
  country?: string;
  coordinates?: string;
}

interface EditStaffForm {
  name: string;
  email: string;
  phone: string;
  security_license_no: string;
  gender: string;
  address: string;
  // password?: string;
  city?: string;
  state?: string;
  country?: string;
  coordinates?: string;
}

const EMPTY_ADD_FORM: AddStaffForm = {
  name: "",
  email: "",
  // password: "",
  phone: "",
  security_license_no: "",
  gender: "",
  address: "",
  city: undefined,
  state: undefined,
  country: undefined,
  coordinates: undefined,
};

const EMPTY_EDIT_FORM: EditStaffForm = {
  name: "",
  email: "",
  phone: "",
  security_license_no: "",
  gender: "",
  address: "",
  // password: undefined,
  city: undefined,
  state: undefined,
  country: undefined,
  coordinates: undefined,
};

const isImageFile = (
  fileStr?: string | null,
  mimeType?: string | null,
): boolean => {
  if (!fileStr && !mimeType) return false;
  if (mimeType && mimeType.startsWith("image/")) return true;
  if (!fileStr) return false;
  return /\.(jpg|jpeg|png|gif|webp)$/i.test(fileStr);
};

const getFileUrl = (file?: string | null): string | null => {
  if (!file) return null;
  if (file.startsWith("http") || file.startsWith("file://")) return file;
  return `${FILE_BASE_URL}${file}`;
};

const getExpiryStatus = (
  expiryStr?: string,
): "expired" | "expiring_soon" | "ok" | "none" => {
  if (!expiryStr) return "none";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryStr);
  expiry.setHours(0, 0, 0, 0);
  const diff = Math.ceil((expiry.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return "expired";
  if (diff <= 30) return "expiring_soon";
  return "ok";
};

const formatAUDate = (dateSource?: string | Date | null): string => {
  if (!dateSource) return "—";
  if (dateSource instanceof Date) {
    return `${String(dateSource.getDate()).padStart(2, "0")}/${String(
      dateSource.getMonth() + 1,
    ).padStart(2, "0")}/${dateSource.getFullYear()}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(dateSource)) return dateSource;
  const [year, month, day] = dateSource.split("-");
  if (!year || !month || !day) return dateSource;
  return `${day}/${month}/${year}`;
};

const parseApiExpiryDate = (value: string): Date | null => {
  if (!value) return null;
  const ddmmyyyy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
    return isNaN(d.getTime()) ? null : d;
  }
  const yyyymmdd = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (yyyymmdd) {
    const [, yyyy, mm, dd] = yyyymmdd;
    const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
};

const isVerifiableDocType = (opts: {
  label?: string | null;
  value?: string | null;
  category?: string | null;
}): boolean => {
  const docName = (opts.label || opts.value || "").toLowerCase().trim();
  return VERIFIABLE_DOCUMENT_NAMES.some(
    (keyword) => docName === keyword || docName.includes(keyword),
  );
};

/** Working With Children Check (WWCC) is exempt from the file / document-number /
 *  expiry-date match checks. Every other document keeps the restriction. */
const isWwccDoc = (value?: string | null, label?: string | null): boolean =>
  resolveDocumentTypeKey(value || "", label || "") === "working_with_children";

/** White Card has no expiry date printed on it, so only the number is matched. */
const isWhiteCardDoc = (
  value?: string | null,
  label?: string | null,
): boolean => resolveDocumentTypeKey(value || "", label || "") === "white_card";

/** The back of a driver licence carries neither the number nor the expiry. */
const isDriverLicenseBackDoc = (
  value?: string | null,
  label?: string | null,
): boolean =>
  resolveDocumentTypeKey(value || "", label || "") === "driver_license_back";

const extractAddressComponents = (
  components: any[],
): { city: string; state: string; country: string; countryCode: string } => {
  let city = "",
    state = "",
    country = "",
    countryCode = "";
  components.forEach((component: any) => {
    const types: string[] = component.types || [];
    if (
      types.includes("locality") ||
      types.includes("postal_town") ||
      types.includes("sublocality_level_1")
    ) {
      if (!city) city = component.long_name;
    }
    if (types.includes("administrative_area_level_1"))
      state = component.short_name.toLowerCase();
    if (types.includes("country")) {
      country = component.long_name;
      countryCode = component.short_name;
    }
  });
  return { city, state, country, countryCode };
};

const LazyImage = ({ uri, style }: { uri: string; style: any }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 10000);
    return () => clearTimeout(t);
  }, []);
  if (error) return null;
  return (
    <View style={[style, { justifyContent: "center", alignItems: "center" }]}>
      <Image
        source={{ uri, cache: "force-cache" }}
        style={[style, { position: "absolute", top: 0, left: 0 }]}
        resizeMode="cover"
        onLoadStart={() => {
          setLoading(true);
          setError(false);
        }}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setError(true);
        }}
      />
      {loading && <ActivityIndicator color={COLORS.primary} size="small" />}
    </View>
  );
};

const ExpiryBadge = ({
  status,
}: {
  status: "expired" | "expiring_soon" | "ok" | "none";
}) => {
  if (status === "none" || status === "ok") return null;
  const isExpired = status === "expired";
  return (
    <View
      style={[
        docStyles.badge,
        isExpired ? docStyles.badgeExpired : docStyles.badgeExpiringSoon,
      ]}
    >
      <Text
        style={[
          docStyles.badgeText,
          isExpired
            ? docStyles.badgeTextExpired
            : docStyles.badgeTextExpiringSoon,
        ]}
      >
        {isExpired ? "Expired" : "Expiring Soon"}
      </Text>
    </View>
  );
};

const FormField = ({
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
}: {
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  secureTextEntry?: boolean;
}) => (
  <TextInput
    style={styles.input}
    placeholder={placeholder}
    placeholderTextColor={COLORS.textMuted}
    value={value}
    onChangeText={onChangeText}
    secureTextEntry={secureTextEntry}
    autoCorrect={false}
    autoCapitalize="none"
    blurOnSubmit={false}
  />
);

type Props = { navigation: any };

export default function StaffManagement({ navigation }: Props) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [rawStaff, setRawStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState<AddStaffForm>(EMPTY_ADD_FORM);
  const [addLoading, setAddLoading] = useState(false);
  const [addPredictions, setAddPredictions] = useState<any[]>([]);
  const [showAddSuggestions, setShowAddSuggestions] = useState(false);
  const [addErrors, setAddErrors] = useState<any>({});

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState<EditStaffForm>(EMPTY_EDIT_FORM);
  const [editErrors, setEditErrors] = useState<any>({});
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editPredictions, setEditPredictions] = useState<any[]>([]);
  const [showEditSuggestions, setShowEditSuggestions] = useState(false);

  const [activeModalTab, setActiveModalTab] = useState<
    "personal" | "documents" | "onboarding"
  >("personal");

  const [staffDocuments, setStaffDocuments] = useState<StaffDocument[]>([]);
  const [currentStaffUserId, setCurrentStaffUserId] = useState<number | null>(
    null,
  );

  const [docModalVisible, setDocModalVisible] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState<{
    label: string;
    value: string;
    category: string;
  } | null>(null);
  const [documentNumber, setDocumentNumber] = useState("");
  const [expirationDate, setExpirationDate] = useState<Date | null>(null);
  const [showInlineCalendar, setShowInlineCalendar] = useState(false);
  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(new Date());
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [uploadedFilePath, setUploadedFilePath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fileError, setFileError] = useState("");
  const [docNumberError, setDocNumberError] = useState("");
  const [expiryError, setExpiryError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  // true while the picked file is being read (OCR) for the number / expiry match
  const [checkingContent, setCheckingContent] = useState(false);
  // Toast shown INSIDE the document modal (the global Toast renders behind a Modal)
  const [docToast, setDocToast] = useState<{
    type: "error" | "success" | "info";
    text1: string;
    text2?: string;
  } | null>(null);
  const docToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Text read (OCR) from the file picked in the modal
  const scannedTextRef = useRef<string>("");
  // File text read during the current Save (so a saved file is scanned only once)
  const fileTextCacheRef = useRef<string | null>(null);
  // Number / expiry (YYYY-MM-DD) saved before an edit started (skip re-check if unchanged)
  const originalDocNoRef = useRef<string>("");
  const originalExpiryRef = useRef<string>("");

  const needsVerification = selectedDocType
    ? isVerifiableDocType(selectedDocType)
    : false;
  const isExpiryLocked = needsVerification;

  useEffect(() => {
    getStaff();
  }, []);

  const getAuthHeaders = async () => {
    const token = await AsyncStorage.getItem("@auth_token");
    return { Authorization: `Bearer ${token}` };
  };

  const getMyUserId = async (): Promise<number | null> => {
    const userData = await AsyncStorage.getItem("user");
    if (!userData) return null;
    return JSON.parse(userData).id;
  };

  const mapStaffList = (apiData: any[]): StaffMember[] =>
    apiData.map((item: any) => ({
      id: item.id.toString(),
      name: item.name || "N/A",
      email: item.email || "N/A",
      phone: item.staff?.phone || item.phone || "N/A",
      location: item.address || "N/A",
      status: item.is_active ? "Active" : "Inactive",
      profileImage:
        getProfileImage(item?.staff?.profile_image || item?.profile_image) ||
        null,
    }));

  const getStaff = async () => {
    try {
      setLoading(true);
      const userId = await getMyUserId();
      if (!userId) return;
      const headers = await getAuthHeaders();
      const response = await axios.get(
        `${BASE_URL}/get-contractor-staff/${userId}`,
        { headers },
      );
      const apiData = response.data?.guards || [];
      setRawStaff(apiData);
      setStaff(mapStaffList(apiData));
    } catch (e: any) {
      console.log("getStaff error:", e?.response?.data || e.message);
    } finally {
      setLoading(false);
    }
  };

  const capitalizeWords = (text = "") =>
    text
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");

  const normalizeGender = (g?: string) =>
    g ? g.charAt(0).toUpperCase() + g.slice(1).toLowerCase() : "";

  const fetchPlaces = async (text: string, isAdd: boolean) => {
    if (text.length < 3) {
      isAdd
        ? (setAddPredictions([]), setShowAddSuggestions(false))
        : (setEditPredictions([]), setShowEditSuggestions(false));
      return;
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
        text,
      )}&components=country:au&language=en&key=${GOOGLE_API_KEY}`;

      const res = await fetch(url);
      const json = await res.json();

      if (isAdd) {
        setAddPredictions(json.predictions || []);
        setShowAddSuggestions(true);
      } else {
        setEditPredictions(json.predictions || []);
        setShowEditSuggestions(true);
      }
    } catch (err) {
      console.error("Google Places Error:", err);
      isAdd
        ? (setAddPredictions([]), setShowAddSuggestions(false))
        : (setEditPredictions([]), setShowEditSuggestions(false));
    }
  };

  const selectPlace = async (
    description: string,
    placeId: string,
    isAdd: boolean,
  ) => {
    Keyboard.dismiss();

    if (isAdd) {
      setAddForm((p) => ({ ...p, address: description }));
      setShowAddSuggestions(false);
      setAddPredictions([]);
    } else {
      setEditForm((p) => ({ ...p, address: description }));
      setShowEditSuggestions(false);
      setEditPredictions([]);
    }

    try {
      const detailRes = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=address_components,geometry&key=${GOOGLE_API_KEY}`,
      );
      const detailJson = await detailRes.json();
      const result = detailJson?.result;
      if (!result) return;

      const { city, state, country, countryCode } = extractAddressComponents(
        result.address_components || [],
      );

      const lat = result.geometry?.location?.lat;
      const lng = result.geometry?.location?.lng;
      const coordinates = lat && lng ? `${lat},${lng}` : undefined;

      if (isAdd) {
        setAddForm((p) => ({
          ...p,
          city: city || p.city,
          state: state || p.state,
          country: country || p.country,
          coordinates: coordinates || p.coordinates,
        }));
      } else {
        setEditForm((p) => ({
          ...p,
          city: city || p.city,
          state: state || p.state,
          country: country || p.country,
          coordinates: coordinates || p.coordinates,
        }));
      }
    } catch (err) {
      console.log("Place details error:", err);
    }
  };

  const ausPhoneRegex = /^(?:\+?61|0)[2-478](?:[ -]?[0-9]){8}$/;

  const validateAdd = () => {
    const e: any = {};
    if (!addForm.name.trim()) e.name = "Full name is required";

    if (!addForm.email.trim()) e.email = "Email is required";
    else if (
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(addForm.email)
    )
      e.email = "Invalid email";

    // if (!addForm.password.trim()) e.password = "Password is required";
    // else if (addForm.password.length < 8) e.password = "Min 8 characters";

    if (!addForm.phone.trim()) e.phone = "Phone is required";
    else if (!ausPhoneRegex.test(addForm.phone.replace(/[\s()+-]/g, "")))
      e.phone = "Must be a valid Australian phone number";

    if (!addForm.address.trim()) e.address = "Address is required";

    setAddErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateEdit = () => {
    const e: any = {};
    if (!editForm.name.trim()) e.name = "Full name is required";

    if (!editForm.email.trim()) e.email = "Email is required";
    else if (
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(editForm.email)
    )
      e.email = "Invalid email";

    if (!editForm.phone.trim()) e.phone = "Phone is required";
    else if (!ausPhoneRegex.test(editForm.phone.replace(/[\s()+-]/g, "")))
      e.phone = "Must be a valid Australian phone number";

    if (!editForm.address.trim()) e.address = "Address is required";

    setEditErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── ADD STAFF: STEP 1 (Personal Information) ───────────────────────────
  // Validates + creates the staff record via the API, then — instead of
  // showing an Alert — switches the modal straight to the Documents tab so
  // the user can carry on filling documents in the same modal. This is
  // triggered by the "Next" button.
  const addStaffAndProceed = async () => {
    if (!validateAdd()) return;
    try {
      setAddLoading(true);
      const headers = await getAuthHeaders();
      const userId = await getMyUserId();

      const payload: any = {
        name: addForm.name,
        email: addForm.email,
        // password: addForm.password,
        phone: addForm.phone,
        security_license_no: addForm.security_license_no,
        gender: addForm.gender,
        address: addForm.address,
        user_id: userId,
      };
      if (addForm.city) payload.city = addForm.city;
      if (addForm.state) payload.state = addForm.state;
      if (addForm.country) payload.country = addForm.country;
      if (addForm.coordinates) payload.coordinates = addForm.coordinates;

      const createdEmail = addForm.email;

      await axios.post(`${BASE_URL}/admin/create-staff`, payload, {
        headers,
      });

      const response = await axios.get(
        `${BASE_URL}/get-contractor-staff/${userId}`,
        { headers },
      );
      const apiData = response.data?.guards || [];
      setRawStaff(apiData);
      setStaff(mapStaffList(apiData));

      const newStaff = apiData.find(
        (g: any) => g.email?.toLowerCase() === createdEmail.toLowerCase(),
      );

      if (newStaff) {
        setCurrentStaffUserId(newStaff.id);
        setEditingStaffId(newStaff.id.toString());
        setStaffDocuments(newStaff.documents || []);
      }

      setAddErrors({});
      setActiveModalTab("documents");
      Toast.show({
        type: "success",
        text1: "Staff added",
        text2: "Now add the required documents.",
        position: "top",
      });
    } catch (e: any) {
      const errorData = e?.response?.data;
      const newErrors: any = {};
      if (errorData?.errors?.email)
        newErrors.email = errorData.errors.email[0] || "Email already taken";
      else if (errorData?.message) newErrors.email = errorData.message;
      else newErrors.email = "Failed to add staff. Please try again.";
      setAddErrors(newErrors);
      Toast.show({
        type: "error",
        text1: "Validation Error",
        text2: newErrors.email,
        position: "top",
      });
    } finally {
      setAddLoading(false);
    }
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setAddForm(EMPTY_ADD_FORM);
    setAddErrors({});
    setActiveModalTab("personal");
    setCurrentStaffUserId(null);
    setEditingStaffId(null);
    setStaffDocuments([]);
    closeDocModal();
    getStaff();
  };

  const clearPersonalInfo = (isAdd: boolean) => {
    if (isAdd) {
      setAddForm((p) => ({
        ...p,
        address: "",
        city: undefined,
        state: undefined,
        country: undefined,
      }));
      setAddPredictions([]);
      setShowAddSuggestions(false);
    } else {
      setEditForm((p) => ({
        ...p,
        address: "",
        city: undefined,
        state: undefined,
        country: undefined,
      }));
      setEditPredictions([]);
      setShowEditSuggestions(false);
    }
  };
  const getProfileImage = (path?: string | null): string | undefined => {
    if (!path) {
      return undefined;
    }

    if (path.startsWith("http")) {
      return path;
    }

    const imageUrl = `${Base_Url}/storage/${path}`;

    return imageUrl;
  };

  const openEditModal = (
    item: StaffMember,
    initialTab: "personal" | "documents" | "onboarding" = "personal",
  ) => {
    const raw = rawStaff.find((g) => g.id.toString() === item.id);
    if (!raw) return;

    setEditingStaffId(item.id);
    setCurrentStaffUserId(raw.id);
    setEditForm({
      name: raw.name || "",
      email: raw.email || "",
      phone: raw.staff?.phone || raw.phone || "",
      security_license_no: raw.staff?.security_license_no || "",
      gender: normalizeGender(raw.staff?.gender || raw.gender),
      address: raw.address || "",
      // password: undefined,
      city: raw.city || "",
      state: raw.state || "",
      country: raw.country || "",
      coordinates: raw.coordinates || raw.current_coordinates || "",
    });
    setStaffDocuments(raw.documents || []);
    setActiveModalTab(initialTab); // ← use the passed tab
    setEditErrors({});
    setShowEditModal(true);
  };

  const updateStaffAndProceed = async () => {
    if (!editingStaffId || !validateEdit()) return;
    try {
      setEditLoading(true);
      const headers = await getAuthHeaders();
      const userId = await getMyUserId();
      const payload: any = {
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        security_license_no: editForm.security_license_no,
        gender: editForm.gender,
        address: editForm.address,
        user_id: userId,
      };
      if (editForm.city) payload.city = editForm.city;
      if (editForm.state) payload.state = editForm.state;
      if (editForm.country) payload.country = editForm.country;
      if (editForm.coordinates) payload.coordinates = editForm.coordinates;
      // if (editForm.password?.trim()) payload.password = editForm.password;
      await axios.put(
        `${BASE_URL}/admin/update-staff/${editingStaffId}`,
        payload,
        { headers },
      );
      getStaff();
      const refreshResponse = await axios.get(
        `${BASE_URL}/get-contractor-staff/${userId}`,
        { headers },
      );
      const apiData = refreshResponse.data?.guards || [];
      setRawStaff(apiData);
      const thisStaff = apiData.find((g: any) => g.id === currentStaffUserId);
      if (thisStaff) setStaffDocuments(thisStaff.documents || []);
      setEditErrors({});
      setActiveModalTab("documents");
      Toast.show({
        type: "success",
        text1: "Staff updated",
        text2: "Review the documents below.",
        position: "top",
      });
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || "Failed to update staff.",
        position: "top",
      });
    } finally {
      setEditLoading(false);
    }
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    closeDocModal();
    setActiveModalTab("personal");
    setEditingStaffId(null);
    setCurrentStaffUserId(null);
    setStaffDocuments([]);
    getStaff();
  };

  const deleteStaff = (id: string, name: string) => {
    Alert.alert("Delete Staff", `Delete "${name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const headers = await getAuthHeaders();
            await axios.delete(`${BASE_URL}/admin/staff-delete/${id}`, {
              headers,
            });
            getStaff();
          } catch {
            Alert.alert("Error", "Failed to delete staff.");
          }
        },
      },
    ]);
  };

  const DYNAMIC_DOC_TYPES = useMemo(() => {
    const typesMap = new Map<
      string,
      { label: string; value: string; category: string }
    >();
    if (Array.isArray(staffDocuments)) {
      staffDocuments.forEach((doc: any) => {
        const docName = doc.document_name || "";
        const normalizedKey = docName.toLowerCase().replace(/[\s_]+/g, "");
        if (
          docName &&
          !typesMap.has(normalizedKey) &&
          isAllowedDocument(docName)
        ) {
          typesMap.set(normalizedKey, {
            label: docName,
            value: docName,
            category: doc.document_category || "contractor_staff",
          });
        }
      });
    }
    return Array.from(typesMap.values());
  }, [staffDocuments]);

  const mergedDocList = useMemo(() => {
    const filteredDocs = staffDocuments.filter((doc) =>
      isAllowedDocument(doc.document_name || doc.document_type),
    );
    const result: any[] = filteredDocs.map((doc) => {
      const reqDef = DYNAMIC_DOC_TYPES.find((r) => {
        const rVal = r.value.toLowerCase().replace(/[\s_]+/g, "");
        const dName = (doc.document_name || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");
        const dType = (doc.document_type || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");
        return dName === rVal || dType === rVal;
      });
      return { ...doc, _reqDef: reqDef };
    });
    DYNAMIC_DOC_TYPES.forEach((req) => {
      const alreadyPresent = filteredDocs.some((d) => {
        const rVal = req.value.toLowerCase().replace(/[\s_]+/g, "");
        const dName = (d.document_name || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");
        const dType = (d.document_type || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");
        return dName === rVal || dType === rVal;
      });
      if (!alreadyPresent) {
        result.push({
          id: -1,
          user_id: currentStaffUserId || 0,
          document_category: req.category,
          document_name: req.value,
          document_type: req.value.toLowerCase().replace(/\s+/g, "_"),
          _reqDef: req,
        });
      }
    });
    return result;
  }, [staffDocuments, DYNAMIC_DOC_TYPES, currentStaffUserId]);

  const allDocumentsFilled = useMemo(() => {
    if (!mergedDocList || mergedDocList.length === 0) return false;

    const securityDocs = mergedDocList.filter((doc: any) => {
      const name = (doc.document_name || doc.document_type || "")
        .toLowerCase()
        .replace(/[\s_]+/g, " ")
        .trim();
      return (
        name.includes("security license") || name.includes("security licence")
      );
    });

    if (securityDocs.length === 0) return false;

    return securityDocs.every(
      (doc: any) => !!(doc.file && String(doc.file).trim().length > 0),
    );
  }, [mergedDocList]);

  const openFile = async (file?: string | null) => {
    const url = getFileUrl(file);
    if (!url) return;
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) await Linking.openURL(url);
      else
        Toast.show({
          type: "error",
          text1: "Cannot open file",
          position: "top",
        });
    } catch {
      Toast.show({
        type: "error",
        text1: "Failed to open file",
        position: "top",
      });
    }
  };

  const hideDocToast = () => {
    if (docToastTimerRef.current) clearTimeout(docToastTimerRef.current);
    docToastTimerRef.current = null;
    setDocToast(null);
  };

  /** Same call shape as Toast.show, but drawn above the document modal. */
  const showDocToast = (opts: {
    type?: string;
    text1?: string;
    text2?: string;
    [key: string]: any;
  }) => {
    if (docToastTimerRef.current) clearTimeout(docToastTimerRef.current);
    setDocToast({
      type:
        opts.type === "success" || opts.type === "info" ? opts.type : "error",
      text1: opts.text1 || "",
      text2: opts.text2,
    });
    docToastTimerRef.current = setTimeout(
      () => setDocToast(null),
      opts.type === "success" ? 3000 : 6000,
    );
  };

  const resetDocForm = () => {
    hideDocToast();
    setSelectedFile(null);
    setUploadedFilePath(null);
    setDocumentNumber("");
    setExpirationDate(null);
    setShowInlineCalendar(false);
    setCurrentCalendarMonth(new Date());
    setFileError("");
    setDocNumberError("");
    setExpiryError("");
    setVerifying(false);
    setIsVerified(false);
    setCheckingContent(false);
    scannedTextRef.current = "";
    fileTextCacheRef.current = null;
    originalDocNoRef.current = "";
    originalExpiryRef.current = "";
  };

  const closeDocModal = () => {
    setDocModalVisible(false);
    resetDocForm();
  };

  const openDocModal = (
    docType: { label: string; value: string; category: string },
    existingDoc?: StaffDocument,
  ) => {
    resetDocForm();
    setSelectedDocType(docType);

    const isVerifiable = isVerifiableDocType(docType);
    if (existingDoc && existingDoc.id !== -1) {
      setDocumentNumber(existingDoc.document_no || "");
      originalDocNoRef.current = (existingDoc.document_no || "").trim();
      if (existingDoc.document_expiry) {
        const parsed = parseApiExpiryDate(existingDoc.document_expiry);
        if (parsed) {
          setExpirationDate(parsed);
          setCurrentCalendarMonth(parsed);
          originalExpiryRef.current = toDateKey(parsed);
        }
      }
      if (existingDoc.file) setUploadedFilePath(existingDoc.file);
      setIsVerified(
        isVerifiable
          ? !!(existingDoc.document_no && existingDoc.document_expiry)
          : true,
      );
    } else {
      setIsVerified(!isVerifiable);
    }
    setDocModalVisible(true);
  };

  /** Reads all text inside a picked photo / PDF (OCR). null = could not read. */
  const readDocumentText = async (file: {
    uri: string;
    type?: string | null;
  }): Promise<string | null> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race<string>([
        extractDocumentText(file.uri, file.type),
        new Promise<string>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 60000);
        }),
      ]);
    } catch (e) {
      console.log("Document OCR failed:", e);
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  /**
   * Text of the file being saved (read once per Save).
   * - file picked in this session → text read at upload time
   * - already saved file → downloaded and read
   * Returns null when the file could not be read.
   */
  const loadFileTextForCheck = async (): Promise<string | null> => {
    if (fileTextCacheRef.current !== null) return fileTextCacheRef.current;

    let text = "";
    if (selectedFile) {
      text = scannedTextRef.current;
    } else if (uploadedFilePath) {
      const url = getFileUrl(uploadedFilePath);
      if (!url) return null;
      const ext = (uploadedFilePath.split(".").pop() || "jpg")
        .split("?")[0]
        .toLowerCase();
      const localPath = `${
        RNFS.CachesDirectoryPath
      }/numcheck_${Date.now()}.${ext}`;
      try {
        await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
        const read = await readDocumentText({
          uri: `file://${localPath}`,
          type: ext === "pdf" ? "application/pdf" : `image/${ext}`,
        });
        text = read || "";
      } catch (e) {
        console.log("File check download failed:", e);
        return null;
      } finally {
        RNFS.unlink(localPath).catch(() => {});
      }
    }
    fileTextCacheRef.current = text;
    return text;
  };

  /**
   * Document number ↔ file check.
   * The number typed in the form must appear inside the uploaded photo / PDF.
   * Returns an error message when it does NOT match (nothing is saved),
   * or null when it matches / does not need checking.
   */
  const verifyNumberMatchesFile = async (): Promise<string | null> => {
    const number = documentNumber.trim();
    if (!number || !selectedDocType) return null;
    if (isWwccDoc(selectedDocType.value, selectedDocType.label)) return null;
    if (isDriverLicenseBackDoc(selectedDocType.value, selectedDocType.label))
      return null;
    if (!selectedFile && !uploadedFilePath) return null;
    // Existing saved file: only re-check when the number was changed
    if (
      !selectedFile &&
      uploadedFilePath &&
      number === originalDocNoRef.current
    )
      return null;

    const docLabel = getDisplayName(
      selectedDocType.label || selectedDocType.value,
    );
    const unreadable =
      "We could not read the uploaded file to verify the document number. Please upload a clearer photo or PDF.";

    const text = await loadFileTextForCheck();
    if (text === null || !text.trim()) return unreadable;
    if (!textContainsDocumentNumber(text, number)) {
      return `The document number "${number}" does not match the number found in the uploaded ${docLabel} file. Please correct the number or upload the correct file.`;
    }
    return null;
  };

  /**
   * Expiry date ↔ file check.
   * The expiry date chosen in the form must be written somewhere inside the
   * uploaded photo / PDF (any common date format). Returns an error message
   * when it is NOT found (nothing is saved), or null when it matches / does
   * not need checking.
   */
  const verifyExpiryMatchesFile = async (): Promise<string | null> => {
    if (!selectedDocType || !expirationDate) return null;
    // Auto-filled from online verification (Visa / Security Licence) → nothing to compare
    if (needsVerification) return null;
    if (isWwccDoc(selectedDocType.value, selectedDocType.label)) return null;
    if (isWhiteCardDoc(selectedDocType.value, selectedDocType.label))
      return null;
    if (isDriverLicenseBackDoc(selectedDocType.value, selectedDocType.label))
      return null;
    if (!selectedFile && !uploadedFilePath) return null;
    // Existing saved file: only re-check when the expiry date was changed
    if (
      !selectedFile &&
      uploadedFilePath &&
      toDateKey(expirationDate) === originalExpiryRef.current
    )
      return null;

    const docLabel = getDisplayName(
      selectedDocType.label || selectedDocType.value,
    );
    const text = await loadFileTextForCheck();
    if (text === null || !text.trim()) {
      return "We could not read the uploaded file to verify the expiry date. Please upload a clearer photo or PDF.";
    }
    if (!textHasAnyDate(text)) {
      return `We could not find any date in the uploaded ${docLabel} file. Please upload the correct file.`;
    }
    if (!textContainsDate(text, expirationDate)) {
      return `The expiry date ${formatAUDate(
        expirationDate,
      )} does not match any date found in the uploaded ${docLabel} file. Please correct the expiry date or upload the correct file.`;
    }
    return null;
  };

  const handleUpload = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: "photo",
        quality: 0.8,
        selectionLimit: 1,
      });
      if (result.didCancel || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!asset.type || !ALLOWED_FILE_TYPES.includes(asset.type)) {
        showDocToast({
          type: "error",
          text1: "Unsupported file type",
          position: "top",
        });
        return;
      }
      if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE) {
        showDocToast({
          type: "error",
          text1: "File too large (max 5MB)",
          position: "top",
        });
        return;
      }
      const file = {
        uri: asset.uri!,
        type: asset.type || "image/jpeg",
        name: asset.fileName || `file_${Date.now()}`,
      };

      setUploading(true);
      setFileError("");
      fileTextCacheRef.current = null;
      scannedTextRef.current = "";

      // Read the file's text so the number / expiry date can be matched on Save
      // (WWCC is exempt from the match, so it is not scanned)
      const skipScan =
        !!selectedDocType &&
        isWwccDoc(selectedDocType.value, selectedDocType.label);
      if (!skipScan) {
        setCheckingContent(true);
        const text = await readDocumentText(file);
        setCheckingContent(false);
        if (text === null) {
          const msg =
            "We could not read this file. Please upload a clearer photo or PDF.";
          setFileError(msg);
          showDocToast({
            type: "error",
            text1: "Document not accepted",
            text2: msg,
          });
          return; // nothing is uploaded – user can pick another file
        }
        scannedTextRef.current = text;

        // The file's CONTENT must be the selected document (e.g. a Security
        // Licence), otherwise it is not uploaded
        const typeKey = selectedDocType
          ? resolveDocumentTypeKey(selectedDocType.value, selectedDocType.label)
          : "";
        if (typeKey && selectedDocType) {
          const check = evaluateDocumentText(
            text,
            typeKey,
            selectedDocType.category || "",
            selectedDocType.label || selectedDocType.value || "",
          );
          if (!check.isValid) {
            const msg = check.error || "Invalid document.";
            setFileError(msg);
            showDocToast({
              type: "error",
              text1: "Document not accepted",
              text2: msg,
            });
            return; // nothing is uploaded – user can pick another file
          }
        }
      }

      setSelectedFile(file);
      const uploaded = await uploadFile(file);
      const filePath = uploaded?.url || uploaded?.path || uploaded?.file || "";
      setUploadedFilePath(filePath);
      showDocToast({
        type: "success",
        text1: "File uploaded",
        position: "top",
      });
    } catch {
      showDocToast({
        type: "error",
        text1: "Upload failed",
        position: "bottom",
      });
    } finally {
      setUploading(false);
      setCheckingContent(false);
    }
  };

  const handleVerifyDocument = async () => {
    console.log("========== DOCUMENT VERIFICATION START ==========");

    console.log("Selected document type:", selectedDocType);
    console.log("Document number:", documentNumber);
    console.log("Edit form state:", editForm.state);
    console.log("Add form state:", addForm.state);

    if (!selectedDocType) {
      console.log("❌ No document type selected");

      showDocToast({
        type: "error",
        text1: "Please select document type",
        position: "top",
      });
      return;
    }

    if (!documentNumber.trim()) {
      console.log("❌ Document number is empty");

      setDocNumberError("Please enter document number");
      return;
    }

    const userState = editForm.state || addForm.state;

    console.log("User state:", userState);

    if (!userState) {
      console.log("❌ State is missing");

      showDocToast({
        type: "error",
        text1: "State is required",
        text2: "Please add your State in Profile first",
        position: "top",
      });
      return;
    }

    try {
      setVerifying(true);
      setExpiryError("");

      const token = await AsyncStorage.getItem("@auth_token");

      console.log("Auth token exists:", !!token);

      const docNameLower = (
        selectedDocType.label ||
        selectedDocType.value ||
        ""
      )
        .toLowerCase()
        .trim();

      const isVisa = docNameLower.includes("visa");

      console.log("Document name:", docNameLower);
      console.log("Is Visa:", isVisa);

      let response;

      if (isVisa) {
        const visaPayload = {
          passport: documentNumber.trim(),
        };

        console.log("========== VISA VERIFICATION ==========");
        console.log("API URL:", `${BASE_URL}/admin/visa-check`);
        console.log("Request payload:", visaPayload);

        response = await axios.post(
          `${BASE_URL}/admin/visa-check`,
          visaPayload,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          },
        );
      } else {
        const verificationPayload = {
          document_type: selectedDocType.label,
          license_number: documentNumber.trim(),
          state: userState,
        };

        console.log("========== DOCUMENT VERIFICATION ==========");
        console.log(
          "API URL:",
          `${Api_Url}/documents-online-verification-staffoo`,
        );

        console.log("Request payload:", verificationPayload);

        response = await axios.post(
          `${Api_Url}/documents-online-verification-staffoo`,
          verificationPayload,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          },
        );
      }

      console.log("========== API RESPONSE ==========");
      console.log("Status:", response?.status);
      console.log("Response data:", response?.data);

      const data = response?.data;

      console.log("Success value:", data?.success);
      console.log("Message:", data?.message);

      if (data?.success === false) {
        console.log("❌ Verification failed from API");
        console.log("Failure response:", data);

        setIsVerified(false);
        setExpirationDate(null);

        showDocToast({
          type: "error",
          text1: data?.message || "Verification failed",
          position: "top",
        });

        return;
      }

      const expiryRaw =
        data?.expiry ||
        data?.expiry_date ||
        data?.document_expiry ||
        data?.data?.expiry ||
        data?.data?.expiry_date ||
        data?.data?.document_expiry;

      console.log("========== EXPIRY ==========");
      console.log("Expiry raw value:", expiryRaw);
      console.log("Expiry raw type:", typeof expiryRaw);

      if (expiryRaw) {
        const dateObj = parseApiExpiryDate(expiryRaw);

        console.log("Parsed expiry date:", dateObj);

        if (dateObj) {
          console.log("✅ Document verified successfully");
          console.log("Final expiry date:", dateObj);

          setExpirationDate(dateObj);
          setCurrentCalendarMonth(dateObj);
          setIsVerified(true);
          setShowInlineCalendar(false);

          showDocToast({
            type: "success",
            text1: data?.message || "Document verified",
            position: "top",
          });

          console.log("========== DOCUMENT VERIFICATION SUCCESS ==========");

          return;
        }

        console.log("❌ Could not parse expiry date");
      } else {
        console.log("❌ No expiry field found in API response");
        console.log("Available response keys:", Object.keys(data || {}));
      }

      setIsVerified(false);
      setExpirationDate(null);
      setExpiryError("Could not parse expiry date from verification");

      showDocToast({
        type: "error",
        text1: "Verification failed to parse expiry",
        position: "top",
      });
    } catch (error: any) {
      console.log("========== DOCUMENT VERIFICATION ERROR ==========");

      console.log("Error:", error);
      console.log("Error message:", error?.message);
      console.log("HTTP status:", error?.response?.status);
      console.log("API error response:", error?.response?.data);
      console.log("API error message:", error?.response?.data?.message);

      setIsVerified(false);
      setExpirationDate(null);

      showDocToast({
        type: "error",
        text1:
          error?.response?.data?.message ||
          error?.message ||
          "Verification failed",
        position: "top",
      });
    } finally {
      setVerifying(false);

      console.log("========== DOCUMENT VERIFICATION END ==========");
    }
  };

  const handleSaveDoc = async () => {
    let hasError = false;
    setFileError("");
    setDocNumberError("");
    setExpiryError("");
    if (!selectedFile && !uploadedFilePath) {
      setFileError("Please upload a file");
      hasError = true;
    }
    if (!documentNumber.trim()) {
      setDocNumberError("Please enter document number");
      hasError = true;
    }
    if (needsVerification) {
      if (!isVerified || !expirationDate) {
        showDocToast({
          type: "error",
          text1: "Please verify document first",
          position: "top",
        });
        return;
      }
    } else if (!expirationDate) {
      setExpiryError("Please select expiration date");
      hasError = true;
    }
    if (hasError) {
      showDocToast({
        type: "error",
        text1: "Please fill all mandatory fields",
        position: "top",
      });
      return;
    }
    setSaving(true);

    // ── Document number & expiry date must match the uploaded file.
    //    If either does not match → warning, and nothing is saved. ──
    fileTextCacheRef.current = null;
    const numberError = await verifyNumberMatchesFile();
    if (numberError) {
      setSaving(false);
      setDocNumberError("Number does not match in the uploaded file");
      showDocToast({
        type: "error",
        text1: "Document number does not match",
        text2: numberError,
      });
      return;
    }
    const expiryMismatch = await verifyExpiryMatchesFile();
    if (expiryMismatch) {
      setSaving(false);
      setExpiryError("Expiry date does not match the file");
      showDocToast({
        type: "error",
        text1: "Expiry date does not match",
        text2: expiryMismatch,
      });
      return;
    }

    try {
      let fileName = "";
      if (uploadedFilePath) {
        fileName = uploadedFilePath.split("/").pop() || uploadedFilePath;
      } else if (selectedFile?.name) {
        fileName = selectedFile.name;
      }

      const y = expirationDate!.getFullYear();
      const m = String(expirationDate!.getMonth() + 1).padStart(2, "0");
      const d = String(expirationDate!.getDate()).padStart(2, "0");
      const expDate = `${y}-${m}-${d}`;

      const existingDoc = staffDocuments.find((doc) => {
        const n = (doc.document_name || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");
        const t = (doc.document_type || "")
          .toLowerCase()
          .replace(/[\s_]+/g, "");
        const v = selectedDocType!.value.toLowerCase().replace(/[\s_]+/g, "");
        return n === v || t === v;
      });

      const payload: any = {
        user_id: currentStaffUserId,
        document_no: documentNumber.trim(),
        document_expiry: expDate,
        file: fileName,
        document_category: selectedDocType!.category,
      };

      if (existingDoc) {
        payload.id = existingDoc.id;
        payload.document_name =
          existingDoc.document_name || selectedDocType!.value;
        payload.document_type =
          existingDoc.document_type ||
          selectedDocType!.value.toLowerCase().replace(/\s+/g, "_");
        payload.exp = existingDoc.exp ?? false;
        payload.no = existingDoc.no ?? false;
      } else {
        payload.document_name = selectedDocType!.value;
        payload.document_type = selectedDocType!.value
          .toLowerCase()
          .replace(/\s+/g, "_");
        payload.exp = false;
        payload.no = false;
      }

      const token = await AsyncStorage.getItem("@auth_token");
      await axios.post(`${BASE_URL}/guard-update-documents`, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      Toast.show({
        type: "success",
        text1: "Document saved successfully",
        position: "top",
      });

      closeDocModal();

      await refreshStaffListAndStatus();
    } catch (err) {
      console.error(err);
      showDocToast({ type: "error", text1: "Save failed", position: "bottom" });
    } finally {
      setSaving(false);
    }
  };

  // Add near other helper functions
  const refreshStaffListAndStatus = async () => {
    try {
      const userId = await getMyUserId();
      const headers = await getAuthHeaders();

      const response = await axios.get(
        `${BASE_URL}/get-contractor-staff/${userId}`,
        { headers },
      );

      const apiData = response.data?.guards || [];

      // Update raw data
      setRawStaff(apiData);

      // Update main staff list with fresh is_active status
      setStaff(mapStaffList(apiData));

      // Also update documents for currently open add/edit modal
      const thisStaff = apiData.find((g: any) => g.id === currentStaffUserId);
      if (thisStaff) {
        setStaffDocuments(thisStaff.documents || []);
      }
    } catch (e) {
      console.log("Full refresh failed:", e);
    }
  };

  const refreshOnlyCurrentStaff = async () => {
    if (!currentStaffUserId) return;

    try {
      const userId = await getMyUserId();
      const headers = await getAuthHeaders();

      const response = await axios.get(
        `${BASE_URL}/get-contractor-staff/${userId}`,
        { headers },
      );

      const apiData = response.data?.guards || [];
      setRawStaff((prev) => {
        // Merge new data without full replace if possible
        const updated = [...prev];
        const index = updated.findIndex((g) => g.id === currentStaffUserId);
        if (index !== -1) {
          updated[index] =
            apiData.find((g: any) => g.id === currentStaffUserId) ||
            updated[index];
        }
        return updated;
      });

      const thisStaff = apiData.find((g: any) => g.id === currentStaffUserId);
      if (thisStaff) {
        setStaffDocuments(thisStaff.documents || []);
      }
    } catch (e) {
      console.log("Refresh failed", e);
    }
  };

  const calendarGrid = useMemo(() => {
    const year = currentCalendarMonth.getFullYear();
    const month = currentCalendarMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [currentCalendarMonth]);

  const changeMonth = (dir: "prev" | "next") => {
    setCurrentCalendarMonth((prev) => {
      const n = new Date(prev);
      n.setMonth(prev.getMonth() + (dir === "next" ? 1 : -1));
      return n;
    });
  };

  const renderModalPreview = () => {
    const fileUri =
      selectedFile?.uri ||
      (uploadedFilePath ? getFileUrl(uploadedFilePath) : null);
    const fileMime = selectedFile?.type || null;
    const fileName =
      selectedFile?.name || uploadedFilePath?.split("/").pop() || "Document";
    const isImg = isImageFile(fileUri, fileMime);
    if (!fileUri) return null;
    if (isImg) {
      return (
        <View style={docStyles.imagePlaceholder}>
          <LazyImage uri={fileUri} style={docStyles.previewImage} />
        </View>
      );
    }
    return (
      <View style={docStyles.docPreviewCard}>
        <View style={docStyles.docPreviewIconWrap}>
          <FileText size={48} color={COLORS.primary} />
        </View>
        <Text style={docStyles.docPreviewLabel} numberOfLines={2}>
          {fileName}
        </Text>
        <TouchableOpacity
          style={docStyles.viewDocButton}
          onPress={() => openFile(fileUri)}
        >
          <ExternalLink size={16} color="#fff" style={{ marginRight: 6 }} />
          <Text style={docStyles.viewDocButtonText}>OPEN DOCUMENT</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderFilledCard = (
    item: StaffDocument,
    docTypeDef: { label: string; value: string; category: string },
  ) => {
    const status = getExpiryStatus(item.document_expiry);
    const isImg = isImageFile(item.file);
    const ext = item.file?.split(".").pop()?.toUpperCase() || "";
    return (
      <LinearGradient
        colors={["#171d30", "#0f1322"]}
        style={[
          styles.cardGradientWrapper,
          {
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.08)",
          },
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.cardInnerContainer}>
          <View style={docStyles.cardTopRow}>
            <View style={docStyles.docIconBox}>
              <FileText size={18} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1, marginHorizontal: 10 }}>
              <Text style={docStyles.cardDocName} numberOfLines={1}>
                {getDisplayName(item.document_name)}
              </Text>
              <View style={docStyles.cardSubRow}>
                {!!ext && (
                  <View style={docStyles.extBadge}>
                    <Text style={docStyles.extBadgeText}>{ext}</Text>
                  </View>
                )}
                <ExpiryBadge status={status} />
              </View>
            </View>
            <TouchableOpacity
              style={docStyles.editDocBtn}
              onPress={() => openDocModal(docTypeDef, item)}
            >
              <Pencil size={13} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
          <View style={docStyles.divider} />
          <View style={docStyles.infoRow}>
            <Text style={docStyles.infoLabel}>Document Number</Text>
            <Text style={docStyles.infoValue}>{item.document_no || "—"}</Text>
          </View>
          <View style={docStyles.infoRow}>
            <Text style={docStyles.infoLabel}>Expiration Date</Text>
            <Text
              style={[
                docStyles.infoValue,
                status === "expired" && { color: "#ff6b6b" },
                status === "expiring_soon" && { color: "#f0a500" },
              ]}
            >
              {formatAUDate(item.document_expiry)}
            </Text>
          </View>
          <TouchableOpacity
            style={docStyles.viewBtn}
            onPress={() => openFile(item.file)}
          >
            <Eye size={17} color="#fff" style={{ marginRight: 8 }} />
            <Text style={docStyles.viewBtnText}>
              {isImg ? "VIEW IMAGE" : "VIEW / DOWNLOAD"}
            </Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  };

  const renderEmptyCard = (
    item: StaffDocument,
    docTypeDef: { label: string; value: string; category: string },
  ) => (
    <LinearGradient
      colors={["#171d30", "#0f1322"]}
      style={[
        styles.cardGradientWrapper,
        {
          borderStyle: "dashed",
          borderWidth: 1,
          borderColor: "rgba(255,255,255,0.08)",
        },
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <View style={styles.cardInnerContainer}>
        <View style={docStyles.cardTopRow}>
          <View
            style={[
              docStyles.docIconBox,
              { backgroundColor: "rgba(255,255,255,0.03)" },
            ]}
          >
            <FileText size={18} color={COLORS.textMuted} />
          </View>
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={[docStyles.cardDocName, { color: COLORS.textMuted }]}>
              {getDisplayName(item.document_name)}
            </Text>
            <Text style={{ color: "#aaa", fontSize: 11, marginTop: 2 }}>
              Add Required Document
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={docStyles.addCardButton}
          onPress={() => openDocModal(docTypeDef)}
        >
          <PlusCircle
            size={16}
            color={COLORS.primary}
            style={{ marginRight: 6 }}
          />
          <Text style={docStyles.addCardButtonText}>ADD DOCUMENT</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );

  const renderDocumentsTab = () => (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
    >
      {mergedDocList.length === 0 ? (
        <Text
          style={{
            color: COLORS.textMuted,
            textAlign: "center",
            marginTop: 40,
          }}
        >
          No documents found for this staff member.
        </Text>
      ) : (
        <>
          {mergedDocList.map((doc, index) => {
            const docTypeDef = doc._reqDef || {
              label: doc.document_name,
              value: doc.document_name,
              category: doc.document_category,
            };
            const isFilled = !!(doc.file && doc.file.trim().length > 0);

            const uniqueKey =
              doc.id && doc.id !== -1
                ? doc.id.toString()
                : `doc-${index}-${doc.document_name}`;

            return (
              <React.Fragment key={uniqueKey}>
                {isFilled
                  ? renderFilledCard(doc, docTypeDef)
                  : renderEmptyCard(doc, docTypeDef)}
              </React.Fragment>
            );
          })}
        </>
      )}
    </ScrollView>
  );

  const renderPersonalForm = (isAdd: boolean) => {
    const form = isAdd ? addForm : editForm;
    const setForm = isAdd
      ? (u: any) => setAddForm(u)
      : (u: any) => setEditForm(u);
    const errors = isAdd ? addErrors : editErrors;
    const predictions = isAdd ? addPredictions : editPredictions;
    const showSuggestions = isAdd ? showAddSuggestions : showEditSuggestions;

    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={80}
      >
        <ScrollView
          contentContainerStyle={styles.modalBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          <FormField
            placeholder="Full Name *"
            value={form.name}
            onChangeText={(t) => setForm((p: any) => ({ ...p, name: t }))}
          />
          {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}

          <FormField
            placeholder="Email *"
            value={form.email}
            onChangeText={(t) => {
              setForm((p: any) => ({ ...p, email: t }));
              if (errors.email)
                setAddErrors((prev: any) => ({ ...prev, email: "" }));
            }}
          />
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}

          {/* {isAdd && (
            <>
              <FormField
                placeholder="Password *"
                value={(form as AddStaffForm).password}
                onChangeText={(t) =>
                  setForm((p: any) => ({ ...p, password: t }))
                }
                secureTextEntry
              />
              {errors.password && (
                <Text style={styles.errorText}>{errors.password}</Text>
              )}
            </>
          )}
          {!isAdd && (
            <FormField
              placeholder="New Password (optional)"
              value={(form as EditStaffForm).password || ""}
              onChangeText={(t) => setForm((p: any) => ({ ...p, password: t }))}
              secureTextEntry
            />
          )} */}
          <FormField
            placeholder="Phone *"
            value={form.phone}
            onChangeText={(t) => {
              setForm((p: any) => ({ ...p, phone: t }));
              if (errors.phone) {
                if (isAdd) {
                  setAddErrors((prev: any) => ({ ...prev, phone: "" }));
                } else {
                  setEditErrors((prev: any) => ({ ...prev, phone: "" }));
                }
              }
            }}
          />
          {errors.phone && <Text style={styles.errorText}>{errors.phone}</Text>}

          <FormField
            placeholder="Security Licence No"
            value={form.security_license_no || ""}
            onChangeText={(t) =>
              setForm((p: any) => ({ ...p, security_license_no: t }))
            }
          />

          {/* Address autocomplete */}
          <View>
            <View style={{ position: "relative", justifyContent: "center" }}>
              <TextInput
                style={[styles.input, { paddingRight: 40 }]}
                placeholder="Start typing address... *"
                placeholderTextColor={COLORS.textMuted}
                value={form.address}
                onChangeText={(t) => {
                  setForm((p: any) => ({ ...p, address: t }));
                  fetchPlaces(t, isAdd);
                }}
                autoCorrect={false}
              />
              {!!form.address && (
                <TouchableOpacity
                  onPress={() => clearPersonalInfo(isAdd)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={{ position: "absolute", right: 14 }}
                >
                  <X size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              )}
            </View>
            {errors.address && (
              <Text style={styles.errorText}>{errors.address}</Text>
            )}
            {showSuggestions && predictions.length > 0 && (
              <View style={styles.suggestionsBox}>
                {predictions.map((pred: any) => (
                  <TouchableOpacity
                    key={pred.place_id}
                    style={styles.suggestionItem}
                    onPress={() =>
                      selectPlace(pred.description, pred.place_id, isAdd)
                    }
                  >
                    <MapPin size={14} color={COLORS.primary} />
                    <Text style={styles.suggestionText} numberOfLines={2}>
                      {pred.description}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {(form as any).city || (form as any).country ? (
            <View style={styles.autoFillRow}>
              {(form as any).city ? (
                <View style={styles.autoFillChip}>
                  <Text style={styles.autoFillChipText}>
                    City: {(form as any).city}
                  </Text>
                </View>
              ) : null}
              {(form as any).state ? (
                <View style={styles.autoFillChip}>
                  <Text style={styles.autoFillChipText}>
                    State: {(form as any).state?.toUpperCase()}
                  </Text>
                </View>
              ) : null}
              {(form as any).country ? (
                <View style={styles.autoFillChip}>
                  <Text style={styles.autoFillChipText}>
                    Country: {(form as any).country}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Gender */}
          <View style={styles.genderBlock}>
            <Text style={styles.label}>Gender</Text>
            <View style={styles.genderOptions}>
              {[
                { label: "Male", value: "male" },
                { label: "Female", value: "female" },
                { label: "Prefer not to say", value: "other" },
              ].map((g) => (
                <TouchableOpacity
                  key={g.value}
                  style={[
                    styles.genderOption,
                    form.gender?.toLowerCase() === g.value &&
                      styles.genderOptionActive,
                  ]}
                  onPress={() =>
                    setForm((p: any) => ({ ...p, gender: g.value }))
                  }
                >
                  <Text
                    style={
                      form.gender?.toLowerCase() === g.value
                        ? styles.genderOptionTextActive
                        : styles.genderOptionText
                    }
                  >
                    {g.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={{ height: 20 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  };

  const renderDocOverlay = () => {
    if (!docModalVisible) return null;
    return (
      <View style={docStyles.docOverlay}>
        <View style={docStyles.modalHeader}>
          <Text style={docStyles.modalTitle}>
            {getDisplayName(selectedDocType?.label || selectedDocType?.value)}
          </Text>
          <TouchableOpacity onPress={closeDocModal}>
            <X size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={docStyles.modalBody}
          keyboardShouldPersistTaps="handled"
        >
          <View style={docStyles.imageUploadArea}>
            {renderModalPreview()}
            <TouchableOpacity
              style={docStyles.uploadTriggerButton}
              onPress={handleUpload}
              disabled={uploading}
            >
              {uploading ? (
                <>
                  <ActivityIndicator color="#fff" />
                  {checkingContent ? (
                    <Text
                      style={[docStyles.uploadTriggerText, { marginLeft: 8 }]}
                    >
                      CHECKING FILE...
                    </Text>
                  ) : null}
                </>
              ) : (
                <>
                  <CloudUpload
                    size={18}
                    color="#fff"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={docStyles.uploadTriggerText}>
                    {selectedFile || uploadedFilePath
                      ? "REPLACE FILE"
                      : "UPLOAD FILE (IMAGE / PDF / DOC) *"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
            {fileError ? (
              <Text style={docStyles.errorText}>{fileError}</Text>
            ) : null}
          </View>

          <Text style={docStyles.fieldLabel}>DOCUMENT TYPE</Text>
          <View style={docStyles.dropdownSelector}>
            <Text style={docStyles.dropdownText}>
              {selectedDocType
                ? getDisplayName(selectedDocType.label || selectedDocType.value)
                : ""}
            </Text>
          </View>

          <Text style={[docStyles.fieldLabel, { marginTop: 18 }]}>
            DOCUMENT NUMBER *
          </Text>
          {needsVerification ? (
            <View style={{ flexDirection: "row" }}>
              <TextInput
                style={[
                  docStyles.inputBox,
                  {
                    flex: 1,
                    borderTopRightRadius: 0,
                    borderBottomRightRadius: 0,
                  },
                ]}
                placeholder="Enter document number"
                placeholderTextColor={COLORS.textMuted}
                value={documentNumber}
                maxLength={DOC_NO_MAX}
                autoCapitalize="characters"
                onChangeText={(t) => {
                  const f = t.toUpperCase();
                  setDocumentNumber(f);
                  if (f.trim()) setDocNumberError("");
                  setIsVerified(false);
                  setExpirationDate(null);
                  setExpiryError("");
                }}
              />
              <TouchableOpacity
                style={docStyles.verifyButton}
                disabled={verifying}
                onPress={handleVerifyDocument}
              >
                {verifying ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : (
                  <Text style={docStyles.verifyButtonText}>Verify</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <TextInput
              style={docStyles.inputBox}
              placeholder="Enter document number"
              placeholderTextColor={COLORS.textMuted}
              value={documentNumber}
              maxLength={DOC_NO_MAX}
              autoCapitalize="characters"
              onChangeText={(t) => {
                setDocumentNumber(t.toUpperCase());
                if (t.trim()) setDocNumberError("");
              }}
            />
          )}
          {docNumberError ? (
            <Text style={docStyles.errorText}>{docNumberError}</Text>
          ) : null}
          {needsVerification && !isVerified && (
            <Text style={docStyles.inputHelpText}>
              Tap "Verify" to validate this document and auto-fill its expiry
              date.
            </Text>
          )}

          <Text style={[docStyles.fieldLabel, { marginTop: 18 }]}>
            EXPIRATION DATE *
          </Text>
          <TouchableOpacity
            style={[
              docStyles.dateButton,
              isExpiryLocked && docStyles.dateButtonDisabled,
            ]}
            activeOpacity={isExpiryLocked ? 1 : 0.8}
            disabled={isExpiryLocked}
            onPress={() => {
              if (!isExpiryLocked) setShowInlineCalendar(true);
            }}
          >
            <Text
              style={[
                docStyles.dateText,
                { color: expirationDate ? "#fff" : COLORS.textMuted },
              ]}
            >
              {expirationDate
                ? formatAUDate(expirationDate)
                : needsVerification
                ? "Verify document to auto-fill expiry date"
                : "Tap to select expiry date"}
            </Text>
            {isExpiryLocked ? (
              <Lock size={16} color={COLORS.textMuted} />
            ) : (
              <CalendarIcon size={20} color={COLORS.primary} />
            )}
          </TouchableOpacity>
          {isExpiryLocked && (
            <Text style={docStyles.inputHelpText}>
              Auto-filled from verification — cannot be edited manually.
            </Text>
          )}
          {expiryError ? (
            <Text style={docStyles.errorText}>{expiryError}</Text>
          ) : null}

          <View style={{ height: 30 }} />
        </ScrollView>

        <TouchableOpacity
          style={docStyles.saveButton}
          onPress={handleSaveDoc}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={docStyles.saveButtonText}>SAVE DOCUMENT</Text>
          )}
        </TouchableOpacity>

        <Modal
          visible={showInlineCalendar && !isExpiryLocked}
          transparent
          animationType="fade"
          onRequestClose={() => setShowInlineCalendar(false)}
        >
          <TouchableWithoutFeedback
            onPress={() => setShowInlineCalendar(false)}
          >
            <View style={docStyles.calendarModalOverlay}>
              <TouchableWithoutFeedback>
                <View style={docStyles.inlineCalendar}>
                  <View style={docStyles.calendarHeaderRow}>
                    <Text style={docStyles.calendarMonthHeading}>
                      {currentCalendarMonth
                        .toLocaleString("default", {
                          month: "long",
                          year: "numeric",
                        })
                        .toUpperCase()}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 12 }}>
                      <TouchableOpacity
                        onPress={() => changeMonth("prev")}
                        style={docStyles.monthArrow}
                      >
                        <ChevronLeft size={20} color="#111" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => changeMonth("next")}
                        style={docStyles.monthArrow}
                      >
                        <ChevronRight size={20} color="#111" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={docStyles.weekDaysRow}>
                    {["SU", "MO", "TU", "WE", "TH", "FR", "SA"].map((d, i) => (
                      <Text key={i} style={docStyles.weekDayLabel}>
                        {d}
                      </Text>
                    ))}
                  </View>
                  <View style={docStyles.daysGrid}>
                    {calendarGrid.map((date, idx) => {
                      if (!date)
                        return <View key={idx} style={docStyles.dayCell} />;
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const target = new Date(date);
                      target.setHours(0, 0, 0, 0);
                      const isPast = target < today;
                      const isSelected =
                        expirationDate &&
                        date.toDateString() === expirationDate.toDateString();
                      return (
                        <TouchableOpacity
                          key={idx}
                          disabled={isPast}
                          style={[
                            docStyles.dayCell,
                            isSelected && docStyles.dayCellSelected,
                            isPast && docStyles.dayCellDisabled,
                          ]}
                          onPress={() => {
                            if (isPast) return;
                            setExpirationDate(date);
                            setExpiryError("");
                            setShowInlineCalendar(false);
                          }}
                        >
                          <Text
                            style={[
                              docStyles.dayText,
                              isSelected && docStyles.dayTextSelected,
                              isPast && docStyles.dayTextDisabled,
                            ]}
                          >
                            {date.getDate()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity
                    style={docStyles.calendarCloseBtn}
                    onPress={() => setShowInlineCalendar(false)}
                  >
                    <Text style={docStyles.calendarCloseBtnText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {docToast ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={hideDocToast}
            style={[
              docStyles.docToast,
              {
                borderLeftColor:
                  docToast.type === "success" ? COLORS.success : COLORS.danger,
              },
            ]}
          >
            <Text style={docStyles.docToastTitle}>{docToast.text1}</Text>
            {docToast.text2 ? (
              <Text style={docStyles.docToastText}>{docToast.text2}</Text>
            ) : null}
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderItem = ({ item }: { item: StaffMember }) => (
    <View style={styles.card}>
      <View style={styles.ribbonWrap} pointerEvents="none">
        <View
          style={[
            styles.ribbonFoldLeft,
            item.status === "Active"
              ? styles.ribbonFoldActive
              : styles.ribbonFoldInactive,
          ]}
        />
        <View
          style={[
            styles.ribbonBand,
            item.status === "Active"
              ? styles.ribbonBandActive
              : styles.ribbonBandInactive,
          ]}
        >
          <Text style={styles.ribbonText}>{item.status}</Text>
        </View>
        <View
          style={[
            styles.ribbonFoldRight,
            item.status === "Active"
              ? styles.ribbonFoldActive
              : styles.ribbonFoldInactive,
          ]}
        />
      </View>

      <View style={styles.topRow}>
        {item.profileImage ? (
          <Image
            source={{ uri: item.profileImage! }}
            style={styles.profileImage}
          />
        ) : (
          <View style={styles.profileAvatar}>
            <Text style={styles.profileAvatarText}>
              {item.name.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={styles.nameWrap}>
          <Text style={styles.name}>{capitalizeWords(item.name)}</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <Mail size={16} color="#7B8B88" />
        <Text style={styles.infoText}>{item.email}</Text>
      </View>
      <View style={styles.infoRow}>
        <Phone size={16} color="#7B8B88" />
        <Text style={styles.infoText}>{item.phone}</Text>
      </View>
      <View style={styles.infoRow}>
        <MapPin size={16} color="#7B8B88" />
        <Text style={styles.infoText}>{item.location}</Text>
      </View>

      <View style={styles.actionContainer}>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => openEditModal(item)}
        >
          <Pencil size={14} color="#fff" />
          <Text style={styles.actionText}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => deleteStaff(item.id, item.name)}
        >
          <Trash2 size={14} color="#fff" />
          <Text style={styles.actionText}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header – no more Add Staff button */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ChevronLeft size={26} color={COLORS.text} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.title}>Staff Management</Text>
          <Text style={styles.subtitle}>Manage all staff members</Text>
        </View>

        {/* spacer so title stays centered */}
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={staff}
          renderItem={renderItem}
          keyExtractor={(i) => i.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No staff members found.</Text>
          }
        />
      )}

      <Modal
        visible={showAddModal}
        transparent
        animationType="slide"
        onRequestClose={closeAddModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.headerTabs}>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    activeModalTab === "personal" && styles.tabActive,
                  ]}
                  onPress={() => setActiveModalTab("personal")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeModalTab === "personal" && styles.tabTextActive,
                    ]}
                  >
                    Personal Information
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    activeModalTab === "documents" && styles.tabActive,
                    !currentStaffUserId && { opacity: 0.4 },
                  ]}
                  disabled={!currentStaffUserId}
                  onPress={() =>
                    currentStaffUserId && setActiveModalTab("documents")
                  }
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeModalTab === "documents" && styles.tabTextActive,
                    ]}
                  >
                    Documents
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={closeAddModal} style={styles.closeBtn}>
                <X size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {activeModalTab === "personal"
              ? renderPersonalForm(true)
              : renderDocumentsTab()}

            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={closeAddModal}
              >
                <Text style={styles.cancelText}>
                  {activeModalTab !== "personal" ? "Close" : "Cancel"}
                </Text>
              </TouchableOpacity>
              {activeModalTab === "personal" ? (
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    addLoading && styles.buttonDisabled,
                  ]}
                  onPress={addStaffAndProceed}
                  disabled={addLoading}
                >
                  {addLoading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.saveText}>Next</Text>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    !allDocumentsFilled && styles.buttonDisabled,
                  ]}
                  disabled={!allDocumentsFilled}
                  onPress={closeAddModal}
                >
                  <Text style={styles.saveText}>
                    {showAddModal ? "Add Staff" : "Update Staff"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {renderDocOverlay()}
          </View>
        </View>
      </Modal>

      <Modal
        visible={showEditModal}
        transparent
        animationType="slide"
        onRequestClose={closeEditModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.headerTabs}>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    activeModalTab === "personal" && styles.tabActive,
                  ]}
                  onPress={() => setActiveModalTab("personal")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeModalTab === "personal" && styles.tabTextActive,
                    ]}
                  >
                    Personal Information
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.tab,
                    activeModalTab === "documents" && styles.tabActive,
                  ]}
                  onPress={() => setActiveModalTab("documents")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      activeModalTab === "documents" && styles.tabTextActive,
                    ]}
                  >
                    Documents
                  </Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                onPress={closeEditModal}
                style={styles.closeBtn}
              >
                <X size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {activeModalTab === "personal"
              ? renderPersonalForm(false)
              : renderDocumentsTab()}

            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={closeEditModal}
              >
                <Text style={styles.cancelText}>
                  {activeModalTab !== "personal" ? "Close" : "Cancel"}
                </Text>
              </TouchableOpacity>
              {activeModalTab === "personal" ? (
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    editLoading && styles.buttonDisabled,
                  ]}
                  onPress={updateStaffAndProceed}
                  disabled={editLoading}
                >
                  {editLoading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.saveText}>Next</Text>
                  )}
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    !allDocumentsFilled && styles.buttonDisabled,
                  ]}
                  disabled={!allDocumentsFilled}
                  onPress={closeEditModal}
                >
                  <Text style={styles.saveText}>Update Staff</Text>
                </TouchableOpacity>
              )}
            </View>

            {renderDocOverlay()}
          </View>
        </View>
      </Modal>

      <Toast
        config={{
          success: (props) => (
            <BaseToast
              {...props}
              style={{ borderLeftColor: COLORS.success, borderLeftWidth: 7 }}
              contentContainerStyle={{
                paddingHorizontal: 15,
                backgroundColor: "#1e2937",
              }}
              text1Style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}
              text2Style={{ fontSize: 14, color: "#E3EAE8" }}
            />
          ),
          error: (props) => (
            <ErrorToast
              {...props}
              style={{ borderLeftColor: COLORS.danger, borderLeftWidth: 7 }}
              contentContainerStyle={{
                paddingHorizontal: 15,
                backgroundColor: "#1e2937",
              }}
              text1Style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}
              text2Style={{ fontSize: 14, color: "#E3EAE8" }}
            />
          ),
        }}
        position="top"
        topOffset={70}
        visibilityTime={5000}
        autoHide
      />
      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => {
          setAddForm(EMPTY_ADD_FORM);
          setAddErrors({});
          setActiveModalTab("personal");
          setCurrentStaffUserId(null);
          setEditingStaffId(null);
          setStaffDocuments([]);
          setShowAddModal(true);
        }}
      >
        <PlusCircle size={40} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ─── Staff Management Styles ──────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? 20 : 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  headerCenter: { flex: 1 },
  title: { fontSize: 20, fontWeight: "800", color: COLORS.text },
  subtitle: { color: COLORS.textSecondary, marginTop: 4, fontSize: 13 },
  addButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  addButtonText: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
  listContent: { paddingHorizontal: 16, paddingBottom: 30 },
  emptyText: {
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 60,
    fontSize: 15,
  },

  cardHeader: { flexDirection: "row", alignItems: "center" },
  userInfo: { flex: 1 },

  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 10,
    gap: 10,
    paddingRight: 56,
  },
  nameWrap: {
    flex: 1,
  },
  name: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 10,
    // no numberOfLines/ellipsizeMode — long names wrap onto extra lines
    // instead of truncating or overflowing the card.
  },
  email: { color: COLORS.text, fontSize: 1, marginLeft: 10 },
  infoRow: { flexDirection: "row", alignItems: "center", marginBottom: 7 },
  infoText: {
    color: COLORS.textSecondary,
    marginLeft: 10,
    fontSize: 11,
    flex: 1,
  },

  ribbonWrap: {
    position: "absolute",
    top: 14,
    right: -38,
    width: 150,
    height: 26,
    flexDirection: "row",
    alignItems: "center",
    transform: [{ rotate: "42deg" }],
    zIndex: 10,
  },
  ribbonBand: {
    flex: 1,
    height: 26,
    justifyContent: "center",
    alignItems: "center",
  },
  ribbonBandActive: {
    backgroundColor: COLORS.success,
  },
  ribbonBandInactive: {
    backgroundColor: COLORS.danger,
  },
  ribbonText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },

  ribbonFoldLeft: {
    width: 0,
    height: 0,
    borderTopWidth: 13,
    borderBottomWidth: 13,
    borderRightWidth: 7,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
  },
  ribbonFoldRight: {
    width: 0,
    height: 0,
    borderTopWidth: 13,
    borderBottomWidth: 13,
    borderLeftWidth: 7,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
  },
  ribbonFoldActive: {
    borderRightColor: "#1E8A63",
    borderLeftColor: "#1E8A63",
  },
  ribbonFoldInactive: {
    borderRightColor: "#B33E3E",
    borderLeftColor: "#B33E3E",
  },
  cardGradientWrapper: {
    borderRadius: 12,
    marginBottom: 16,
    marginHorizontal: 4,
    overflow: "hidden",
  },

  // Inner container handling correct iOS padding
  cardInnerContainer: {
    padding: 10,
    backgroundColor: "#0f1010",
    width: "100%",
    borderWidth: 1,
    borderColor: "#1d1c1c",
  },

  statusText: { fontWeight: "700", fontSize: 12 },
  activeText: { color: COLORS.success },
  inactiveText: { color: COLORS.danger },
  actionContainer: { flexDirection: "row", marginTop: 5 },
  editButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 9,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  deleteButton: {
    flex: 1,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.danger,
    borderRadius: 9,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  actionText: {
    color: COLORS.text,
    fontWeight: "600",
    marginLeft: 6,
    fontSize: 12.5,
  },

  modalBody: { padding: 16, gap: 12 },

  errorText: { color: "#F87171", fontSize: 11, marginLeft: 10, marginTop: 3 },
  label: { color: COLORS.textSecondary, marginBottom: 6, fontSize: 14 },
  suggestionsBox: {
    backgroundColor: "#0F1514",
    borderRadius: 14,
    marginTop: 6,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    elevation: 10,
  },
  suggestionItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  suggestionText: { color: COLORS.text, flex: 1, fontSize: 13, lineHeight: 18 },
  autoFillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  autoFillChip: {
    backgroundColor: "rgba(18,144,130,0.1)",
    borderWidth: 1,
    borderColor: "rgba(18,144,130,0.3)",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  autoFillChipText: { color: COLORS.primary, fontSize: 11, fontWeight: "600" },
  genderBlock: {},
  genderOptions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
    flexWrap: "wrap",
  },
  profileImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
    resizeMode: "cover",
  },
  profileAvatar: {
    width: 35,
    height: 35,
    borderRadius: 17.5,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  profileAvatarText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  genderOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#17181a",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  genderOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  genderOptionText: { color: COLORS.textSecondary, fontSize: 12 },
  genderOptionTextActive: { color: "#fff", fontWeight: "600", fontSize: 12 },

  headerTabs: {
    flexDirection: "row",
    flex: 1,
    gap: 8,
  },

  // Header already exists – just ensure no reliance on the old addButton

  // FAB
  fab: {
    position: "absolute",
    bottom: 28,
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },

  // Cards – already mostly good, just tighten border
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    position: "relative",
    overflow: "hidden",
  },

  // Modal shell
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  modalCard: {
    width: "100%",
    maxHeight: "92%",
    backgroundColor: COLORS.background, // was #000000
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    flex: 1,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
    backgroundColor: COLORS.card, // was #1E2D3D
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  tabActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
  tabTextActive: {
    color: "#fff",
    fontWeight: "700",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    gap: 10,
    backgroundColor: COLORS.card,
  },
  cancelButton: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  cancelText: {
    color: COLORS.textSecondary,
    fontWeight: "600",
    fontSize: 13.5,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 30,
    paddingVertical: 8,
    borderRadius: 7,
    minWidth: 100,
    alignItems: "center",
  },
  saveText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 13.5,
  },
  buttonDisabled: {
    opacity: 0.5,
  },

  // Inputs inside modal
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 50,
    color: COLORS.text,
    paddingHorizontal: 16,
    height: 40,
    fontSize: 11.5,
  },
});

const docStyles = StyleSheet.create({
  cardGradient: { borderRadius: 14, padding: 16, marginBottom: 14 },
  cardTopRow: { flexDirection: "row", alignItems: "center" },
  docIconBox: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: "rgba(18,144,130,0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  cardDocName: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  cardSubRow: {
    flexDirection: "row",
    marginTop: 4,
    alignItems: "center",
    gap: 8,
  },
  extBadge: {
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  extBadgeText: { color: "#fff", fontSize: 10, fontWeight: "bold" },
  editDocBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(18,144,130,0.12)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(18,144,130,0.25)",
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginVertical: 12,
  },

  viewBtnText: { color: "#fff", fontSize: 11, fontWeight: "bold" },
  addCardButton: {
    height: 38,
    backgroundColor: "rgba(18,144,130,0.08)",
    borderRadius: 6,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 14,
    borderWidth: 1,
    borderColor: "rgba(18,144,130,0.25)",
  },
  addCardButtonText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "bold",
  },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeExpired: { backgroundColor: "rgba(255,107,107,0.15)" },
  badgeExpiringSoon: { backgroundColor: "rgba(240,165,0,0.15)" },
  badgeText: { fontSize: 10, fontWeight: "bold" },
  badgeTextExpired: { color: "#ff6b6b" },
  badgeTextExpiringSoon: { color: "#f0a500" },
  docsHintText: {
    color: COLORS.warning,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#0F1514",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "94%",
  },

  docOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0F1514",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    zIndex: 999,
    elevation: 20,
  },
  docToast: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    zIndex: 1000,
    elevation: 30,
    backgroundColor: "#1e2937",
    borderLeftWidth: 7,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 15,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  docToastTitle: { fontSize: 16, fontWeight: "700", color: "#fff" },
  docToastText: { fontSize: 14, color: "#E3EAE8", marginTop: 4 },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  modalTitle: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  modalBody: { padding: 16 },
  imageUploadArea: { alignItems: "center", marginBottom: 20 },
  imagePlaceholder: {
    width: "100%",
    height: 160,
    backgroundColor: "#141C1B",
    borderRadius: 7,
    overflow: "hidden",
    marginBottom: 5,
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: { width: "100%", height: "100%" },
  uploadTriggerButton: {
    width: "100%",
    height: 40,
    backgroundColor: COLORS.primary,
    borderRadius: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadTriggerText: { color: "#fff", fontWeight: "700", fontSize: 11 },
  docPreviewCard: {
    width: "100%",
    borderRadius: 7,
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 8,
    gap: 12,
  },
  docPreviewIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: "rgba(18,144,130,0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  docPreviewLabel: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    maxWidth: "80%",
  },
  viewDocButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#366bf0",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 7,
    marginTop: 4,
  },
  viewDocButtonText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  fieldLabel: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  inputBox: {
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 7,
    padding: 10,
    color: "#fff",
    height: 42,
    fontSize: 12,
  },
  verifyButton: {
    width: 110,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderLeftWidth: 0,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: "#141C1B",
  },
  verifyButtonText: { color: COLORS.primary, fontWeight: "bold", fontSize: 14 },
  dateButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    height: 40,
    borderRadius: 7,
    paddingHorizontal: 10,
  },
  dateButtonDisabled: {
    backgroundColor: "rgba(255,255,255,0.02)",
    borderColor: "rgba(255,255,255,0.05)",
  },
  dateText: { color: "#fff", fontSize: 12, flex: 1 },
  errorText: { color: "#ff6b6b", fontSize: 12 },
  dropdownSelector: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    height: 40,
    borderRadius: 7,
    paddingHorizontal: 12,
  },
  dropdownText: { color: "#fff", fontSize: 12, fontWeight: "500" },
  inputHelpText: {
    color: "#6C7A89",
    fontSize: 11,
    marginTop: 4,
    fontStyle: "italic",
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    height: 45,
    justifyContent: "center",
    alignItems: "center",
    margin: 16,
    borderRadius: 5,
  },
  saveButtonText: { color: "#fff", fontSize: 14, fontWeight: "bold" },

  calendarModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  inlineCalendar: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    width: "100%",
    maxWidth: 360,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
  calendarHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  calendarMonthHeading: { color: "#111", fontWeight: "bold", fontSize: 14 },
  monthArrow: {
    width: 34,
    height: 34,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f0f0f0",
    borderRadius: 17,
  },
  weekDaysRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 6,
  },
  weekDayLabel: {
    color: "#777",
    fontSize: 11,
    fontWeight: "bold",
    width: (width - 80) / 7,
    textAlign: "center",
  },
  daysGrid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    width: (width - 80) / 7,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 2,
  },
  dayCellSelected: { backgroundColor: COLORS.primary, borderRadius: 19 },
  dayCellDisabled: { opacity: 0.25 },
  dayText: { color: "#111", fontSize: 13, fontWeight: "500" },
  dayTextSelected: { color: "#fff", fontWeight: "bold" },
  dayTextDisabled: { color: "#aaa" },
  calendarCloseBtn: {
    marginTop: 10,
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: "#f0f0f0",
  },
  calendarCloseBtnText: { color: "#333", fontWeight: "700", fontSize: 13 },

  cardGradientWrapper: {
    borderRadius: 12,
    marginBottom: 16,
    marginHorizontal: 4,
    overflow: "hidden",
  },

  cardInnerContainer: {
    padding: 16,
    width: "100%",
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  infoLabel: {
    color: THEME.textMuted,
    fontSize: 11,
    flex: 1,
  },
  infoValue: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "500",
    textAlign: "right",
    flex: 1,
  },

  cardActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 15,
    width: "100%",
  },
  viewBtn: {
    backgroundColor: THEME.accent,
    height: 38,
    marginTop: 10,
    borderRadius: 5,
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  editBtn: {
    height: 40,
    borderRadius: 8,
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(137,231,208,0.08)",
    borderWidth: 1,
    borderColor: "rgba(137,231,208,0.25)",
  },
});
