// import React, {
//   useCallback,
//   useEffect,
//   useMemo,
//   useRef,
//   useState,
// } from "react";
// import {
//   View,
//   Text,
//   TextInput,
//   TouchableOpacity,
//   ScrollView,
//   Modal,
//   ActivityIndicator,
//   StyleSheet,
//   Platform,
//   KeyboardAvoidingView,
//   Keyboard,
//   Dimensions,
//   FlatList,
//   Linking,
//   Alert,
// } from "react-native";
// import {
//   X,
//   Send,
//   PenTool,
//   ChevronRight,
//   Check,
//   FileText,
//   CloudUpload,
// } from "lucide-react-native";
// import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
// import RNFS from "react-native-fs";
// import {
//   extractDocumentText,
//   findDatesInText,
//   normalizeForMatch,
//   textContainsDocumentNumber,
//   textHasAnyDate,
//   toDateKey,
// } from "./utils/documentOcr";
// import {
//   evaluateDocumentText,
//   resolveDocumentTypeKey,
// } from "./utils/documentValidationRules";
// import DateTimePicker from "@react-native-community/datetimepicker";
// import Toast from "react-native-toast-message";
// import AsyncStorage from "@react-native-async-storage/async-storage";
// import { CountersignModal } from "./EmploymentAgreementsScreen";
// import { STATIC_COUNTRIES } from "../utils/staticCountries";
// import StaffFormsScreen from "./StaffFormsScreen";
// import DocumentsScreen from "./DocumentsScreen";
// import {
//   BASE_URL,
//   getAuthToken,
//   getUserProfile,
//   registerUser,
//   uploadFile,
// } from "../services/authApi";

// // ─────────────────────────────────────────────────────────────────────────────
// // Admin → User Management → Add / Edit
// //   client   : Personal Information only (always opens, even if already active)
// //   partner  : Personal Information (save) → Next (state-aware) → Documents
// //              + a read-only Rates tab (Active Rates / Archived History), like
// //              the admin portal – the admin views rates, the partner applies them
// //   staff    : Personal Information → Security Licence upload → auto-activate
// //              (Resource Partner staff – picked under a Resource Partner)
// //   staffoo  : Staffoo staff (admin Staff tab) – the same three tabs a staff
// //              user sees: Personal Information → Documents → Verification Forms
// // ─────────────────────────────────────────────────────────────────────────────

// export type FormMode = "client" | "partner" | "staff" | "staffoo";

// type Props = {
//   visible: boolean;
//   mode: FormMode;
//   /** Existing record (edit). null / undefined = create a new one. */
//   user?: any | null;
//   onClose: () => void;
//   /** Called after anything was saved so the list can refresh. */
//   onChanged: (message?: string) => void;
// };

// const COLORS = {
//   background: "#050807",
//   surface: "#0A0F0E",
//   card: "#0F1514",
//   cardBorder: "rgba(255,255,255,0.10)",
//   primary: "#087F72",
//   primaryGlow: "rgba(8,127,114,0.22)",
//   primaryBorder: "rgba(8,127,114,0.40)",
//   lime: "#A6BE4E",
//   text: "#FFFFFF",
//   textSecondary: "#B4C3BF",
//   textMuted: "#7E8F8B",
//   success: "#34C88A",
//   successBg: "rgba(52,200,138,0.14)",
//   danger: "#F87171",
//   dangerBg: "rgba(248,113,113,0.12)",
//   warning: "#F5A623",
// };

// const GOOGLE_API_KEY = "AIzaSyCS-DB39Kk-Z25C5GWymVGshXIALbjXPGY";

// const STATES: { key: string; label: string }[] = [
//   { key: "vic", label: "Victoria" },
//   { key: "nsw", label: "New South Wales" },
//   { key: "qld", label: "Queensland" },
//   { key: "wa", label: "Western Australia" },
//   { key: "sa", label: "South Australia" },
//   { key: "tas", label: "Tasmania" },
//   { key: "act", label: "ACT" },
//   { key: "nt", label: "Northern Territory" },
// ];

// // same mapping ProfileScreen uses to decide if a Resource Partner's state
// // documents are complete
// const STATE_TO_CATEGORY: Record<string, string> = {
//   vic: "contractor_document",
//   nsw: "nsw_document",
//   qld: "qld_document",
//   tas: "tas_document",
//   wa: "wa_document",
//   sa: "sa_document",
//   act: "act_document",
//   nt: "nt_document",
// };

// const GENDERS = [
//   { label: "Male", value: "male" },
//   { label: "Female", value: "female" },
//   { label: "Prefer not to say", value: "other" },
// ];

// const MAX_FILE_SIZE = 5 * 1024 * 1024;
// const ALLOWED_FILE_TYPES = [
//   "image/jpeg",
//   "image/png",
//   "image/jpg",
//   "application/pdf",
//   "application/msword",
//   "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
// ];

// const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
// const AU_PHONE_RE = /^(?:\+?61|0)[2-478](?:[ -]?[0-9]){8}$/;
// // No password is asked in the admin form. A random one that satisfies the
// // app's rule (8+ chars, a letter, a special character) is generated for the
// // account; the user sets their own through "Forgot password".
// const generatePassword = () => {
//   const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
//   let out = "";
//   for (let i = 0; i < 14; i++)
//     out += chars[Math.floor(Math.random() * chars.length)];
//   return `${out}@#`;
// };

// // StaffFormsScreen is embedded in the modal – it has no stack to navigate in
// const EMBEDDED_NAVIGATION = {
//   addListener: () => () => {},
//   goBack: () => {},
//   navigate: () => {},
//   dispatch: () => {},
// };

// const TITLES: Record<FormMode, string> = {
//   client: "Client",
//   partner: "Resource Partner",
//   staff: "Resource Partner Staff",
//   staffoo: "Staff",
// };

// // Staffoo staff are staff whose parent is the Staffoo account itself
// // (profile.user_id === 1 – same rule ProfileSetupScreen / DocumentsScreen use)
// const STAFFOO_PARENT_ID = 1; // same as STAFFOO_OWNER_ID in WFMStaffScreen

// const VISA_OPTIONS = [
//   { label: "Student Visa", value: "student_visa" },
//   { label: "Bridging Visa", value: "bridging_visa" },
//   { label: "Citizen", value: "citizen" },
//   { label: "Permanent Residence", value: "permanent_residence" },
//   { label: "Visa Subclass 485", value: "visa_485" },
// ];

// // Same 100-point ID check DocumentsScreen uses for staff
// const STAFF_DOCUMENT_POINTS: Record<string, number> = {
//   passport: 70,
//   citizen_ship: 70,
//   medicare: 25,
//   birth_certificate: 25,
//   security_license: 40,
//   driver_license_front: 70,
//   driver_license_back: 0,
//   working_with_children: 0,
//   first_aid: 0,
//   cpr: 0,
//   visa: 0,
// };
// const staffDocPoints = (d: any) =>
//   STAFF_DOCUMENT_POINTS[
//     String(d?.document_type || "")
//       .toLowerCase()
//       .trim()
//       .replace(/\s+/g, "_")
//   ] ?? 0;

// // ─── helpers ────────────────────────────────────────────────────────────────

// const norm = (s?: string | null) =>
//   String(s || "")
//     .toLowerCase()
//     .replace(/[\s_]+/g, " ")
//     .trim();

// const prettyDocName = (s?: string | null) =>
//   String(s || "Document")
//     .replace(/_/g, " ")
//     .replace(/\b\w/g, (c) => c.toUpperCase());

// const hasFile = (d: any) => !!(d?.file && String(d.file).trim().length > 0);

// const isSecurityLicenceDoc = (d: any) => {
//   const n = norm(d?.document_name || d?.document_type);
//   return n.includes("security licen");
// };

// const parseStates = (raw: unknown): string[] => {
//   if (!raw) return [];
//   if (Array.isArray(raw)) return raw.map((s) => String(s).toLowerCase().trim());
//   if (typeof raw === "string") {
//     try {
//       const parsed = JSON.parse(raw);
//       if (Array.isArray(parsed))
//         return parsed.map((s) => String(s).toLowerCase().trim());
//     } catch {
//       return raw
//         .split(",")
//         .map((s) => s.toLowerCase().trim())
//         .filter(Boolean);
//     }
//   }
//   return [];
// };

// /** Mirrors ProfileScreen.hasCompletedStateDocuments, but for any user */
// const stateDocsComplete = (allowed: string[], docs: any[]): boolean => {
//   if (allowed.length === 0) return false;
//   for (const code of allowed) {
//     const category = STATE_TO_CATEGORY[code];
//     if (!category) return false;
//     const forCategory = docs.filter(
//       (d) => norm(d.document_category) === norm(category),
//     );
//     if (forCategory.length === 0) return false;
//     if (!forCategory.every(hasFile)) return false;
//   }
//   return true;
// };

// const extractAddressComponents = (components: any[]) => {
//   let city = "";
//   let state = "";
//   let country = "";
//   components.forEach((c: any) => {
//     const types: string[] = c.types || [];
//     if (
//       types.includes("locality") ||
//       types.includes("postal_town") ||
//       types.includes("sublocality_level_1")
//     ) {
//       if (!city) city = c.long_name;
//     }
//     if (types.includes("administrative_area_level_1"))
//       state = String(c.short_name || "").toLowerCase();
//     if (types.includes("country")) country = c.long_name;
//   });
//   return { city, state, country };
// };

// const toApiDate = (d: Date) =>
//   `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
//     d.getDate(),
//   ).padStart(2, "0")}`;

// const toAuDate = (d: Date | null) =>
//   d
//     ? `${String(d.getDate()).padStart(2, "0")}/${String(
//         d.getMonth() + 1,
//       ).padStart(2, "0")}/${d.getFullYear()}`
//     : "";

// const parseApiDate = (s?: string | null): Date | null => {
//   if (!s) return null;
//   const d = new Date(String(s).slice(0, 10));
//   return Number.isNaN(d.getTime()) ? null : d;
// };

// const authHeaders = async (json = true) => {
//   const token = await getAuthToken();
//   const h: Record<string, string> = {
//     Authorization: `Bearer ${token}`,
//     Accept: "application/json",
//   };
//   if (json) h["Content-Type"] = "application/json";
//   return h;
// };

// const pickList = (json: any): any[] => {
//   if (Array.isArray(json?.data)) return json.data;
//   if (Array.isArray(json?.data?.data)) return json.data.data;
//   if (Array.isArray(json?.guards)) return json.guards;
//   return [];
// };

// // ─── rates (read-only; same APIs the contractor's My Rates screen reads) ────

// type RateStatus = "active" | "pending" | "draft" | "rejected" | "missing";

// const RATE_ROWS: { label: string; time: string; metro: string; reg: string }[] =
//   [
//     {
//       label: "Mon–Fri Day",
//       time: "06:00–18:00",
//       metro: "def_metro_mon_to_fri_day_rate",
//       reg: "def_reg_mon_to_fri_day_rate",
//     },
//     {
//       label: "Mon–Fri Night",
//       time: "18:00–06:00",
//       metro: "def_metro_mon_to_fri_night_rate",
//       reg: "def_reg_mon_to_fri_night_rate",
//     },
//     {
//       label: "Saturday",
//       time: "",
//       metro: "def_metro_sat_day_rate",
//       reg: "def_reg_sat_day_rate",
//     },
//     {
//       label: "Sunday",
//       time: "",
//       metro: "def_metro_sun_day_rate",
//       reg: "def_reg_sun_day_rate",
//     },
//     {
//       label: "Public Holiday",
//       time: "",
//       metro: "def_metro_pub_holi_day_rate",
//       reg: "def_reg_pub_holi_day_rate",
//     },
//   ];

// const RATE_STATUS_META: Record<RateStatus, { label: string; color: string }> = {
//   missing: { label: "Missing", color: COLORS.danger },
//   draft: { label: "Draft", color: COLORS.textMuted },
//   pending: { label: "Pending", color: COLORS.warning },
//   rejected: { label: "Rejected", color: COLORS.danger },
//   active: { label: "Active", color: COLORS.success },
// };

// const rateStatusFor = (
//   code: string,
//   active: any[],
//   hist: any[],
// ): RateStatus => {
//   const c = code.toLowerCase();
//   if (active.find((r) => String(r.state || "").toLowerCase() === c))
//     return "active";
//   const latest = hist.find((r) => String(r.state || "").toLowerCase() === c);
//   if (!latest) return "missing";
//   if (Number(latest.is_submitted) === 0) return "draft";
//   return String(latest.status || "pending").toLowerCase() === "rejected"
//     ? "rejected"
//     : "pending";
// };

// const stateLabel = (code: string) =>
//   STATES.find((x) => x.key === String(code).toLowerCase())?.label ||
//   String(code).toUpperCase();

// const money = (v: any) => {
//   if (v === undefined || v === null || v === "") return "—";
//   const n = parseFloat(String(v));
//   return Number.isNaN(n) ? "—" : `$${n.toFixed(2)}`;
// };

// const fmtDate = (v: any) => {
//   if (!v) return "—";
//   const d = new Date(v);
//   return Number.isNaN(d.getTime())
//     ? String(v)
//     : d.toLocaleDateString("en-AU", {
//         day: "numeric",
//         month: "short",
//         year: "numeric",
//       });
// };

// const RateTable = ({ rate }: { rate: any }) => (
//   <View>
//     {RATE_ROWS.map((row, i) => (
//       <View
//         key={row.label}
//         style={[
//           styles.rateRow,
//           i === RATE_ROWS.length - 1 && { borderBottomWidth: 0 },
//         ]}
//       >
//         <View style={{ flex: 1.2 }}>
//           <Text style={styles.rateLabel}>{row.label}</Text>
//           {!!row.time && <Text style={styles.rateTime}>{row.time}</Text>}
//         </View>
//         <View style={styles.rateCol}>
//           <Text style={styles.rateColHead}>METRO</Text>
//           <Text style={[styles.rateVal, { color: COLORS.lime }]}>
//             {money(rate?.[row.metro])}
//           </Text>
//         </View>
//         <View style={styles.rateCol}>
//           <Text style={styles.rateColHead}>REGIONAL</Text>
//           <Text style={styles.rateVal}>{money(rate?.[row.reg])}</Text>
//         </View>
//       </View>
//     ))}
//   </View>
// );

// // ─── small UI pieces ────────────────────────────────────────────────────────

// const Field = ({
//   label,
//   value,
//   onChangeText,
//   placeholder,
//   keyboardType,
//   secureTextEntry,
//   editable = true,
//   error,
//   hint,
//   maxLength,
//   autoCapitalize = "none",
// }: {
//   label: string;
//   value: string;
//   onChangeText: (t: string) => void;
//   placeholder?: string;
//   keyboardType?: any;
//   secureTextEntry?: boolean;
//   editable?: boolean;
//   error?: string;
//   hint?: string;
//   maxLength?: number;
//   autoCapitalize?: "none" | "words" | "sentences";
// }) => (
//   <View style={styles.fieldWrap}>
//     <Text style={styles.label}>{label}</Text>
//     <TextInput
//       style={[
//         styles.input,
//         !editable && styles.inputDisabled,
//         !!error && { borderColor: COLORS.danger },
//       ]}
//       value={value}
//       onChangeText={onChangeText}
//       placeholder={placeholder}
//       placeholderTextColor={COLORS.textMuted}
//       keyboardType={keyboardType}
//       secureTextEntry={secureTextEntry}
//       editable={editable}
//       autoCorrect={false}
//       autoCapitalize={autoCapitalize}
//       maxLength={maxLength}
//     />
//     {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
//     {!!error && <Text style={styles.error}>{error}</Text>}
//   </View>
// );

// // ─── document upload panel (used for partner documents + staff licence) ─────

// type DocRow = {
//   id: number;
//   document_name: string;
//   document_type?: string;
//   document_category: string;
//   document_no?: string;
//   document_expiry?: string;
//   file?: string;
//   exp?: boolean;
//   no?: boolean;
// };

// // ─── document number / expiry ↔ uploaded file check ─────────────────────────
// // Same restrictions as the Documents screen (contractor) and Verification
// // Forms (staff): the uploaded photo / PDF is read (OCR) and must be the right
// // kind of document, contain the typed number and show the chosen expiry date.

// const OCR_TIMEOUT_MS = 60000;
// const UNREADABLE_MSG =
//   "We could not read the uploaded file. Please upload a clearer photo or PDF.";

// /** Reads all text inside a local photo / PDF. Returns null when unreadable. */
// const readFileText = async (
//   uri: string,
//   type?: string | null,
// ): Promise<string | null> => {
//   let timer: ReturnType<typeof setTimeout> | undefined;
//   try {
//     return await Promise.race<string>([
//       extractDocumentText(uri, type),
//       new Promise<string>((_, reject) => {
//         timer = setTimeout(() => reject(new Error("timeout")), OCR_TIMEOUT_MS);
//       }),
//     ]);
//   } catch (e) {
//     console.log("ADMIN DOC OCR FAILED:", e);
//     return null;
//   } finally {
//     if (timer) clearTimeout(timer);
//   }
// };

// /**
//  * OCR sometimes misreads ONE character of a long number (bold digits inside a
//  * box, thin print…). Numbers of 8+ characters therefore also match when the
//  * scanned text has the same number with a single wrong / missing / extra
//  * character. Set to 0 for a strict exact match.
//  */
// const MAX_NUMBER_TYPOS = 1;
// const MIN_LEN_FOR_TYPOS = 8;

// /** true when a and b differ by at most one substitution / insertion / deletion */
// const withinOneEdit = (a: string, b: string): boolean => {
//   if (a === b) return true;
//   if (Math.abs(a.length - b.length) > 1) return false;
//   let i = 0;
//   let j = 0;
//   let edits = 0;
//   while (i < a.length && j < b.length) {
//     if (a[i] === b[j]) {
//       i++;
//       j++;
//       continue;
//     }
//     if (++edits > 1) return false;
//     if (a.length > b.length) i++;
//     else if (a.length < b.length) j++;
//     else {
//       i++;
//       j++;
//     }
//   }
//   return edits + (a.length - i) + (b.length - j) <= 1;
// };

// const fuzzyContains = (text: string, number: string): boolean => {
//   const needle = normalizeForMatch(number);
//   if (MAX_NUMBER_TYPOS < 1 || needle.length < MIN_LEN_FOR_TYPOS) return false;
//   const hay = normalizeForMatch(text);
//   for (const len of [needle.length - 1, needle.length, needle.length + 1]) {
//     for (let k = 0; k + len <= hay.length; k++) {
//       if (withinOneEdit(needle, hay.slice(k, k + len))) return true;
//     }
//   }
//   return false;
// };

// /** Accepts the number, or its digits without a leading prefix ("VIC 123456"). */
// const numberFoundInText = (text: string, number: string): boolean => {
//   if (textContainsDocumentNumber(text, number)) return true;
//   const withoutPrefix = number.trim().replace(/^[A-Za-z]{1,3}[\s-]*/, "");
//   if (
//     normalizeForMatch(withoutPrefix).length >= 5 &&
//     textContainsDocumentNumber(text, withoutPrefix)
//   )
//     return true;
//   return fuzzyContains(text, number);
// };

// /** Downloads an already saved file and reads its text (null = failed). */
// const readSavedFileText = async (stored: string): Promise<string | null> => {
//   const origin = String(BASE_URL).replace(/\/api\/?$/, "");
//   const url = stored.startsWith("http")
//     ? stored
//     : `${origin}/staff_documents/${stored}`;
//   const ext = (stored.split("?")[0].split(".").pop() || "jpg")
//     .toLowerCase()
//     .replace(/[^a-z0-9]/g, "");
//   if (ext === "doc" || ext === "docx") return null;
//   const localPath = `${RNFS.CachesDirectoryPath}/admindoc_${Date.now()}.${ext}`;
//   try {
//     await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
//     return await readFileText(
//       `file://${localPath}`,
//       ext === "pdf" ? "application/pdf" : `image/${ext}`,
//     );
//   } catch (e) {
//     console.log("ADMIN DOC DOWNLOAD FAILED:", e);
//     return null;
//   } finally {
//     RNFS.unlink(localPath).catch(() => {});
//   }
// };

// /**
//  * Compares the file's text with the selected document. Returns an error
//  * message, or null when it matches. Empty number / expiry are skipped.
//  */
// const checkDocAgainstText = (
//   text: string,
//   doc: DocRow,
//   number: string,
//   expiry: Date | null,
// ): string | null => {
//   if (!text.trim()) return UNREADABLE_MSG;

//   const label = prettyDocName(doc.document_name);
//   const typeKey = resolveDocumentTypeKey(
//     doc.document_type || doc.document_name,
//     doc.document_name,
//   );

//   // WWCC: file content / number / expiry are not checked (same as the app)
//   if (typeKey === "working_with_children") return null;

//   if (typeKey) {
//     const result = evaluateDocumentText(
//       text,
//       typeKey,
//       doc.document_category || "",
//       doc.document_name,
//     );
//     if (!result.isValid) {
//       return (
//         result.error ||
//         `This file does not look like a valid ${label}. Please upload the correct file.`
//       );
//     }
//   }

//   // the back of a driver licence carries neither the number nor the expiry
//   if (typeKey === "driver_license_back") return null;

//   if (number && !numberFoundInText(text, number)) {
//     console.log("ADMIN DOC OCR TEXT (number mismatch):", number, "→", text);
//     return `The ${label} number "${number}" does not match the number found in the uploaded file. Please correct the number or upload the correct file.`;
//   }

//   if (expiry) {
//     if (!textHasAnyDate(text)) {
//       return `We could not find any date in the uploaded ${label} file. Please upload the correct file.`;
//     }
//     if (!findDatesInText(text).has(toDateKey(expiry))) {
//       return `The expiry date ${toAuDate(
//         expiry,
//       )} does not match any date found in the uploaded ${label} file. Please correct the expiry date or upload the correct file.`;
//     }
//   }
//   return null;
// };

// function DocUploadPanel({
//   doc,
//   userId,
//   requireNumber,
//   requireExpiry,
//   onCancel,
//   onSaved,
// }: {
//   doc: DocRow;
//   userId: number;
//   requireNumber: boolean;
//   requireExpiry: boolean;
//   onCancel: () => void;
//   onSaved: () => void | Promise<void>;
// }) {
//   const [file, setFile] = useState<any>(null);
//   const [uploadedName, setUploadedName] = useState<string>(
//     doc.file ? String(doc.file).split("/").pop() || "" : "",
//   );
//   const [docNo, setDocNo] = useState(doc.document_no || "");
//   const [expiry, setExpiry] = useState<Date | null>(
//     parseApiDate(doc.document_expiry),
//   );
//   const [showPicker, setShowPicker] = useState(false);
//   const [uploading, setUploading] = useState(false);
//   const [saving, setSaving] = useState(false);
//   const [checking, setChecking] = useState(false);
//   const [err, setErr] = useState("");
//   // text read from the file + the number / expiry it was last verified with
//   const fileTextRef = useRef<string | null>(null);
//   const verifiedRef = useRef<string>("");
//   // local copy of the file picked in this session (read again at Save if the
//   // text could not be read right after picking)
//   const localFileRef = useRef<{ uri: string; type: string } | null>(null);
//   const originalRef = useRef({
//     no: (doc.document_no || "").trim(),
//     exp: parseApiDate(doc.document_expiry)
//       ? toDateKey(parseApiDate(doc.document_expiry) as Date)
//       : "",
//   });
//   const makeSig = (no: string, exp: Date | null) =>
//     `${normalizeForMatch(no)}|${exp ? toDateKey(exp) : ""}`;

//   const pickFile = async () => {
//     try {
//       // PDF or photo only – the content is read to check number / expiry
//       const result = await pick({
//         allowMultiSelection: false,
//         type: [types.pdf, types.images],
//       });
//       const f = result?.[0];
//       if (!f) return;

//       if (f.size && f.size > MAX_FILE_SIZE) {
//         setErr("File too large (max 5MB).");
//         return;
//       }
//       const fileName = f.name ?? `upload_${Date.now()}`;
//       const lower = fileName.toLowerCase();
//       const mimeType =
//         f.type ||
//         (lower.endsWith(".pdf")
//           ? "application/pdf"
//           : lower.endsWith(".png")
//           ? "image/png"
//           : "image/jpeg");
//       if (!ALLOWED_FILE_TYPES.includes(mimeType)) {
//         setErr("Unsupported file type. Please upload a PDF or photo.");
//         return;
//       }

//       setErr("");
//       setUploading(true);

//       // copy into app storage so OCR / PDF rendering / upload can read it
//       let localUri = f.uri;
//       try {
//         const [copy] = await keepLocalCopy({
//           files: [{ uri: f.uri, fileName }],
//           destination: "cachesDirectory",
//         });
//         if (copy.status === "success") localUri = copy.localUri;
//       } catch (copyErr) {
//         console.log("keepLocalCopy failed:", copyErr);
//       }

//       // The file is always uploaded first – the number / expiry can be typed
//       // before or after. Everything is compared with the file on Save.
//       const picked = { uri: localUri, type: mimeType, name: fileName };
//       const uploaded = await uploadFile(picked);
//       const path = uploaded?.url || uploaded?.path || uploaded?.file || "";
//       setFile(picked);
//       setUploadedName(String(path).split("/").pop() || picked.name);

//       // read the file now so Save is quick (a failure here is not an error)
//       localFileRef.current = { uri: localUri, type: mimeType };
//       verifiedRef.current = "";
//       setChecking(true);
//       fileTextRef.current = await readFileText(localUri, mimeType);
//       setChecking(false);
//     } catch (e: any) {
//       if (
//         e?.code === "CANCELED" ||
//         e?.code === "cancel" ||
//         e?.code === "OPERATION_CANCELED"
//       )
//         return;
//       console.log("ADMIN DOC UPLOAD ERROR:", e);
//       setErr("Upload failed. Please try again.");
//     } finally {
//       setChecking(false);
//       setUploading(false);
//     }
//   };

//   /** Number / expiry ↔ file check before the document is saved. */
//   const verifyBeforeSave = async (): Promise<string | null> => {
//     const no = docNo.trim();
//     const sig = makeSig(no, expiry);
//     if (fileTextRef.current !== null && verifiedRef.current === sig)
//       return null;

//     // file picked in this session but not read yet → read the local copy
//     if (fileTextRef.current === null && localFileRef.current) {
//       setChecking(true);
//       fileTextRef.current = await readFileText(
//         localFileRef.current.uri,
//         localFileRef.current.type,
//       );
//       setChecking(false);
//       if (fileTextRef.current === null || !fileTextRef.current.trim()) {
//         fileTextRef.current = null;
//         return UNREADABLE_MSG;
//       }
//     }

//     // existing saved file: only re-check when number / expiry were changed
//     if (fileTextRef.current === null) {
//       const unchanged =
//         no === originalRef.current.no &&
//         (expiry ? toDateKey(expiry) : "") === originalRef.current.exp;
//       if (unchanged) return null;
//       if (!uploadedName) return null;
//       setChecking(true);
//       const read = await readSavedFileText(
//         doc.file && String(doc.file).startsWith("http")
//           ? String(doc.file)
//           : uploadedName,
//       );
//       setChecking(false);
//       if (read === null || !read.trim()) {
//         return "We could not read the saved file to verify the document number / expiry date. Please upload the file again as a clear photo or PDF.";
//       }
//       fileTextRef.current = read;
//     }

//     const error = checkDocAgainstText(
//       fileTextRef.current as string,
//       doc,
//       no,
//       expiry,
//     );
//     if (error) return error;
//     verifiedRef.current = sig;
//     return null;
//   };

//   const save = async () => {
//     if (!uploadedName) return setErr("Please upload the document file.");
//     if (requireNumber && !docNo.trim())
//       return setErr("Please enter the document number.");
//     if (requireExpiry && !expiry)
//       return setErr("Please select the expiry date.");
//     if (expiry) {
//       const today = new Date();
//       today.setHours(0, 0, 0, 0);
//       if (expiry.getTime() < today.getTime())
//         return setErr("This document has already expired.");
//     }

//     try {
//       setSaving(true);
//       setErr("");
//       const mismatch = await verifyBeforeSave();
//       if (mismatch) {
//         setErr(mismatch);
//         return;
//       }
//       const payload: any = {
//         user_id: userId,
//         document_no: docNo.trim(),
//         document_expiry: expiry ? toApiDate(expiry) : "",
//         file: uploadedName,
//         document_category: doc.document_category,
//         document_name: doc.document_name,
//         document_type:
//           doc.document_type ||
//           String(doc.document_name).toLowerCase().replace(/\s+/g, "_"),
//         exp: doc.exp ?? false,
//         no: doc.no ?? false,
//       };
//       if (doc.id && doc.id > 0) payload.id = doc.id;

//       const response = await fetch(`${BASE_URL}/guard-update-documents`, {
//         method: "POST",
//         headers: await authHeaders(),
//         body: JSON.stringify(payload),
//       });
//       const json = await response.json().catch(() => null);
//       if (!response.ok || json?.success === false) {
//         setErr(json?.message || "Failed to save the document.");
//         return;
//       }
//       await onSaved();
//     } catch (e) {
//       console.log("ADMIN DOC SAVE ERROR:", e);
//       setErr("Network error. Please try again.");
//     } finally {
//       setSaving(false);
//     }
//   };

//   return (
//     <View style={styles.docPanel}>
//       <Text style={styles.docPanelTitle}>
//         {prettyDocName(doc.document_name)}
//       </Text>

//       <TouchableOpacity
//         style={styles.uploadBtn}
//         onPress={pickFile}
//         disabled={uploading}
//         activeOpacity={0.8}
//       >
//         {uploading ? (
//           <ActivityIndicator color={COLORS.lime} size="small" />
//         ) : (
//           <CloudUpload size={18} color={COLORS.lime} />
//         )}
//         <Text style={styles.uploadBtnText} numberOfLines={1}>
//           {checking
//             ? "Reading the document…"
//             : uploadedName
//             ? file?.name || uploadedName
//             : "Choose file (PDF, JPG, PNG · max 5MB)"}
//         </Text>
//       </TouchableOpacity>

//       <Field
//         label={`Document number${requireNumber ? " *" : ""}`}
//         value={docNo}
//         onChangeText={(t) => setDocNo(t.slice(0, 20))}
//         placeholder="Enter document number"
//         autoCapitalize="none"
//       />

//       <View style={styles.fieldWrap}>
//         <Text style={styles.label}>Expiry date{requireExpiry ? " *" : ""}</Text>
//         <TouchableOpacity
//           style={styles.input}
//           onPress={() => setShowPicker(true)}
//           activeOpacity={0.8}
//         >
//           <Text
//             style={{
//               color: expiry ? COLORS.text : COLORS.textMuted,
//               fontSize: 14,
//             }}
//           >
//             {expiry ? toAuDate(expiry) : "DD/MM/YYYY"}
//           </Text>
//         </TouchableOpacity>
//         {showPicker && (
//           <DateTimePicker
//             value={expiry || new Date()}
//             mode="date"
//             minimumDate={new Date()}
//             display={Platform.OS === "ios" ? "spinner" : "default"}
//             themeVariant="dark"
//             onChange={(_, d) => {
//               if (Platform.OS !== "ios") setShowPicker(false);
//               if (d) setExpiry(d);
//             }}
//           />
//         )}
//         {showPicker && Platform.OS === "ios" && (
//           <TouchableOpacity
//             style={styles.smallBtn}
//             onPress={() => setShowPicker(false)}
//           >
//             <Text style={styles.smallBtnText}>Done</Text>
//           </TouchableOpacity>
//         )}
//       </View>

//       <Text style={styles.hint}>
//         Add the file, number and expiry date in any order. They are checked
//         against each other when you tap Save document.
//       </Text>

//       {!!err && <Text style={styles.error}>{err}</Text>}

//       <View style={styles.rowGap}>
//         <TouchableOpacity
//           style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//           onPress={onCancel}
//           disabled={saving}
//         >
//           <Text style={styles.btnGhostText}>Cancel</Text>
//         </TouchableOpacity>
//         <TouchableOpacity
//           style={[
//             styles.btn,
//             styles.btnPrimary,
//             { flex: 1 },
//             (saving || uploading || checking) && styles.btnDisabled,
//           ]}
//           onPress={save}
//           disabled={saving || uploading || checking}
//         >
//           {saving ? (
//             <ActivityIndicator color="#fff" size="small" />
//           ) : (
//             <Text style={styles.btnPrimaryText}>Save document</Text>
//           )}
//         </TouchableOpacity>
//       </View>
//     </View>
//   );
// }

// // ─── main modal ─────────────────────────────────────────────────────────────

// export default function AdminUserFormModal({
//   visible,
//   mode,
//   user,
//   onClose,
//   onChanged,
// }: Props) {
//   const isEdit = !!user?.id;
//   const isStaffoo = mode === "staffoo";
//   // Resource Partner staff and Staffoo staff share the staff personal fields
//   const staffLike = mode === "staff" || isStaffoo;
//   const reqId = useRef(0);

//   const [step, setStep] = useState<
//     "personal" | "documents" | "rates" | "forms" | "agreement"
//   >("personal");
//   const [userId, setUserId] = useState<number | null>(null);
//   const [agreements, setAgreements] = useState<any[]>([]);
//   const [loadingAgreements, setLoadingAgreements] = useState(false);
//   const [sendingAgreement, setSendingAgreement] = useState(false);
//   const [csTarget, setCsTarget] = useState<any | null>(null);
//   const [countersigning, setCountersigning] = useState(false);
//   const [profile, setProfile] = useState<any>(null);
//   const [loadingProfile, setLoadingProfile] = useState(false);
//   const [saving, setSaving] = useState(false);
//   const [saved, setSaved] = useState(false); // personal info saved
//   const [dirty, setDirty] = useState(false); // edited since the last save
//   const [changed, setChanged] = useState(false); // anything persisted
//   const [notice, setNotice] = useState<{
//     type: "error" | "success" | "info";
//     text: string;
//   } | null>(null);
//   const [errors, setErrors] = useState<Record<string, string>>({});

//   // personal info
//   const [name, setName] = useState("");
//   const [email, setEmail] = useState("");
//   const [phone, setPhone] = useState("");
//   const [address, setAddress] = useState("");
//   const [city, setCity] = useState("");
//   const [stateVal, setStateVal] = useState("");
//   const [country, setCountry] = useState("");
//   const [coordinates, setCoordinates] = useState("");
//   // partner
//   const [companyName, setCompanyName] = useState("");
//   const [abn, setAbn] = useState("");
//   const [acn, setAcn] = useState("");
//   const [licenceNo, setLicenceNo] = useState("");
//   const [statesAllowed, setStatesAllowed] = useState<string[]>([]);
//   // staff
//   const [gender, setGender] = useState("");
//   // staffoo staff only
//   const [visaStatus, setVisaStatus] = useState("");
//   const [dob, setDob] = useState<Date | null>(null);
//   const [originCountry, setOriginCountry] = useState("");
//   const [controlRoom, setControlRoom] = useState(false);
//   const [showDobPicker, setShowDobPicker] = useState(false);
//   const [showVisaModal, setShowVisaModal] = useState(false);
//   const [showCountryModal, setShowCountryModal] = useState(false);
//   const [countrySearch, setCountrySearch] = useState("");
//   const [partnerId, setPartnerId] = useState<number | null>(null);
//   const [partners, setPartners] = useState<any[]>([]);
//   const [partnerSearch, setPartnerSearch] = useState("");
//   const [loadingPartners, setLoadingPartners] = useState(false);

//   // address autocomplete
//   const [predictions, setPredictions] = useState<any[]>([]);

//   // documents
//   const [activeDoc, setActiveDoc] = useState<DocRow | null>(null);
//   const [activating, setActivating] = useState(false);

//   // rates (read-only)
//   const [ratesList, setRatesList] = useState<any[]>([]);
//   const [historyList, setHistoryList] = useState<any[]>([]);
//   const [loadingRates, setLoadingRates] = useState(false);
//   const [ratesTab, setRatesTab] = useState<"active" | "history">("active");
//   const [rateState, setRateState] = useState("");

//   const markDirty = () => setDirty(true);

//   // ─── profile loading ──────────────────────────────────────────────────────
//   const applyProfile = useCallback(
//     (res: any, prefill: boolean) => {
//       const p = res?.data || {};
//       setProfile(p);
//       if (!prefill) return;

//       const sub = p.customer || p.contractor || p.staff || {};
//       setName(p.name || "");
//       setEmail(p.email || "");
//       setPhone(p.phone || sub.phone || "");
//       setAddress(p.address || sub.address || "");
//       setCity(p.city || sub.city || "");
//       setStateVal(p.state || sub.state || "");
//       setCountry(p.country || sub.country || "");
//       setCoordinates(p.coordinates || sub.coordinates || "");

//       if (mode === "partner") {
//         const c = p.contractor || {};
//         setCompanyName(c.company_name || p.company_name || "");
//         setAbn(String(c.abn || p.abn || "").replace(/\D/g, ""));
//         setAcn(String(c.acn || p.acn || "").replace(/\D/g, ""));
//         setLicenceNo(c.security_license_no || p.security_license_no || "");
//         let st = parseStates(c.states_allowed ?? p.states_allowed);
//         if (st.length === 0 && Array.isArray(p.documents)) {
//           const rev = Object.entries(STATE_TO_CATEGORY);
//           st = Array.from(
//             new Set(
//               p.documents
//                 .map(
//                   (d: any) =>
//                     rev.find(([, cat]) => cat === d.document_category)?.[0],
//                 )
//                 .filter(Boolean) as string[],
//             ),
//           );
//         }
//         setStatesAllowed(st);
//       }
//       if (staffLike) {
//         const s = p.staff || {};
//         setGender(String(s.gender || p.gender || "").toLowerCase());
//         setLicenceNo(s.security_license_no || p.security_license_no || "");
//       }
//       if (isStaffoo) {
//         const s = p.staff || {};
//         setVisaStatus(String(s.staff_document_type || ""));
//         setDob(parseApiDate(s.date_of_birth));
//         setOriginCountry(String(s.origin_country || ""));
//         const crl = s.is_control_room_license ?? p.is_control_room_license;
//         setControlRoom(
//           crl === 1 || crl === "1" || crl === true || crl === "true",
//         );
//       }
//     },
//     [mode, staffLike, isStaffoo],
//   );

//   const loadProfile = useCallback(
//     async (id: number, prefill = false) => {
//       const my = ++reqId.current;
//       try {
//         if (prefill) setLoadingProfile(true);
//         const res = await getUserProfile(id);
//         if (my !== reqId.current) return null;
//         if (res?.success && res?.data) {
//           applyProfile(res, prefill);
//           return res.data;
//         }
//       } catch (e) {
//         console.log("ADMIN LOAD PROFILE ERROR:", e);
//       } finally {
//         if (prefill && my === reqId.current) setLoadingProfile(false);
//       }
//       return null;
//     },
//     [applyProfile],
//   );

//   const loadPartners = useCallback(async () => {
//     try {
//       setLoadingPartners(true);
//       const res = await fetch(
//         `${BASE_URL}/admin/get-contractors?page=1&per_page=1000&limit=1000`,
//         { headers: await authHeaders(false) },
//       );
//       const json = await res.json().catch(() => null);
//       setPartners(pickList(json));
//     } catch (e) {
//       console.log("ADMIN LOAD PARTNERS ERROR:", e);
//     } finally {
//       setLoadingPartners(false);
//     }
//   }, []);

//   // reset every time the modal opens
//   useEffect(() => {
//     if (!visible) return;
//     setStep("personal");
//     setUserId(user?.id ?? null);
//     setProfile(null);
//     setSaved(false);
//     setDirty(false);
//     setChanged(false);
//     setNotice(null);
//     setErrors({});
//     setPredictions([]);
//     setActiveDoc(null);
//     setRatesList([]);
//     setHistoryList([]);
//     setAgreements([]);
//     setCsTarget(null);
//     setRatesTab("active");
//     setRateState("");
//     setName(user?.name || "");
//     setEmail(user?.email || "");
//     setPhone("");
//     setAddress("");
//     setCity("");
//     setStateVal("");
//     setCountry("");
//     setCoordinates("");
//     setCompanyName("");
//     setAbn("");
//     setAcn("");
//     setLicenceNo("");
//     setStatesAllowed([]);
//     setGender("");
//     setVisaStatus("");
//     setDob(null);
//     setOriginCountry("");
//     setControlRoom(false);
//     setShowDobPicker(false);
//     setShowVisaModal(false);
//     setShowCountryModal(false);
//     setCountrySearch("");
//     setPartnerId(null);
//     setPartnerSearch("");

//     if (user?.id) loadProfile(user.id, true);
//     if (mode === "staff" && !user?.id) loadPartners();
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [visible, mode, user?.id]);

//   // an existing record whose personal info is already complete counts as saved
//   const personalComplete = useMemo(() => {
//     if (!isEdit) return false;
//     const base =
//       !!name.trim() &&
//       !!email.trim() &&
//       !!phone.trim() &&
//       !!address.trim() &&
//       !!city.trim();
//     if (mode === "partner")
//       return base && !!companyName.trim() && statesAllowed.length > 0;
//     if (isStaffoo)
//       return (
//         base &&
//         !!gender &&
//         !!licenceNo.trim() &&
//         !!visaStatus &&
//         !!dob &&
//         !!originCountry.trim()
//       );
//     if (mode === "staff") return base && !!gender && !!licenceNo.trim();
//     return base;
//   }, [
//     isEdit,
//     name,
//     email,
//     phone,
//     address,
//     city,
//     companyName,
//     statesAllowed,
//     gender,
//     licenceNo,
//     visaStatus,
//     dob,
//     originCountry,
//     isStaffoo,
//     mode,
//   ]);

//   const personalSaved = saved || (isEdit && personalComplete);
//   const showNext = personalSaved && !dirty;

//   const docs: any[] = useMemo(
//     () => (Array.isArray(profile?.documents) ? profile.documents : []),
//     [profile],
//   );
//   const isActive = profile?.is_active === 1 || profile?.is_active === true;

//   // partner: state documents; staff: the Security Licence row
//   const partnerDocs: DocRow[] = useMemo(() => {
//     if (mode !== "partner") return [];
//     const cats = statesAllowed
//       .map((s) => STATE_TO_CATEGORY[s])
//       .filter(Boolean)
//       .map(norm);
//     return docs.filter((d) => cats.includes(norm(d.document_category)));
//   }, [mode, docs, statesAllowed]);

//   const partnerDocsComplete = useMemo(
//     () => stateDocsComplete(statesAllowed, docs),
//     [statesAllowed, docs],
//   );

//   const licenceDoc: DocRow | null = useMemo(() => {
//     if (mode !== "staff") return null;
//     const found = docs.find(isSecurityLicenceDoc);
//     if (found) return found;
//     return {
//       id: -1,
//       document_name: "Security License",
//       document_type: "security_license",
//       document_category: docs[0]?.document_category || "contractor_staff",
//     };
//   }, [mode, docs]);

//   const licenceUploaded = !!(licenceDoc && hasFile(licenceDoc));

//   // staffoo: every staff document + the 100-point ID check
//   const staffooDocs: DocRow[] = useMemo(
//     () => (isStaffoo ? docs : []),
//     [isStaffoo, docs],
//   );
//   const staffooPoints = useMemo(() => {
//     if (!isStaffoo) return 0;
//     const today = new Date();
//     today.setHours(0, 0, 0, 0);
//     return staffooDocs.reduce((sum, d) => {
//       if (!hasFile(d)) return sum;
//       const exp = parseApiDate(d.document_expiry);
//       if (exp && exp.getTime() < today.getTime()) return sum;
//       return sum + staffDocPoints(d);
//     }, 0);
//   }, [isStaffoo, staffooDocs]);
//   const staffooDocsComplete = staffooPoints >= 100;

//   // ─── address autocomplete ─────────────────────────────────────────────────
//   const fetchPlaces = async (text: string) => {
//     if (text.length < 3) return setPredictions([]);
//     try {
//       const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
//         text,
//       )}&components=country:au&language=en&key=${GOOGLE_API_KEY}`;
//       const res = await fetch(url);
//       const json = await res.json();
//       setPredictions(json.predictions || []);
//     } catch {
//       setPredictions([]);
//     }
//   };

//   const selectPlace = async (description: string, placeId: string) => {
//     Keyboard.dismiss();
//     setAddress(description);
//     setPredictions([]);
//     markDirty();
//     try {
//       const res = await fetch(
//         `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=address_components,geometry&key=${GOOGLE_API_KEY}`,
//       );
//       const json = await res.json();
//       const r = json?.result;
//       if (!r) return;
//       const a = extractAddressComponents(r.address_components || []);
//       if (a.city) setCity(a.city);
//       if (a.state) setStateVal(a.state);
//       if (a.country) setCountry(a.country);
//       const lat = r.geometry?.location?.lat;
//       const lng = r.geometry?.location?.lng;
//       if (lat && lng) setCoordinates(`${lat},${lng}`);
//     } catch (e) {
//       console.log("ADMIN PLACE DETAILS ERROR:", e);
//     }
//   };

//   // ─── validation ───────────────────────────────────────────────────────────
//   const validate = () => {
//     const e: Record<string, string> = {};
//     if (!name.trim()) e.name = "Full name is required";
//     if (!email.trim()) e.email = "Email is required";
//     else if (!EMAIL_RE.test(email.trim())) e.email = "Invalid email";

//     if (!phone.trim()) e.phone = "Phone is required";
//     else if (staffLike && !AU_PHONE_RE.test(phone.replace(/[\s()+-]/g, "")))
//       e.phone = "Must be a valid Australian phone number";

//     if (!address.trim()) e.address = "Address is required";
//     if (!staffLike && !city.trim())
//       e.address =
//         e.address || "Pick the address from the suggestions (city is required)";

//     if (mode === "partner") {
//       if (!companyName.trim()) e.companyName = "Company name is required";
//       if (statesAllowed.length === 0) e.states = "Select at least one state";
//       if (acn && acn.length !== 9) e.acn = "ACN must be 9 digits";
//       if (abn && abn.length !== 11) e.abn = "ABN must be 11 digits";
//     }
//     if (staffLike) {
//       if (mode === "staff" && !isEdit && !partnerId)
//         e.partner = "Select the Resource Partner";
//       if (!gender) e.gender = "Gender is required";
//       if (!licenceNo.trim())
//         e.licenceNo = "Security licence number is required";
//     }
//     if (isStaffoo) {
//       if (!visaStatus) e.visa = "Visa status is required";
//       if (!dob) e.dob = "Date of birth is required";
//       if (!originCountry.trim())
//         e.originCountry = "Country of birth is required";
//     }
//     setErrors(e);
//     return Object.keys(e).length === 0;
//   };

//   // ─── save: Personal Information ───────────────────────────────────────────
//   const updateViaUserUpdate = async (id: number) => {
//     const form = new FormData();
//     const put = (k: string, v: any) => {
//       if (v !== undefined && v !== null) form.append(k, String(v));
//     };
//     put("name", name.trim());
//     put("phone", phone.replace(/[^\d]/g, ""));
//     put("address", address.trim());
//     put("city", city.trim());
//     put("state", stateVal.trim());
//     put("country", country.trim());
//     put("coordinates", coordinates);
//     // email is never changed here – in the app an email change needs an OTP
//     if (mode === "partner") {
//       put("company_name", companyName.trim());
//       put("abn", abn);
//       put("acn", acn);
//       put("security_license_no", licenceNo.trim());
//       form.append("states_allowed", JSON.stringify(statesAllowed));
//     }
//     if (staffLike) {
//       put("gender", gender);
//       put("security_license_no", licenceNo.trim());
//     }
//     if (isStaffoo) {
//       put("staff_document_type", visaStatus);
//       if (dob) put("date_of_birth", toApiDate(dob));
//       put("origin_country", originCountry.trim());
//       put("is_control_room_license", controlRoom ? 1 : 0);
//     }
//     const res = await fetch(`${BASE_URL}/user-update/${id}`, {
//       method: "POST",
//       headers: await authHeaders(false),
//       body: form,
//     });
//     const json = await res.json().catch(() => ({}));
//     if (!res.ok || json?.success === false) {
//       throw new Error(
//         json?.message || json?.error || `Failed to save (${res.status})`,
//       );
//     }
//     return json;
//   };

//   const findIdByEmail = async (endpoint: string, mail: string) => {
//     const res = await fetch(
//       `${BASE_URL}/admin/${endpoint}?page=1&per_page=1000&limit=1000&search=${encodeURIComponent(
//         mail,
//       )}`,
//       { headers: await authHeaders(false) },
//     );
//     const json = await res.json().catch(() => null);
//     const hit = pickList(json).find(
//       (x: any) => String(x.email || "").toLowerCase() === mail,
//     );
//     return hit?.id ?? null;
//   };

//   const savePersonal = async () => {
//     if (saving) return;
//     Keyboard.dismiss();
//     setNotice(null);
//     if (!validate()) {
//       setNotice({ type: "error", text: "Please fix the highlighted fields." });
//       return;
//     }

//     try {
//       setSaving(true);
//       const mail = email.trim().toLowerCase();
//       let id = userId;

//       if (staffLike) {
//         if (!id) {
//           // mode "staff": created under the chosen Resource Partner
//           // mode "staffoo": created under Staffoo itself (no partner)
//           const parentId = isStaffoo ? STAFFOO_PARENT_ID : partnerId;
//           const payload: any = {
//             name: name.trim(),
//             email: mail,
//             phone: phone.trim(),
//             security_license_no: licenceNo.trim(),
//             gender,
//             address: address.trim(),
//             user_id: parentId,
//           };
//           if (isStaffoo) {
//             payload.staff_document_type = visaStatus;
//             if (dob) payload.date_of_birth = toApiDate(dob);
//             payload.origin_country = originCountry.trim();
//             payload.is_control_room_license = controlRoom ? 1 : 0;
//           }
//           if (city) payload.city = city;
//           if (stateVal) payload.state = stateVal;
//           if (country) payload.country = country;
//           if (coordinates) payload.coordinates = coordinates;

//           const res = await fetch(`${BASE_URL}/admin/create-staff`, {
//             method: "POST",
//             headers: await authHeaders(),
//             body: JSON.stringify(payload),
//           });
//           const json = await res.json().catch(() => null);
//           if (!res.ok || json?.success === false) {
//             const msg =
//               json?.errors?.email?.[0] ||
//               json?.message ||
//               "Failed to add staff. Please try again.";
//             setErrors({ email: msg });
//             setNotice({ type: "error", text: msg });
//             return;
//           }
//           id = json?.data?.id ?? json?.user?.id ?? json?.staff?.id ?? null;
//           if (!id) {
//             const r2 = await fetch(
//               `${BASE_URL}/get-contractor-staff/${parentId}`,
//               {
//                 headers: await authHeaders(false),
//               },
//             );
//             const j2 = await r2.json().catch(() => null);
//             id =
//               pickList(j2).find(
//                 (g: any) => String(g.email || "").toLowerCase() === mail,
//               )?.id ?? null;
//           }
//           // make sure the Staffoo-only fields are stored through user-update
//           if (isStaffoo && id) await updateViaUserUpdate(id);
//         } else {
//           await updateViaUserUpdate(id);
//         }
//       } else if (!id) {
//         // client / partner: register, then save the rest of Personal Information
//         const tempPassword = generatePassword();
//         const reg: any = await registerUser({
//           name: name.trim(),
//           email: mail,
//           password: tempPassword,
//           password_confirmation: tempPassword,
//           user_type: mode === "client" ? "customer" : "contractor",
//           phone: phone.trim(),
//         } as any);
//         id =
//           reg?.user?.id ??
//           reg?.data?.user?.id ??
//           reg?.data?.id ??
//           reg?.id ??
//           (await findIdByEmail(
//             mode === "client" ? "get-customers" : "get-contractors",
//             mail,
//           ));
//         if (!id)
//           throw new Error("Account created, but it could not be located.");
//         await updateViaUserUpdate(id);
//       } else {
//         await updateViaUserUpdate(id);
//       }

//       if (!id) throw new Error("Could not find the saved user.");

//       setUserId(id);
//       setSaved(true);
//       setDirty(false);
//       setChanged(true);
//       const fresh = await loadProfile(id, false);

//       if (mode === "client") {
//         onChanged(isEdit ? "Client updated" : "Client added");
//         onClose();
//         return;
//       }
//       if (isStaffoo) {
//         // Personal Information is in → on to the Documents tab
//         setStep("documents");
//         setNotice({
//           type: "success",
//           text: "Personal information saved. Add the documents (100 points required).",
//         });
//         return;
//       }
//       if (mode === "staff") {
//         // Personal Information is in → straight on to the Security Licence
//         setStep("documents");
//         setNotice({
//           type: "success",
//           text: "Personal information saved. Upload the Security Licence to activate the account.",
//         });
//         return;
//       }
//       // partner → Next appears (state-aware)
//       const needs =
//         !fresh || !stateDocsComplete(statesAllowed, fresh.documents || []);
//       setNotice({
//         type: "success",
//         text: needs
//           ? "Personal information saved. Tap Next to add the documents."
//           : "Personal information saved.",
//       });
//     } catch (e: any) {
//       console.log("ADMIN SAVE PERSONAL ERROR:", e);
//       setNotice({
//         type: "error",
//         text: e?.message || "Network error. Please try again.",
//       });
//     } finally {
//       setSaving(false);
//     }
//   };

//   // ─── activation (staff) ───────────────────────────────────────────────────
//   const activateAccount = async (id: number) => {
//     try {
//       setActivating(true);
//       const init = {
//         method: "POST",
//         headers: await authHeaders(),
//         body: JSON.stringify({ admin_approved: 1 }),
//       };
//       let res = await fetch(`${BASE_URL}/user-approved-status/${id}`, init);
//       if (res.status === 404)
//         res = await fetch(`${BASE_URL}/admin/user-approved-status/${id}`, init);
//       const json = await res.json().catch(() => null);
//       if (!res.ok || json?.success === false) {
//         setNotice({
//           type: "error",
//           text: json?.message || "Documents saved, but activation failed.",
//         });
//         return false;
//       }
//       await loadProfile(id, false);
//       return true;
//     } catch (e) {
//       console.log("ADMIN ACTIVATE ERROR:", e);
//       setNotice({ type: "error", text: "Network error while activating." });
//       return false;
//     } finally {
//       setActivating(false);
//     }
//   };

//   // after a document was saved
//   const onDocSaved = async () => {
//     if (!userId) return;
//     setActiveDoc(null);
//     setChanged(true);
//     const fresh = await loadProfile(userId, false);

//     if (mode === "staff") {
//       const lic = (fresh?.documents || []).find(isSecurityLicenceDoc);
//       const licOk = !!(lic && hasFile(lic));
//       const active = fresh?.is_active === 1 || fresh?.is_active === true;
//       if (personalSaved && licOk) {
//         if (active) {
//           setNotice({
//             type: "success",
//             text: "Security Licence saved. Account is active.",
//           });
//         } else {
//           const ok = await activateAccount(userId);
//           if (ok)
//             setNotice({
//               type: "success",
//               text: "Security Licence saved and the account is now active.",
//             });
//         }
//       } else {
//         setNotice({ type: "success", text: "Document saved." });
//       }
//     } else {
//       setNotice({ type: "success", text: "Document saved." });
//     }
//   };

//   // ─── rates: view only (get-contractor-rates + charge-rate-requests) ───────
//   const loadRates = useCallback(async (id: number) => {
//     try {
//       setLoadingRates(true);
//       const headers = await authHeaders(false);
//       const [r1, r2] = await Promise.all([
//         fetch(`${BASE_URL}/get-contractor-rates/${id}`, { headers }),
//         fetch(`${BASE_URL}/charge-rate-requests?user_id=${id}`, { headers }),
//       ]);
//       const j1 = await r1.json().catch(() => null);
//       const j2 = await r2.json().catch(() => null);
//       const hist: any[] = Array.isArray(j2?.data) ? [...j2.data] : [];
//       hist.sort(
//         (a, b) =>
//           new Date(b.created_at || b.submitted_at || 0).getTime() -
//           new Date(a.created_at || a.submitted_at || 0).getTime(),
//       );
//       setRatesList(Array.isArray(j1?.data) ? j1.data : []);
//       setHistoryList(hist);
//     } catch (e) {
//       console.log("ADMIN LOAD RATES ERROR:", e);
//     } finally {
//       setLoadingRates(false);
//     }
//   }, []);

//   useEffect(() => {
//     if (step === "rates" && userId && mode === "partner") loadRates(userId);
//   }, [step, userId, mode, loadRates]);

//   // staffoo: last tab – activate the account once the documents are complete
//   const finishStaffoo = async () => {
//     if (!userId) return;
//     if (staffooDocsComplete && !isActive) {
//       const ok = await activateAccount(userId);
//       if (!ok) return;
//     }
//     onChanged("Staff saved");
//     onClose();
//   };

//   const closeAll = () => {
//     if (changed) onChanged();
//     onClose();
//   };

//   // ─── render ───────────────────────────────────────────────────────────────
//   const filteredPartners = useMemo(() => {
//     const q = partnerSearch.trim().toLowerCase();
//     const list = q
//       ? partners.filter((p) =>
//           [p.name, p.email, p.contractor?.company_name]
//             .filter(Boolean)
//             .some((v) => String(v).toLowerCase().includes(q)),
//         )
//       : partners;
//     return list.slice(0, 30);
//   }, [partners, partnerSearch]);

//   const selectedPartner = partners.find((p) => p.id === partnerId);

//   const title = `${isEdit ? "Edit" : "Add"} ${TITLES[mode]}`;
//   const hasDocsStep = mode === "partner" || staffLike;
//   const docsTabLabel = mode === "staff" ? "Security Licence" : "Documents";
//   const docsTabEnabled = hasDocsStep && !!userId && personalSaved;
//   // Employment Agreement tab: only for Staffoo staff that are already Active
//   const hasAgreementTab =
//     isStaffoo && isEdit && (isActive || !!user?.is_active) && !!userId;

//   // Same helper the Employment Agreements page uses (admin/ first, then plain path)
//   const agrApi = async (method: string, path: string, body?: object | null) => {
//     const token = await getAuthToken();
//     const init: any = {
//       method,
//       headers: {
//         Authorization: `Bearer ${token}`,
//         Accept: "application/json",
//         ...(body ? { "Content-Type": "application/json" } : {}),
//       },
//       ...(body ? { body: JSON.stringify(body) } : {}),
//     };
//     let res = await fetch(`${BASE_URL}/admin/${path}`, init);
//     if (res.status === 404) res = await fetch(`${BASE_URL}/${path}`, init);
//     const json = await res.json().catch(() => null);
//     return { ok: res.ok && json?.success !== false, json };
//   };

//   // id of the logged-in admin (sent as admin_id)
//   const getAdminId = async (): Promise<number | null> => {
//     try {
//       const uid = Number(await AsyncStorage.getItem("@user_id"));
//       if (uid) return uid;
//     } catch {}
//     for (const key of ["user", "userData", "authUser"]) {
//       try {
//         const raw = await AsyncStorage.getItem(key);
//         if (!raw) continue;
//         const u = JSON.parse(raw);
//         const id = Number(u?.id ?? u?.user?.id);
//         if (id) return id;
//       } catch {}
//     }
//     return null;
//   };

//   // GET admin/employment-agreements?user_id=<staff user id>
//   const loadAgreements = useCallback(async () => {
//     if (!userId) return;
//     setLoadingAgreements(true);
//     try {
//       const r = await agrApi("GET", `employment-agreements?user_id=${userId}`);
//       const list = r.json?.data?.data ?? r.json?.data ?? [];
//       setAgreements(Array.isArray(list) ? list : []);
//     } catch (e) {
//       console.log("EMPLOYMENT AGREEMENT FETCH ERROR:", e);
//       setAgreements([]);
//     } finally {
//       setLoadingAgreements(false);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [userId]);

//   useEffect(() => {
//     if (visible && step === "agreement" && hasAgreementTab) loadAgreements();
//   }, [visible, step, hasAgreementTab, loadAgreements]);

//   // POST staff/<id>/employment-agreement/send { admin_id }  (also used for Resend)
//   const sendAgreement = async () => {
//     if (!userId) return;
//     const adminId = await getAdminId();
//     if (!adminId) {
//       Alert.alert("Error", "Could not identify the logged-in admin.");
//       return;
//     }
//     try {
//       setSendingAgreement(true);
//       const r = await agrApi(
//         "POST",
//         `staff/${userId}/employment-agreement/send`,
//         { admin_id: adminId },
//       );
//       if (!r.ok) {
//         Alert.alert("Error", r.json?.message || "Failed to send agreement.");
//         return;
//       }
//       Toast.show({
//         type: "success",
//         text1: r.json?.message || "Employment agreement sent.",
//       });
//       await loadAgreements();
//     } catch (e) {
//       console.log("SEND AGREEMENT ERROR:", e);
//       Alert.alert("Error", "Failed to send agreement.");
//     } finally {
//       setSendingAgreement(false);
//     }
//   };

//   // POST employment-agreement/<id>/countersign { admin_id, signature_name, signature_image }
//   const submitCountersign = async (p: {
//     signature_name: string;
//     signature_image: string;
//   }) => {
//     if (!csTarget) return;
//     const adminId = await getAdminId();
//     if (!adminId) {
//       Alert.alert("Error", "Could not identify the logged-in admin.");
//       return;
//     }
//     try {
//       setCountersigning(true);
//       const r = await agrApi(
//         "POST",
//         `employment-agreement/${csTarget.id}/countersign`,
//         {
//           admin_id: adminId,
//           signature_name: p.signature_name,
//           signature_image: p.signature_image,
//         },
//       );
//       if (!r.ok) {
//         Alert.alert("Error", r.json?.message || "Failed to countersign.");
//         return;
//       }
//       Toast.show({
//         type: "success",
//         text1: r.json?.message || "Agreement fully executed.",
//       });
//       setCsTarget(null);
//       await loadAgreements();
//     } catch (e) {
//       console.log("COUNTERSIGN ERROR:", e);
//       Alert.alert("Error", "Failed to countersign.");
//     } finally {
//       setCountersigning(false);
//     }
//   };

//   const hasFormsTab = isStaffoo;
//   const formsTabEnabled = hasFormsTab && !!userId && personalSaved;
//   const hasRatesTab = mode === "partner";
//   const ratesTabEnabled = hasRatesTab && !!userId && personalSaved;

//   const renderPersonal = () => (
//     <>
//       {mode === "staff" && !isEdit && (
//         <View style={styles.fieldWrap}>
//           <Text style={styles.label}>Resource Partner *</Text>
//           {selectedPartner ? (
//             <TouchableOpacity
//               style={[styles.input, styles.partnerChosen]}
//               onPress={() => {
//                 setPartnerId(null);
//                 markDirty();
//               }}
//             >
//               <Text style={{ color: COLORS.text, flex: 1 }} numberOfLines={1}>
//                 {selectedPartner.contractor?.company_name ||
//                   selectedPartner.name}
//               </Text>
//               <Text style={{ color: COLORS.primary, fontSize: 12 }}>
//                 Change
//               </Text>
//             </TouchableOpacity>
//           ) : (
//             <>
//               <TextInput
//                 style={[
//                   styles.input,
//                   !!errors.partner && { borderColor: COLORS.danger },
//                 ]}
//                 value={partnerSearch}
//                 onChangeText={setPartnerSearch}
//                 placeholder="Search partner by name or email"
//                 placeholderTextColor={COLORS.textMuted}
//                 autoCapitalize="none"
//               />
//               <View style={styles.listBox}>
//                 {loadingPartners ? (
//                   <ActivityIndicator
//                     color={COLORS.primary}
//                     style={{ margin: 12 }}
//                   />
//                 ) : filteredPartners.length === 0 ? (
//                   <Text style={styles.hint}>No Resource Partners found.</Text>
//                 ) : (
//                   <ScrollView
//                     nestedScrollEnabled
//                     style={{ maxHeight: 170 }}
//                     keyboardShouldPersistTaps="handled"
//                   >
//                     {filteredPartners.map((p) => (
//                       <TouchableOpacity
//                         key={p.id}
//                         style={styles.listRow}
//                         onPress={() => {
//                           setPartnerId(p.id);
//                           markDirty();
//                         }}
//                       >
//                         <Text style={styles.listRowTitle} numberOfLines={1}>
//                           {p.contractor?.company_name || p.name}
//                         </Text>
//                         <Text style={styles.listRowSub} numberOfLines={1}>
//                           {p.email}
//                         </Text>
//                       </TouchableOpacity>
//                     ))}
//                   </ScrollView>
//                 )}
//               </View>
//             </>
//           )}
//           {!!errors.partner && (
//             <Text style={styles.error}>{errors.partner}</Text>
//           )}
//         </View>
//       )}

//       <Field
//         label="Full name *"
//         value={name}
//         onChangeText={(t) => {
//           setName(t);
//           markDirty();
//         }}
//         placeholder="Full name"
//         autoCapitalize="words"
//         error={errors.name}
//       />
//       <Field
//         label="Email *"
//         value={email}
//         onChangeText={(t) => {
//           setEmail(t);
//           markDirty();
//         }}
//         placeholder="name@example.com"
//         keyboardType="email-address"
//         editable={!isEdit}
//         hint={
//           isEdit
//             ? "Email can only be changed by the user (OTP verification)."
//             : undefined
//         }
//         error={errors.email}
//       />
//       <Field
//         label="Phone *"
//         value={phone}
//         onChangeText={(t) => {
//           setPhone(t);
//           markDirty();
//         }}
//         placeholder="04xx xxx xxx"
//         keyboardType="phone-pad"
//         error={errors.phone}
//       />
//       {mode === "partner" && (
//         <>
//           <Field
//             label="Company name *"
//             value={companyName}
//             onChangeText={(t) => {
//               setCompanyName(t);
//               markDirty();
//             }}
//             placeholder="Company name"
//             autoCapitalize="words"
//             error={errors.companyName}
//           />
//           <Field
//             label="ACN (9 digits)"
//             value={acn}
//             onChangeText={(t) => {
//               setAcn(t.replace(/\D/g, "").slice(0, 9));
//               markDirty();
//             }}
//             keyboardType="numeric"
//             maxLength={9}
//             error={errors.acn}
//           />
//           <Field
//             label="ABN (11 digits)"
//             value={abn}
//             onChangeText={(t) => {
//               setAbn(t.replace(/\D/g, "").slice(0, 11));
//               markDirty();
//             }}
//             keyboardType="numeric"
//             maxLength={11}
//             error={errors.abn}
//           />
//         </>
//       )}

//       {isStaffoo && (
//         <View style={styles.fieldWrap}>
//           <Text style={styles.label}>Visa Status *</Text>
//           <TouchableOpacity
//             style={[
//               styles.input,
//               styles.selectInput,
//               !!errors.visa && { borderColor: COLORS.danger },
//             ]}
//             activeOpacity={0.8}
//             onPress={() => setShowVisaModal(true)}
//           >
//             <Text
//               style={{
//                 color: visaStatus ? COLORS.text : COLORS.textMuted,
//                 fontSize: 14,
//                 flex: 1,
//               }}
//             >
//               {VISA_OPTIONS.find((v) => v.value === visaStatus)?.label ||
//                 "Select Status"}
//             </Text>
//             <ChevronRight
//               size={16}
//               color={COLORS.textMuted}
//               style={{ transform: [{ rotate: "90deg" }] }}
//             />
//           </TouchableOpacity>
//           {!!errors.visa && <Text style={styles.error}>{errors.visa}</Text>}
//         </View>
//       )}

//       {(mode === "partner" || staffLike) && (
//         <Field
//           label={`Security licence number${staffLike ? " *" : ""}`}
//           value={licenceNo}
//           onChangeText={(t) => {
//             setLicenceNo(t);
//             markDirty();
//           }}
//           placeholder="Licence number"
//           error={errors.licenceNo}
//         />
//       )}

//       {isStaffoo && (
//         <View style={styles.fieldWrap}>
//           <Text style={styles.label}>Date of Birth *</Text>
//           <TouchableOpacity
//             style={[
//               styles.input,
//               styles.selectInput,
//               !!errors.dob && { borderColor: COLORS.danger },
//             ]}
//             activeOpacity={0.8}
//             onPress={() => setShowDobPicker(true)}
//           >
//             <Text
//               style={{
//                 color: dob ? COLORS.text : COLORS.textMuted,
//                 fontSize: 14,
//                 flex: 1,
//               }}
//             >
//               {dob ? toAuDate(dob) : "DD/MM/YYYY"}
//             </Text>
//           </TouchableOpacity>
//           {showDobPicker && (
//             <DateTimePicker
//               value={dob || new Date(2000, 0, 1)}
//               mode="date"
//               maximumDate={new Date()}
//               display={Platform.OS === "ios" ? "spinner" : "default"}
//               themeVariant="dark"
//               onChange={(_, d) => {
//                 if (Platform.OS !== "ios") setShowDobPicker(false);
//                 if (d) {
//                   setDob(d);
//                   markDirty();
//                 }
//               }}
//             />
//           )}
//           {showDobPicker && Platform.OS === "ios" && (
//             <TouchableOpacity
//               style={styles.smallBtn}
//               onPress={() => setShowDobPicker(false)}
//             >
//               <Text style={styles.smallBtnText}>Done</Text>
//             </TouchableOpacity>
//           )}
//           {!!errors.dob && <Text style={styles.error}>{errors.dob}</Text>}
//         </View>
//       )}

//       {staffLike && (
//         <View style={styles.fieldWrap}>
//           <Text style={styles.label}>Gender *</Text>
//           <View style={styles.chipRow}>
//             {GENDERS.map((g) => (
//               <TouchableOpacity
//                 key={g.value}
//                 style={[styles.chip, gender === g.value && styles.chipActive]}
//                 onPress={() => {
//                   setGender(g.value);
//                   markDirty();
//                 }}
//               >
//                 <Text
//                   style={[
//                     styles.chipText,
//                     gender === g.value && styles.chipTextActive,
//                   ]}
//                 >
//                   {g.label}
//                 </Text>
//               </TouchableOpacity>
//             ))}
//           </View>
//           {!!errors.gender && <Text style={styles.error}>{errors.gender}</Text>}
//         </View>
//       )}

//       {isStaffoo && (
//         <>
//           <View style={styles.fieldWrap}>
//             <Text style={styles.label}>Country of Birth *</Text>
//             <TouchableOpacity
//               style={[
//                 styles.input,
//                 styles.selectInput,
//                 !!errors.originCountry && { borderColor: COLORS.danger },
//               ]}
//               activeOpacity={0.8}
//               onPress={() => setShowCountryModal(true)}
//             >
//               <Text
//                 style={{
//                   color: originCountry ? COLORS.text : COLORS.textMuted,
//                   fontSize: 14,
//                   flex: 1,
//                 }}
//               >
//                 {originCountry || "Select Country of Birth"}
//               </Text>
//               <ChevronRight
//                 size={16}
//                 color={COLORS.textMuted}
//                 style={{ transform: [{ rotate: "90deg" }] }}
//               />
//             </TouchableOpacity>
//             {!!errors.originCountry && (
//               <Text style={styles.error}>{errors.originCountry}</Text>
//             )}
//           </View>

//           <View style={styles.fieldWrap}>
//             <Text style={styles.label}>Control Room Licence</Text>
//             <View style={styles.chipRow}>
//               {[
//                 { label: "No", v: false },
//                 { label: "Yes", v: true },
//               ].map((o) => (
//                 <TouchableOpacity
//                   key={o.label}
//                   style={[
//                     styles.chip,
//                     controlRoom === o.v && styles.chipActive,
//                   ]}
//                   onPress={() => {
//                     setControlRoom(o.v);
//                     markDirty();
//                   }}
//                 >
//                   <Text
//                     style={[
//                       styles.chipText,
//                       controlRoom === o.v && styles.chipTextActive,
//                     ]}
//                   >
//                     {o.label}
//                   </Text>
//                 </TouchableOpacity>
//               ))}
//             </View>
//           </View>
//         </>
//       )}

//       {mode === "partner" && (
//         <View style={styles.fieldWrap}>
//           <Text style={styles.label}>States allowed *</Text>
//           <View style={styles.chipRow}>
//             {STATES.map((s) => {
//               const on = statesAllowed.includes(s.key);
//               return (
//                 <TouchableOpacity
//                   key={s.key}
//                   style={[styles.chip, on && styles.chipActive]}
//                   onPress={() => {
//                     setStatesAllowed((prev) =>
//                       prev.includes(s.key)
//                         ? prev.filter((x) => x !== s.key)
//                         : [...prev, s.key],
//                     );
//                     markDirty();
//                   }}
//                 >
//                   <Text style={[styles.chipText, on && styles.chipTextActive]}>
//                     {s.label}
//                   </Text>
//                 </TouchableOpacity>
//               );
//             })}
//           </View>
//           {!!errors.states && <Text style={styles.error}>{errors.states}</Text>}
//         </View>
//       )}

//       <View style={styles.fieldWrap}>
//         <Text style={styles.label}>Address *</Text>
//         <TextInput
//           style={[
//             styles.input,
//             !!errors.address && { borderColor: COLORS.danger },
//           ]}
//           value={address}
//           onChangeText={(t) => {
//             setAddress(t);
//             setCity("");
//             setStateVal("");
//             setCountry("");
//             setCoordinates("");
//             markDirty();
//             fetchPlaces(t);
//           }}
//           placeholder="Start typing the address"
//           placeholderTextColor={COLORS.textMuted}
//           autoCorrect={false}
//         />
//         {predictions.length > 0 && (
//           <View style={styles.listBox}>
//             {predictions.slice(0, 5).map((p: any) => (
//               <TouchableOpacity
//                 key={p.place_id}
//                 style={styles.listRow}
//                 onPress={() => selectPlace(p.description, p.place_id)}
//               >
//                 <Text style={styles.listRowTitle} numberOfLines={2}>
//                   {p.description}
//                 </Text>
//               </TouchableOpacity>
//             ))}
//           </View>
//         )}
//         {!!errors.address && <Text style={styles.error}>{errors.address}</Text>}
//         {!!city && (
//           <Text style={styles.hint}>
//             {[
//               city,
//               STATES.find((x) => x.key === stateVal.toLowerCase())?.label ||
//                 stateVal.toUpperCase(),
//               country,
//             ]
//               .filter(Boolean)
//               .join(", ")}
//           </Text>
//         )}
//       </View>
//     </>
//   );

//   const renderDocuments = () => {
//     if (!userId)
//       return <Text style={styles.hint}>Save Personal Information first.</Text>;

//     // staffoo: the same Documents screen a staff user sees (100-point ID
//     // check, visa / security licence verification) for this staff member
//     if (isStaffoo) {
//       return (
//         <View
//           style={{
//             height: Math.round(Dimensions.get("window").height * 0.68),
//             borderRadius: 14,
//             overflow: "hidden",
//             marginHorizontal: -8,
//           }}
//         >
//           <DocumentsScreen
//             embedded
//             adminUserId={userId}
//             navigation={EMBEDDED_NAVIGATION}
//             onStaffProceed={() => {
//               setNotice(null);
//               setStep("forms");
//             }}
//           />
//         </View>
//       );
//     }

//     if (activeDoc) {
//       const isLicence = mode === "staff";
//       return (
//         <DocUploadPanel
//           doc={activeDoc}
//           userId={userId}
//           requireNumber={isLicence ? true : !!activeDoc.no}
//           requireExpiry={isLicence ? true : !!activeDoc.exp}
//           onCancel={() => setActiveDoc(null)}
//           onSaved={onDocSaved}
//         />
//       );
//     }

//     const rows: DocRow[] = isStaffoo
//       ? staffooDocs
//       : mode === "staff"
//       ? licenceDoc
//         ? [licenceDoc]
//         : []
//       : partnerDocs;

//     if (rows.length === 0) {
//       return (
//         <Text style={styles.hint}>
//           {isStaffoo
//             ? "No documents were found for this staff member yet."
//             : "No documents are required yet. Check the selected states and save Personal Information."}
//         </Text>
//       );
//     }

//     return (
//       <>
//         {mode === "staff" && (
//           <Text style={styles.sectionHint}>
//             Upload the Security Licence. Once it is saved the account is
//             activated.
//           </Text>
//         )}
//         {isStaffoo && (
//           <View
//             style={[
//               styles.statusPill,
//               {
//                 alignSelf: "flex-start",
//                 marginBottom: 12,
//                 backgroundColor: staffooDocsComplete
//                   ? COLORS.successBg
//                   : COLORS.dangerBg,
//               },
//             ]}
//           >
//             <Text
//               style={{
//                 color: staffooDocsComplete ? COLORS.success : COLORS.warning,
//                 fontWeight: "700",
//                 fontSize: 12,
//               }}
//             >
//               {staffooPoints} / 100 Points
//             </Text>
//           </View>
//         )}
//         {rows.map((d, i) => {
//           const done = hasFile(d);
//           return (
//             <View key={`${d.id}-${i}`} style={styles.docRow}>
//               <FileText
//                 size={18}
//                 color={done ? COLORS.success : COLORS.textMuted}
//               />
//               <View style={{ flex: 1, marginHorizontal: 10 }}>
//                 <Text style={styles.docRowTitle} numberOfLines={1}>
//                   {prettyDocName(d.document_name)}
//                 </Text>
//                 <Text
//                   style={[
//                     styles.docRowSub,
//                     { color: done ? COLORS.success : COLORS.warning },
//                   ]}
//                 >
//                   {done ? "Uploaded" : "Missing"}
//                   {isStaffoo && staffDocPoints(d) > 0
//                     ? ` · ${staffDocPoints(d)} points`
//                     : ""}
//                 </Text>
//               </View>
//               <TouchableOpacity
//                 style={styles.smallBtn}
//                 onPress={() => setActiveDoc(d)}
//                 activeOpacity={0.8}
//               >
//                 <Text style={styles.smallBtnText}>
//                   {done ? "Replace" : "Upload"}
//                 </Text>
//               </TouchableOpacity>
//             </View>
//           );
//         })}
//         {mode === "staff" && licenceUploaded && (
//           <View
//             style={[
//               styles.statusPill,
//               {
//                 backgroundColor: isActive ? COLORS.successBg : COLORS.dangerBg,
//               },
//             ]}
//           >
//             <Text
//               style={{
//                 color: isActive ? COLORS.success : COLORS.danger,
//                 fontWeight: "700",
//                 fontSize: 12,
//               }}
//             >
//               {isActive
//                 ? "Account active"
//                 : activating
//                 ? "Activating…"
//                 : "Account inactive"}
//             </Text>
//           </View>
//         )}
//       </>
//     );
//   };

//   const renderForms = () => {
//     if (!userId)
//       return <Text style={styles.hint}>Save Personal Information first.</Text>;
//     return (
//       <View
//         style={{
//           height: Math.round(Dimensions.get("window").height * 0.68),
//           borderRadius: 14,
//           overflow: "hidden",
//           marginHorizontal: -8,
//         }}
//       >
//         <StaffFormsScreen
//           embedded
//           adminUserId={userId}
//           navigation={EMBEDDED_NAVIGATION}
//         />
//       </View>
//     );
//   };

//   const renderRates = () => {
//     if (!userId)
//       return <Text style={styles.hint}>Save Personal Information first.</Text>;
//     if (loadingRates)
//       return (
//         <ActivityIndicator
//           color={COLORS.primary}
//           style={{ marginVertical: 30 }}
//         />
//       );

//     const toggle = (
//       <View style={styles.ratesToggle}>
//         {(["active", "history"] as const).map((t) => {
//           const on = ratesTab === t;
//           return (
//             <TouchableOpacity
//               key={t}
//               style={[styles.ratesToggleBtn, on && styles.ratesToggleBtnOn]}
//               onPress={() => setRatesTab(t)}
//             >
//               <Text
//                 style={[styles.ratesToggleText, on && { color: COLORS.text }]}
//               >
//                 {t === "active" ? "Active Rates" : "Archived History"}
//               </Text>
//             </TouchableOpacity>
//           );
//         })}
//       </View>
//     );

//     if (ratesTab === "history") {
//       return (
//         <>
//           {toggle}
//           {historyList.length === 0 ? (
//             <Text style={styles.hint}>No rate requests yet.</Text>
//           ) : (
//             historyList.map((h, i) => {
//               const isDraft = Number(h.is_submitted) === 0;
//               const st = String(
//                 h.status || (isDraft ? "draft" : "pending"),
//               ).toLowerCase();
//               const color =
//                 st === "approved"
//                   ? COLORS.success
//                   : st === "rejected"
//                   ? COLORS.danger
//                   : isDraft
//                   ? COLORS.textMuted
//                   : COLORS.warning;
//               return (
//                 <View
//                   key={`${h.id ?? i}`}
//                   style={[styles.docPanel, { marginBottom: 12 }]}
//                 >
//                   <View style={styles.rateCardHead}>
//                     <View style={{ flex: 1 }}>
//                       <Text style={styles.docPanelTitle}>
//                         {stateLabel(h.state)}
//                       </Text>
//                       <Text style={styles.rateTime}>
//                         {fmtDate(h.created_at || h.submitted_at)}
//                       </Text>
//                     </View>
//                     <Text style={{ color, fontSize: 12, fontWeight: "800" }}>
//                       {isDraft ? "Draft" : prettyDocName(st)}
//                     </Text>
//                   </View>
//                   <RateTable rate={h} />
//                 </View>
//               );
//             })
//           )}
//         </>
//       );
//     }

//     const missing = statesAllowed.filter(
//       (c) => rateStatusFor(c, ratesList, historyList) === "missing",
//     );
//     const codes = statesAllowed.length
//       ? statesAllowed
//       : ratesList.map((r) => String(r.state || "").toLowerCase());
//     const code = codes.includes(rateState) ? rateState : codes[0];
//     const rate = ratesList.find(
//       (r) => String(r.state || "").toLowerCase() === (code || "").toLowerCase(),
//     );

//     return (
//       <>
//         {toggle}
//         {missing.length > 0 && (
//           <View style={styles.missingBanner}>
//             <Text style={styles.missingTitle}>Rates Missing!</Text>
//             <Text style={styles.missingText}>
//               Rates for {missing.map(stateLabel).join(", ")}{" "}
//               {missing.length > 1 ? "are" : "is"} missing. Rates have not been
//               added yet for these states.
//             </Text>
//           </View>
//         )}

//         {codes.length === 0 ? (
//           <Text style={styles.hint}>No states are assigned yet.</Text>
//         ) : (
//           <>
//             <View style={[styles.chipRow, { marginBottom: 14 }]}>
//               {codes.map((c) => {
//                 const m =
//                   RATE_STATUS_META[rateStatusFor(c, ratesList, historyList)];
//                 const on = c === code;
//                 return (
//                   <TouchableOpacity
//                     key={c}
//                     style={[styles.chip, on && styles.chipActive]}
//                     onPress={() => setRateState(c)}
//                   >
//                     <View
//                       style={{ flexDirection: "row", alignItems: "center" }}
//                     >
//                       <Text
//                         style={[styles.chipText, on && styles.chipTextActive]}
//                       >
//                         {stateLabel(c)}
//                       </Text>
//                       <View
//                         style={[
//                           styles.statusBadge,
//                           { backgroundColor: m.color },
//                         ]}
//                       >
//                         <Text style={styles.statusBadgeText}>{m.label}</Text>
//                       </View>
//                     </View>
//                   </TouchableOpacity>
//                 );
//               })}
//             </View>

//             {rate ? (
//               <View style={styles.docPanel}>
//                 <Text style={[styles.docPanelTitle, { marginBottom: 8 }]}>
//                   Rates for {stateLabel(code)}
//                 </Text>
//                 <RateTable rate={rate} />
//               </View>
//             ) : (
//               <View
//                 style={[
//                   styles.docPanel,
//                   { alignItems: "center", paddingVertical: 26 },
//                 ]}
//               >
//                 <FileText size={30} color={COLORS.textMuted} />
//                 <Text
//                   style={[
//                     styles.docPanelTitle,
//                     { marginTop: 10, marginBottom: 4 },
//                   ]}
//                 >
//                   No Rates Assigned
//                 </Text>
//                 <Text style={styles.hint}>
//                   No active rates have been submitted for {stateLabel(code)}.
//                 </Text>
//               </View>
//             )}
//           </>
//         )}
//       </>
//     );
//   };

//   // footer buttons
//   const AGR_FILE_BASE = `${String(BASE_URL).replace(/\/api\/?$/, "")}/storage`;
//   const AGR_STATUS: Record<string, string> = {
//     pending_signature: "Pending Employee Signature",
//     awaiting_countersignature: "Awaiting Countersignature",
//     fully_executed: "Fully Executed",
//   };
//   const AGR_BADGE: Record<string, { bg: string; fg: string }> = {
//     pending_signature: { bg: "rgba(245,166,35,0.14)", fg: COLORS.warning },
//     awaiting_countersignature: { bg: "rgba(75,158,245,0.16)", fg: "#4B9EF5" },
//     fully_executed: { bg: COLORS.successBg, fg: COLORS.success },
//   };
//   // same status logic as the Employment Agreements page
//   const agrStatusKey = (a: any): string => {
//     const st = String(a?.status || "").toLowerCase();
//     if (st === "fully_executed" || a?.employer_signed_at)
//       return "fully_executed";
//     if (
//       st.includes("counter") ||
//       (a?.employee_signed_at && !a?.employer_signed_at)
//     )
//       return "awaiting_countersignature";
//     if (st === "pending_signature" || st === "" || st === "pending")
//       return "pending_signature";
//     return st;
//   };
//   const agrUrl = (path?: string | null) =>
//     !path
//       ? null
//       : /^https?:\/\//i.test(path)
//       ? path
//       : `${AGR_FILE_BASE}/${String(path).replace(/^\/+/, "")}`;
//   const openAgrUrl = (url: string | null) => {
//     if (!url) {
//       Alert.alert("PDF", "No PDF available.");
//       return;
//     }
//     Linking.openURL(url).catch(() =>
//       Alert.alert("Error", "Could not open this file."),
//     );
//   };
//   const agrDate = (iso?: string | null) => {
//     // use the date part as saved (no timezone shift) -> "19 Nov 2026"
//     const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
//     if (!m) return "";
//     const mon = [
//       "Jan",
//       "Feb",
//       "Mar",
//       "Apr",
//       "May",
//       "Jun",
//       "Jul",
//       "Aug",
//       "Sep",
//       "Oct",
//       "Nov",
//       "Dec",
//     ][Number(m[2]) - 1];
//     return `${Number(m[3])} ${mon} ${m[1]}`;
//   };

//   const renderAgreement = () => (
//     <ScrollView
//       style={styles.body}
//       contentContainerStyle={{ paddingBottom: 24 }}
//       showsVerticalScrollIndicator={false}
//     >
//       {loadingAgreements ? (
//         <ActivityIndicator
//           color={COLORS.primary}
//           style={{ marginVertical: 40 }}
//         />
//       ) : agreements.length === 0 ? (
//         <View style={styles.agrEmpty}>
//           <View style={styles.agrIcon}>
//             <FileText size={22} color={COLORS.lime} />
//           </View>
//           <Text style={styles.agrEmptyTitle}>
//             No Employment Agreement Sent Yet
//           </Text>
//           <Text style={styles.agrEmptyText}>
//             Sending fills in every Schedule 1 field automatically from this
//             staff member's registration data — there's nothing to type here.
//             They'll confirm their Employment Category (default Casual) and
//             Classification Level themselves, right before they sign on their
//             phone.
//           </Text>
//           <TouchableOpacity
//             style={[styles.agrPdfBtn, styles.agrEmptyBtn]}
//             activeOpacity={0.85}
//             disabled={sendingAgreement}
//             onPress={sendAgreement}
//           >
//             {sendingAgreement ? (
//               <ActivityIndicator color="#fff" size="small" />
//             ) : (
//               <>
//                 <Send size={16} color="#fff" />
//                 <Text style={styles.agrPdfBtnText}>
//                   Send Employment Agreement
//                 </Text>
//               </>
//             )}
//           </TouchableOpacity>
//         </View>
//       ) : (
//         agreements.map((a: any) => {
//           const st = agrStatusKey(a);
//           const executed = st === "fully_executed";
//           const badge = AGR_BADGE[st] || AGR_BADGE.pending_signature;
//           const type = a?.employment_type
//             ? String(a.employment_type).charAt(0).toUpperCase() +
//               String(a.employment_type).slice(1)
//             : "";
//           const meta = [
//             type,
//             a?.classification_level ? `Level ${a.classification_level}` : "",
//             a?.commencement_date
//               ? `Commencing ${agrDate(a.commencement_date)}`
//               : "",
//           ]
//             .filter(Boolean)
//             .join(" · ");
//           return (
//             <View key={a?.id} style={{ marginBottom: 18 }}>
//               <View style={styles.agrCard}>
//                 <View style={styles.agrIcon}>
//                   <FileText size={20} color={COLORS.lime} />
//                 </View>
//                 <View style={{ flex: 1 }}>
//                   <Text style={styles.agrNumber} numberOfLines={1}>
//                     {a?.agreement_number}
//                   </Text>
//                   {!!meta && <Text style={styles.agrMeta}>{meta}</Text>}
//                 </View>
//                 <View style={[styles.agrBadge, { backgroundColor: badge.bg }]}>
//                   <Text style={[styles.agrBadgeText, { color: badge.fg }]}>
//                     {AGR_STATUS[st] || st}
//                   </Text>
//                 </View>
//               </View>

//               <TouchableOpacity
//                 style={styles.agrPdfBtn}
//                 activeOpacity={0.85}
//                 onPress={() =>
//                   openAgrUrl(agrUrl(a?.signed_pdf_path || a?.pdf_path))
//                 }
//               >
//                 <FileText size={16} color="#fff" />
//                 <Text style={styles.agrPdfBtnText}>View Agreement PDF</Text>
//               </TouchableOpacity>

//               {(a?.fwis_attached || a?.ceis_attached) && (
//                 <>
//                   <Text style={styles.agrSection}>STATUTORY ATTACHMENTS</Text>
//                   <View style={styles.agrAttachRow}>
//                     {!!a?.fwis_attached && (
//                       <TouchableOpacity
//                         style={styles.agrAttach}
//                         activeOpacity={0.85}
//                         onPress={() => openAgrUrl(agrUrl("statutory/fwis.pdf"))}
//                       >
//                         <FileText size={14} color={COLORS.danger} />
//                         <Text style={styles.agrAttachText}>
//                           Fair Work Information Statement
//                         </Text>
//                       </TouchableOpacity>
//                     )}
//                     {!!a?.ceis_attached && (
//                       <TouchableOpacity
//                         style={styles.agrAttach}
//                         activeOpacity={0.85}
//                         onPress={() => openAgrUrl(agrUrl("statutory/ceis.pdf"))}
//                       >
//                         <FileText size={14} color={COLORS.danger} />
//                         <Text style={styles.agrAttachText}>
//                           Casual Employment Information Statement
//                         </Text>
//                       </TouchableOpacity>
//                     )}
//                   </View>
//                 </>
//               )}

//               {st === "pending_signature" && (
//                 <TouchableOpacity
//                   style={styles.agrOutlineBtn}
//                   activeOpacity={0.85}
//                   disabled={sendingAgreement}
//                   onPress={sendAgreement}
//                 >
//                   {sendingAgreement ? (
//                     <ActivityIndicator color={COLORS.text} size="small" />
//                   ) : (
//                     <>
//                       <Send size={16} color={COLORS.text} />
//                       <Text style={styles.agrOutlineBtnText}>
//                         Resend to Employee
//                       </Text>
//                     </>
//                   )}
//                 </TouchableOpacity>
//               )}

//               {st === "awaiting_countersignature" && (
//                 <TouchableOpacity
//                   style={styles.agrPdfBtn}
//                   activeOpacity={0.85}
//                   onPress={() => setCsTarget(a)}
//                 >
//                   <PenTool size={16} color="#fff" />
//                   <Text style={styles.agrPdfBtnText}>Countersign</Text>
//                 </TouchableOpacity>
//               )}

//               {executed && (
//                 <View style={styles.agrSigned}>
//                   <Check size={14} color={COLORS.success} />
//                   <Text style={styles.agrSignedText}>
//                     Signed by both parties — emailed to employee and admin.
//                   </Text>
//                 </View>
//               )}
//             </View>
//           );
//         })
//       )}
//     </ScrollView>
//   );

//   const renderFooter = () => {
//     if (step === "agreement") {
//       return (
//         <View style={styles.footer}>
//           <View style={{ flex: 1 }} />
//           <TouchableOpacity
//             style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//             onPress={closeAll}
//           >
//             <Text style={styles.btnGhostText}>Close</Text>
//           </TouchableOpacity>
//         </View>
//       );
//     }
//     if (step === "forms") {
//       return (
//         <View style={styles.footer}>
//           <TouchableOpacity
//             style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//             onPress={() => setStep("documents")}
//           >
//             <Text style={styles.btnGhostText}>Back</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[
//               styles.btn,
//               styles.btnPrimary,
//               { flex: 1.4 },
//               activating && styles.btnDisabled,
//             ]}
//             disabled={activating}
//             onPress={finishStaffoo}
//           >
//             {activating ? (
//               <ActivityIndicator color="#fff" size="small" />
//             ) : (
//               <Text style={styles.btnPrimaryText}>Finish</Text>
//             )}
//           </TouchableOpacity>
//         </View>
//       );
//     }
//     if (step === "documents" && isStaffoo) {
//       return (
//         <View style={styles.footer}>
//           <TouchableOpacity
//             style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//             onPress={() => setStep("personal")}
//           >
//             <Text style={styles.btnGhostText}>Back</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[styles.btn, styles.btnGhost, { flex: 1.4 }]}
//             onPress={closeAll}
//           >
//             <Text style={styles.btnGhostText}>Close</Text>
//           </TouchableOpacity>
//         </View>
//       );
//     }
//     if (step === "rates") {
//       return (
//         <View style={styles.footer}>
//           <TouchableOpacity
//             style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//             onPress={() => setStep("documents")}
//           >
//             <Text style={styles.btnGhostText}>Back</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[styles.btn, styles.btnPrimary, { flex: 1.4 }]}
//             onPress={closeAll}
//           >
//             <Text style={styles.btnPrimaryText}>Close</Text>
//           </TouchableOpacity>
//         </View>
//       );
//     }
//     if (step === "documents") {
//       const canFinish =
//         mode === "staff" ? licenceUploaded : partnerDocsComplete;
//       return (
//         <View style={styles.footer}>
//           <TouchableOpacity
//             style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//             onPress={() => setStep("personal")}
//           >
//             <Text style={styles.btnGhostText}>Back</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[
//               styles.btn,
//               styles.btnPrimary,
//               { flex: 1.4 },
//               (!canFinish || activating) && styles.btnDisabled,
//             ]}
//             disabled={!canFinish || activating}
//             onPress={() => {
//               onChanged(
//                 mode === "staff" ? "Staff saved" : "Resource Partner saved",
//               );
//               onClose();
//             }}
//           >
//             <Text style={styles.btnPrimaryText}>
//               {mode === "staff" ? "Done" : "Finish"}
//             </Text>
//           </TouchableOpacity>
//         </View>
//       );
//     }

//     // personal step
//     const goNext = () => {
//       setNotice(null);
//       if (mode === "partner" && partnerDocsComplete) {
//         // nothing left to upload – finish just like the app does
//         onChanged("Resource Partner saved");
//         onClose();
//         return;
//       }
//       setStep("documents");
//     };

//     return (
//       <View style={styles.footer}>
//         <TouchableOpacity
//           style={[styles.btn, styles.btnGhost, { flex: 1 }]}
//           onPress={closeAll}
//         >
//           <Text style={styles.btnGhostText}>
//             {changed ? "Close" : "Cancel"}
//           </Text>
//         </TouchableOpacity>
//         {hasDocsStep && showNext ? (
//           <TouchableOpacity
//             style={[styles.btn, styles.btnPrimary, { flex: 1.4 }]}
//             onPress={goNext}
//           >
//             <Text style={styles.btnPrimaryText}>
//               {mode === "partner" && partnerDocsComplete ? "Finish" : "Next"}
//             </Text>
//             {!(mode === "partner" && partnerDocsComplete) && (
//               <ChevronRight size={16} color="#fff" />
//             )}
//           </TouchableOpacity>
//         ) : (
//           <TouchableOpacity
//             style={[
//               styles.btn,
//               styles.btnPrimary,
//               { flex: 1.4 },
//               saving && styles.btnDisabled,
//             ]}
//             onPress={savePersonal}
//             disabled={saving}
//           >
//             {saving ? (
//               <ActivityIndicator color="#fff" size="small" />
//             ) : (
//               <Text style={styles.btnPrimaryText}>
//                 {staffLike && !isEdit ? "Save & Next" : "Save"}
//               </Text>
//             )}
//           </TouchableOpacity>
//         )}
//       </View>
//     );
//   };

//   return (
//     <Modal
//       visible={visible}
//       transparent
//       animationType="slide"
//       onRequestClose={closeAll}
//     >
//       <View style={styles.overlay}>
//         <KeyboardAvoidingView
//           behavior={Platform.OS === "ios" ? "padding" : undefined}
//           style={styles.sheetWrap}
//         >
//           <View style={styles.sheet}>
//             <View style={styles.header}>
//               <Text style={styles.title}>{title}</Text>
//               <TouchableOpacity onPress={closeAll} style={styles.closeBtn}>
//                 <X size={18} color={COLORS.textSecondary} />
//               </TouchableOpacity>
//             </View>

//             <ScrollView
//               horizontal
//               showsHorizontalScrollIndicator={false}
//               style={{ flexGrow: 0, flexShrink: 0 }}
//               contentContainerStyle={[styles.tabs, { paddingRight: 4 }]}
//             >
//               <TouchableOpacity
//                 style={[styles.tab, step === "personal" && styles.tabActive]}
//                 onPress={() => setStep("personal")}
//               >
//                 <Text
//                   style={[
//                     styles.tabText,
//                     step === "personal" && styles.tabTextActive,
//                   ]}
//                 >
//                   Personal Information
//                 </Text>
//               </TouchableOpacity>
//               {hasDocsStep && (
//                 <TouchableOpacity
//                   style={[
//                     styles.tab,
//                     step === "documents" && styles.tabActive,
//                     !docsTabEnabled && { opacity: 0.4 },
//                   ]}
//                   disabled={!docsTabEnabled}
//                   onPress={() => setStep("documents")}
//                 >
//                   <Text
//                     style={[
//                       styles.tabText,
//                       step === "documents" && styles.tabTextActive,
//                     ]}
//                   >
//                     {docsTabLabel}
//                   </Text>
//                 </TouchableOpacity>
//               )}
//               {hasFormsTab && (
//                 <TouchableOpacity
//                   style={[
//                     styles.tab,
//                     step === "forms" && styles.tabActive,
//                     !formsTabEnabled && { opacity: 0.4 },
//                   ]}
//                   disabled={!formsTabEnabled}
//                   onPress={() => setStep("forms")}
//                 >
//                   <Text
//                     style={[
//                       styles.tabText,
//                       step === "forms" && styles.tabTextActive,
//                     ]}
//                   >
//                     Verification Forms
//                   </Text>
//                 </TouchableOpacity>
//               )}
//               {hasRatesTab && (
//                 <TouchableOpacity
//                   style={[
//                     styles.tab,
//                     step === "rates" && styles.tabActive,
//                     !ratesTabEnabled && { opacity: 0.4 },
//                   ]}
//                   disabled={!ratesTabEnabled}
//                   onPress={() => setStep("rates")}
//                 >
//                   <Text
//                     style={[
//                       styles.tabText,
//                       step === "rates" && styles.tabTextActive,
//                     ]}
//                   >
//                     Rates
//                   </Text>
//                 </TouchableOpacity>
//               )}
//               {hasAgreementTab && (
//                 <TouchableOpacity
//                   style={[styles.tab, step === "agreement" && styles.tabActive]}
//                   onPress={() => setStep("agreement")}
//                 >
//                   <Text
//                     style={[
//                       styles.tabText,
//                       step === "agreement" && styles.tabTextActive,
//                     ]}
//                   >
//                     Employment Agreement
//                   </Text>
//                 </TouchableOpacity>
//               )}
//             </ScrollView>

//             {!!notice && (
//               <View
//                 style={[
//                   styles.notice,
//                   notice.type === "error" && {
//                     backgroundColor: COLORS.dangerBg,
//                     borderColor: COLORS.danger,
//                   },
//                   notice.type === "success" && {
//                     backgroundColor: COLORS.successBg,
//                     borderColor: COLORS.success,
//                   },
//                 ]}
//               >
//                 {notice.type === "success" && (
//                   <Check size={14} color={COLORS.success} />
//                 )}
//                 <Text
//                   style={{
//                     flex: 1,
//                     marginLeft: notice.type === "success" ? 6 : 0,
//                     fontSize: 12,
//                     color:
//                       notice.type === "error"
//                         ? COLORS.danger
//                         : notice.type === "success"
//                         ? COLORS.success
//                         : COLORS.textSecondary,
//                   }}
//                 >
//                   {notice.text}
//                 </Text>
//               </View>
//             )}

//             {loadingProfile ? (
//               <ActivityIndicator
//                 color={COLORS.primary}
//                 style={{ marginVertical: 40 }}
//               />
//             ) : step === "agreement" && hasAgreementTab ? (
//               renderAgreement()
//             ) : step === "forms" ? (
//               <View style={styles.body}>{renderForms()}</View>
//             ) : step === "documents" && isStaffoo ? (
//               <View style={styles.body}>{renderDocuments()}</View>
//             ) : (
//               <ScrollView
//                 style={styles.body}
//                 contentContainerStyle={{ paddingBottom: 24 }}
//                 keyboardShouldPersistTaps="handled"
//                 showsVerticalScrollIndicator={false}
//               >
//                 {step === "personal"
//                   ? renderPersonal()
//                   : step === "rates"
//                   ? renderRates()
//                   : renderDocuments()}
//               </ScrollView>
//             )}

//             {renderFooter()}

//             {/* Countersign (same dialog as the Employment Agreements page) */}
//             {!!csTarget && (
//               <CountersignModal
//                 agreement={csTarget}
//                 submitting={countersigning}
//                 onClose={() => setCsTarget(null)}
//                 onSubmit={submitCountersign}
//               />
//             )}

//             {/* Visa status picker (staffoo) */}
//             <Modal
//               visible={showVisaModal}
//               transparent
//               animationType="fade"
//               onRequestClose={() => setShowVisaModal(false)}
//             >
//               <TouchableOpacity
//                 style={styles.pickOverlay}
//                 activeOpacity={1}
//                 onPress={() => setShowVisaModal(false)}
//               >
//                 <View style={styles.pickCard}>
//                   <Text style={styles.pickTitle}>Select Visa Status</Text>
//                   {VISA_OPTIONS.map((v) => (
//                     <TouchableOpacity
//                       key={v.value}
//                       style={styles.pickRow}
//                       onPress={() => {
//                         setVisaStatus(v.value);
//                         setShowVisaModal(false);
//                         markDirty();
//                       }}
//                     >
//                       <Text
//                         style={[
//                           styles.pickText,
//                           v.value === visaStatus && {
//                             color: COLORS.lime,
//                             fontWeight: "700",
//                           },
//                         ]}
//                       >
//                         {v.label}
//                       </Text>
//                       {v.value === visaStatus && (
//                         <Check size={16} color={COLORS.lime} />
//                       )}
//                     </TouchableOpacity>
//                   ))}
//                 </View>
//               </TouchableOpacity>
//             </Modal>

//             {/* Country of birth picker (staffoo) */}
//             <Modal
//               visible={showCountryModal}
//               transparent
//               animationType="fade"
//               onRequestClose={() => setShowCountryModal(false)}
//             >
//               <View style={styles.pickOverlay}>
//                 <View style={[styles.pickCard, { maxHeight: "75%" }]}>
//                   <Text style={styles.pickTitle}>Country of Birth</Text>
//                   <TextInput
//                     style={[styles.input, { marginBottom: 8 }]}
//                     value={countrySearch}
//                     onChangeText={setCountrySearch}
//                     placeholder="Search country..."
//                     placeholderTextColor={COLORS.textMuted}
//                     autoCorrect={false}
//                   />
//                   <FlatList
//                     data={STATIC_COUNTRIES.filter((c) =>
//                       c.name
//                         .toLowerCase()
//                         .includes(countrySearch.toLowerCase()),
//                     )}
//                     keyExtractor={(item) => item.code}
//                     keyboardShouldPersistTaps="handled"
//                     renderItem={({ item }) => {
//                       const on = originCountry === item.name;
//                       return (
//                         <TouchableOpacity
//                           style={styles.pickRow}
//                           onPress={() => {
//                             setOriginCountry(item.name);
//                             setShowCountryModal(false);
//                             setCountrySearch("");
//                             markDirty();
//                           }}
//                         >
//                           <Text
//                             style={[
//                               styles.pickText,
//                               on && { color: COLORS.lime, fontWeight: "700" },
//                             ]}
//                           >
//                             {item.name}
//                           </Text>
//                           {on && <Check size={16} color={COLORS.lime} />}
//                         </TouchableOpacity>
//                       );
//                     }}
//                   />
//                   <TouchableOpacity
//                     style={[styles.btn, styles.btnGhost, { marginTop: 8 }]}
//                     onPress={() => {
//                       setShowCountryModal(false);
//                       setCountrySearch("");
//                     }}
//                   >
//                     <Text style={styles.btnGhostText}>Cancel</Text>
//                   </TouchableOpacity>
//                 </View>
//               </View>
//             </Modal>
//           </View>
//         </KeyboardAvoidingView>
//         {/* toasts from the embedded Verification Forms show above the modal */}
//         {(step === "forms" ||
//           step === "agreement" ||
//           (step === "documents" && isStaffoo)) && <Toast />}
//       </View>
//     </Modal>
//   );
// }

// const styles = StyleSheet.create({
//   overlay: {
//     flex: 1,
//     backgroundColor: "rgba(0,0,0,0.7)",
//     justifyContent: "flex-end",
//   },

//   title: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
//   closeBtn: {
//     width: 34,
//     height: 34,
//     borderRadius: 17,
//     alignItems: "center",
//     justifyContent: "center",
//     backgroundColor: "rgba(255,255,255,0.06)",
//   },

//   tab: {
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 10,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     backgroundColor: COLORS.card,
//   },
//   tabActive: {
//     backgroundColor: COLORS.primaryGlow,
//     borderColor: COLORS.primaryBorder,
//   },
//   tabText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
//   tabTextActive: { color: COLORS.text },
//   notice: {
//     flexDirection: "row",
//     alignItems: "center",
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 10,
//     padding: 10,
//     marginBottom: 10,
//     backgroundColor: COLORS.card,
//   },
//   body: { flexGrow: 0 },
//   selectInput: { flexDirection: "row", alignItems: "center" },
//   pickOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(0,0,0,0.7)",
//     justifyContent: "center",
//     padding: 20,
//   },
//   pickCard: {
//     backgroundColor: COLORS.card,
//     borderRadius: 16,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     padding: 16,
//   },
//   pickTitle: {
//     color: COLORS.text,
//     fontSize: 16,
//     fontWeight: "800",
//     marginBottom: 10,
//   },
//   pickRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     paddingVertical: 12,
//     borderBottomWidth: 1,
//     borderBottomColor: COLORS.cardBorder,
//   },
//   pickText: { color: COLORS.textSecondary, fontSize: 14 },
//   fieldWrap: { marginBottom: 14 },
//   label: {
//     color: COLORS.textSecondary,
//     fontSize: 12,
//     fontWeight: "700",
//     marginBottom: 6,
//   },
//   input: {
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 10,
//     paddingHorizontal: 12,
//     paddingVertical: Platform.OS === "ios" ? 12 : 9,
//     color: COLORS.text,
//     fontSize: 14,
//     justifyContent: "center",
//   },
//   inputDisabled: { opacity: 0.55 },
//   hint: { color: COLORS.textMuted, fontSize: 11, marginTop: 6 },
//   sectionHint: {
//     color: COLORS.textSecondary,
//     fontSize: 12,
//     marginBottom: 12,
//     lineHeight: 18,
//   },
//   error: { color: COLORS.danger, fontSize: 11, marginTop: 6 },
//   chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
//   chip: {
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 999,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     backgroundColor: COLORS.card,
//   },
//   chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
//   chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
//   chipTextActive: { color: "#fff" },
//   listBox: {
//     marginTop: 6,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 10,
//     overflow: "hidden",
//   },
//   listRow: {
//     paddingHorizontal: 12,
//     paddingVertical: 10,
//     borderBottomWidth: 1,
//     borderBottomColor: COLORS.cardBorder,
//   },
//   listRowTitle: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
//   listRowSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
//   partnerChosen: { flexDirection: "row", alignItems: "center" },

//   docRowTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
//   docRowSub: { fontSize: 11, marginTop: 2, fontWeight: "600" },
//   smallBtn: {
//     alignSelf: "flex-start",
//     paddingHorizontal: 12,
//     paddingVertical: 7,
//     borderRadius: 8,
//     backgroundColor: COLORS.primaryGlow,
//     borderWidth: 1,
//     borderColor: COLORS.primaryBorder,
//     marginTop: 4,
//   },
//   smallBtnText: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
//   statusPill: {
//     alignSelf: "flex-start",
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     borderRadius: 999,
//     marginTop: 4,
//   },

//   uploadBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 8,
//     borderWidth: 1,
//     borderStyle: "dashed",
//     borderColor: COLORS.primaryBorder,
//     borderRadius: 10,
//     padding: 12,
//     marginBottom: 14,
//   },
//   uploadBtnText: { color: COLORS.textSecondary, fontSize: 12, flex: 1 },
//   rowGap: { flexDirection: "row", gap: 10, marginTop: 6 },
//   footer: {
//     flexDirection: "row",
//     gap: 10,
//     paddingTop: 12,
//     paddingBottom: Platform.OS === "ios" ? 26 : 16,
//     borderTopWidth: 1,
//     borderTopColor: COLORS.cardBorder,
//   },
//   btn: {
//     height: 48,
//     borderRadius: 12,
//     alignItems: "center",
//     justifyContent: "center",
//     flexDirection: "row",
//     gap: 6,
//   },
//   btnPrimary: { backgroundColor: COLORS.primary },
//   btnPrimaryText: { color: "#fff", fontSize: 14, fontWeight: "800" },
//   btnGhost: {
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   btnGhostText: {
//     color: COLORS.textSecondary,
//     fontSize: 14,
//     fontWeight: "700",
//   },
//   btnDisabled: { opacity: 0.45 },
//   agrCard: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 12,
//     padding: 14,
//     borderRadius: 16,
//     borderWidth: 1,
//     borderColor: COLORS.primaryBorder,
//     backgroundColor: COLORS.card,
//   },
//   agrIcon: {
//     width: 42,
//     height: 42,
//     borderRadius: 12,
//     alignItems: "center",
//     justifyContent: "center",
//     backgroundColor: COLORS.primaryGlow,
//   },
//   agrNumber: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
//   agrMeta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
//   agrBadge: {
//     paddingHorizontal: 10,
//     paddingVertical: 5,
//     borderRadius: 14,
//     backgroundColor: COLORS.successBg,
//   },
//   agrBadgeText: { color: COLORS.success, fontSize: 11, fontWeight: "800" },
//   agrPdfBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 8,
//     marginTop: 14,
//     height: 46,
//     borderRadius: 14,
//     backgroundColor: COLORS.primary,
//   },
//   agrPdfBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
//   agrSection: {
//     color: COLORS.textMuted,
//     fontSize: 11,
//     fontWeight: "800",
//     letterSpacing: 0.6,
//     marginTop: 18,
//     marginBottom: 8,
//   },
//   agrEmpty: {
//     alignItems: "center",
//     padding: 20,
//     borderRadius: 16,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     backgroundColor: COLORS.card,
//   },
//   agrEmptyTitle: {
//     color: COLORS.text,
//     fontSize: 16,
//     fontWeight: "800",
//     marginTop: 12,
//     textAlign: "center",
//   },
//   agrEmptyText: {
//     color: COLORS.textSecondary,
//     fontSize: 12,
//     lineHeight: 18,
//     textAlign: "center",
//     marginTop: 8,
//   },
//   agrEmptyBtn: { alignSelf: "stretch" },
//   agrOutlineBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 8,
//     marginTop: 14,
//     height: 46,
//     borderRadius: 14,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     backgroundColor: COLORS.card,
//   },
//   agrOutlineBtnText: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
//   agrAttachRow: { gap: 8 },
//   agrAttach: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 8,
//     paddingHorizontal: 12,
//     paddingVertical: 11,
//     borderRadius: 12,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     backgroundColor: COLORS.card,
//   },
//   agrAttachText: {
//     color: COLORS.text,
//     fontSize: 13,
//     fontWeight: "700",
//     flexShrink: 1,
//   },
//   agrSigned: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     marginTop: 16,
//   },
//   agrSignedText: {
//     color: COLORS.success,
//     fontSize: 12,
//     fontWeight: "700",
//     flexShrink: 1,
//   },
//   ratesToggle: {
//     flexDirection: "row",
//     alignSelf: "flex-start",
//     padding: 3,
//     borderRadius: 12,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     marginBottom: 14,
//   },
//   ratesToggleBtn: {
//     paddingHorizontal: 12,
//     paddingVertical: 7,
//     borderRadius: 9,
//   },
//   ratesToggleBtnOn: { backgroundColor: COLORS.primaryGlow },
//   ratesToggleText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
//   missingBanner: {
//     backgroundColor: "rgba(245,166,35,0.12)",
//     borderWidth: 1,
//     borderColor: "rgba(245,166,35,0.35)",
//     borderRadius: 12,
//     padding: 12,
//     marginBottom: 14,
//   },
//   missingTitle: { color: COLORS.warning, fontSize: 13, fontWeight: "800" },
//   missingText: {
//     color: COLORS.textSecondary,
//     fontSize: 12,
//     marginTop: 3,
//     lineHeight: 18,
//   },
//   statusBadge: {
//     marginLeft: 8,
//     paddingHorizontal: 7,
//     paddingVertical: 2,
//     borderRadius: 999,
//   },
//   statusBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
//   rateCardHead: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
//   rateRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     paddingVertical: 10,
//     borderBottomWidth: 1,
//     borderBottomColor: COLORS.cardBorder,
//   },
//   rateLabel: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
//   rateTime: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
//   rateCol: { flex: 1, alignItems: "flex-end" },
//   rateColHead: {
//     color: COLORS.textMuted,
//     fontSize: 9,
//     fontWeight: "700",
//     letterSpacing: 0.5,
//   },
//   rateVal: {
//     color: COLORS.text,
//     fontSize: 14,
//     fontWeight: "800",
//     marginTop: 2,
//   },
//   sheetWrap: { width: "100%", maxHeight: "96%" },
//   sheet: {
//     backgroundColor: COLORS.surface,
//     borderTopLeftRadius: 22,
//     borderTopRightRadius: 22,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     paddingHorizontal: 16,
//     paddingTop: 10,
//     maxHeight: "100%",
//   },
//   header: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     marginBottom: 8,
//   },
//   tabs: { flexDirection: "row", gap: 8, marginBottom: 8 },

//   docRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 12,
//     padding: 10,
//     marginBottom: 8,
//   },

//   docPanel: {
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 12,
//     padding: 10,
//   },
//   docPanelTitle: {
//     color: COLORS.text,
//     fontSize: 15,
//     fontWeight: "800",
//     marginBottom: 8,
//   },
// });

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  Dimensions,
  FlatList,
  Linking,
  Alert,
} from "react-native";
import {
  X,
  Send,
  PenTool,
  ChevronRight,
  Check,
  FileText,
  CloudUpload,
  CheckCircle2,
  Building2,
  MapPin,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
} from "lucide-react-native";
import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
import RNFS from "react-native-fs";
import {
  extractDocumentText,
  findDatesInText,
  normalizeForMatch,
  textContainsDocumentNumber,
  textHasAnyDate,
  toDateKey,
} from "./utils/documentOcr";
import {
  evaluateDocumentText,
  resolveDocumentTypeKey,
} from "./utils/documentValidationRules";
import DateTimePicker from "@react-native-community/datetimepicker";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CountersignModal } from "./EmploymentAgreementsScreen";
import { STATIC_COUNTRIES } from "../utils/staticCountries";
import StaffFormsScreen from "./StaffFormsScreen";
import DocumentsScreen from "./DocumentsScreen";
import {
  BASE_URL,
  getAuthToken,
  getUserProfile,
  registerUser,
  uploadFile,
} from "../services/authApi";

// ─────────────────────────────────────────────────────────────────────────────
// Admin → User Management → Add / Edit
//   client   : Personal Information only (always opens, even if already active)
//   partner  : Personal Information (save) → Next (state-aware) → Documents
//              + a read-only Rates tab (Active Rates / Archived History), like
//              the admin portal – the admin views rates, the partner applies them
//   staff    : Personal Information → Security Licence upload → auto-activate
//              (Resource Partner staff – picked under a Resource Partner)
//   staffoo  : Staffoo staff (admin Staff tab) – the same three tabs a staff
//              user sees: Personal Information → Documents → Verification Forms
// ─────────────────────────────────────────────────────────────────────────────

export type FormMode = "client" | "partner" | "staff" | "staffoo";

type Props = {
  visible: boolean;
  mode: FormMode;
  /** Existing record (edit). null / undefined = create a new one. */
  user?: any | null;
  onClose: () => void;
  /** Called after anything was saved so the list can refresh. */
  onChanged: (message?: string) => void;
};

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.10)",
  primary: "#087F72",
  primaryGlow: "rgba(8,127,114,0.22)",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  successBg: "rgba(52,200,138,0.14)",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  warning: "#F5A623",
};

const GOOGLE_API_KEY = "AIzaSyCS-DB39Kk-Z25C5GWymVGshXIALbjXPGY";

const STATES: { key: string; label: string }[] = [
  { key: "vic", label: "Victoria" },
  { key: "nsw", label: "New South Wales" },
  { key: "qld", label: "Queensland" },
  { key: "wa", label: "Western Australia" },
  { key: "sa", label: "South Australia" },
  { key: "tas", label: "Tasmania" },
  { key: "act", label: "ACT" },
  { key: "nt", label: "Northern Territory" },
];

// same mapping ProfileScreen uses to decide if a Resource Partner's state
// documents are complete
const STATE_TO_CATEGORY: Record<string, string> = {
  vic: "contractor_document",
  nsw: "nsw_document",
  qld: "qld_document",
  tas: "tas_document",
  wa: "wa_document",
  sa: "sa_document",
  act: "act_document",
  nt: "nt_document",
};

const GENDERS = [
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
  { label: "Prefer not to say", value: "other" },
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/jpg",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const AU_PHONE_RE = /^(?:\+?61|0)[2-478](?:[ -]?[0-9]){8}$/;
// No password is asked in the admin form. A random one that satisfies the
// app's rule (8+ chars, a letter, a special character) is generated for the
// account; the user sets their own through "Forgot password".
const generatePassword = () => {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 14; i++)
    out += chars[Math.floor(Math.random() * chars.length)];
  return `${out}@#`;
};

// StaffFormsScreen is embedded in the modal – it has no stack to navigate in
const EMBEDDED_NAVIGATION = {
  addListener: () => () => {},
  goBack: () => {},
  navigate: () => {},
  dispatch: () => {},
};

const TITLES: Record<FormMode, string> = {
  client: "Client",
  partner: "Resource Partner",
  staff: "Resource Partner Staff",
  staffoo: "Staff",
};

// Staffoo staff are staff whose parent is the Staffoo account itself
// (profile.user_id === 1 – same rule ProfileSetupScreen / DocumentsScreen use)
const STAFFOO_PARENT_ID = 1; // same as STAFFOO_OWNER_ID in WFMStaffScreen

const VISA_OPTIONS = [
  { label: "Student Visa", value: "student_visa" },
  { label: "Bridging Visa", value: "bridging_visa" },
  { label: "Citizen", value: "citizen" },
  { label: "Permanent Residence", value: "permanent_residence" },
  { label: "Visa Subclass 485", value: "visa_485" },
];

// Same 100-point ID check DocumentsScreen uses for staff
const STAFF_DOCUMENT_POINTS: Record<string, number> = {
  passport: 70,
  citizen_ship: 70,
  medicare: 25,
  birth_certificate: 25,
  security_license: 40,
  driver_license_front: 70,
  driver_license_back: 0,
  working_with_children: 0,
  first_aid: 0,
  cpr: 0,
  visa: 0,
};
const staffDocPoints = (d: any) =>
  STAFF_DOCUMENT_POINTS[
    String(d?.document_type || "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "_")
  ] ?? 0;

// ─── helpers ────────────────────────────────────────────────────────────────

const norm = (s?: string | null) =>
  String(s || "")
    .toLowerCase()
    .replace(/[\s_]+/g, " ")
    .trim();

const prettyDocName = (s?: string | null) =>
  String(s || "Document")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const hasFile = (d: any) => !!(d?.file && String(d.file).trim().length > 0);

/**
 * The 3 documents every Resource Partner shares across all states
 * (same rule DocumentsScreen uses for contractors).
 */
const commonDocKey = (name?: string | null): string | null => {
  const key = norm(name);
  if (key.includes("public liability")) return "public_liability";
  if (key.includes("asic")) return "asic_report";
  if (key.includes("security") && key.includes("member"))
    return "security_membership";
  return null;
};

const COMMON_DOC_ORDER = [
  "public_liability",
  "asic_report",
  "security_membership",
];

const isSecurityLicenceDoc = (d: any) => {
  const n = norm(d?.document_name || d?.document_type);
  return n.includes("security licen");
};

const parseStates = (raw: unknown): string[] => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((s) => String(s).toLowerCase().trim());
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed))
        return parsed.map((s) => String(s).toLowerCase().trim());
    } catch {
      return raw
        .split(",")
        .map((s) => s.toLowerCase().trim())
        .filter(Boolean);
    }
  }
  return [];
};

/** Mirrors ProfileScreen.hasCompletedStateDocuments, but for any user */
const stateDocsComplete = (allowed: string[], docs: any[]): boolean => {
  if (allowed.length === 0) return false;
  for (const code of allowed) {
    const category = STATE_TO_CATEGORY[code];
    if (!category) return false;
    const forCategory = docs.filter(
      (d) => norm(d.document_category) === norm(category),
    );
    if (forCategory.length === 0) return false;
    if (!forCategory.every(hasFile)) return false;
  }
  return true;
};

const extractAddressComponents = (components: any[]) => {
  let city = "";
  let state = "";
  let country = "";
  components.forEach((c: any) => {
    const types: string[] = c.types || [];
    if (
      types.includes("locality") ||
      types.includes("postal_town") ||
      types.includes("sublocality_level_1")
    ) {
      if (!city) city = c.long_name;
    }
    if (types.includes("administrative_area_level_1"))
      state = String(c.short_name || "").toLowerCase();
    if (types.includes("country")) country = c.long_name;
  });
  return { city, state, country };
};

const toApiDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const toAuDate = (d: Date | null) =>
  d
    ? `${String(d.getDate()).padStart(2, "0")}/${String(
        d.getMonth() + 1,
      ).padStart(2, "0")}/${d.getFullYear()}`
    : "";

const parseApiDate = (s?: string | null): Date | null => {
  if (!s) return null;
  const d = new Date(String(s).slice(0, 10));
  return Number.isNaN(d.getTime()) ? null : d;
};

const authHeaders = async (json = true) => {
  const token = await getAuthToken();
  const h: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
  if (json) h["Content-Type"] = "application/json";
  return h;
};

const pickList = (json: any): any[] => {
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.data?.data)) return json.data.data;
  if (Array.isArray(json?.guards)) return json.guards;
  return [];
};

// ─── rates (read-only; same APIs the contractor's My Rates screen reads) ────

type RateStatus = "active" | "pending" | "draft" | "rejected" | "missing";

const RATE_ROWS: { label: string; time: string; metro: string; reg: string }[] =
  [
    {
      label: "Mon–Fri Day",
      time: "06:00–18:00",
      metro: "def_metro_mon_to_fri_day_rate",
      reg: "def_reg_mon_to_fri_day_rate",
    },
    {
      label: "Mon–Fri Night",
      time: "18:00–06:00",
      metro: "def_metro_mon_to_fri_night_rate",
      reg: "def_reg_mon_to_fri_night_rate",
    },
    {
      label: "Saturday",
      time: "",
      metro: "def_metro_sat_day_rate",
      reg: "def_reg_sat_day_rate",
    },
    {
      label: "Sunday",
      time: "",
      metro: "def_metro_sun_day_rate",
      reg: "def_reg_sun_day_rate",
    },
    {
      label: "Public Holiday",
      time: "",
      metro: "def_metro_pub_holi_day_rate",
      reg: "def_reg_pub_holi_day_rate",
    },
  ];

const RATE_STATUS_META: Record<RateStatus, { label: string; color: string }> = {
  missing: { label: "Missing", color: COLORS.danger },
  draft: { label: "Draft", color: COLORS.textMuted },
  pending: { label: "Pending", color: COLORS.warning },
  rejected: { label: "Rejected", color: COLORS.danger },
  active: { label: "Active", color: COLORS.success },
};

const rateStatusFor = (
  code: string,
  active: any[],
  hist: any[],
): RateStatus => {
  const c = code.toLowerCase();
  if (active.find((r) => String(r.state || "").toLowerCase() === c))
    return "active";
  const latest = hist.find((r) => String(r.state || "").toLowerCase() === c);
  if (!latest) return "missing";
  if (Number(latest.is_submitted) === 0) return "draft";
  return String(latest.status || "pending").toLowerCase() === "rejected"
    ? "rejected"
    : "pending";
};

const stateLabel = (code: string) =>
  STATES.find((x) => x.key === String(code).toLowerCase())?.label ||
  String(code).toUpperCase();

const money = (v: any) => {
  if (v === undefined || v === null || v === "") return "—";
  const n = parseFloat(String(v));
  return Number.isNaN(n) ? "—" : `$${n.toFixed(2)}`;
};

const fmtDate = (v: any) => {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleDateString("en-AU", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const RateTable = ({ rate }: { rate: any }) => (
  <View>
    {RATE_ROWS.map((row, i) => (
      <View
        key={row.label}
        style={[
          styles.rateRow,
          i === RATE_ROWS.length - 1 && { borderBottomWidth: 0 },
        ]}
      >
        <View style={{ flex: 1.2 }}>
          <Text style={styles.rateLabel}>{row.label}</Text>
          {!!row.time && <Text style={styles.rateTime}>{row.time}</Text>}
        </View>
        <View style={styles.rateCol}>
          <Text style={styles.rateColHead}>METRO</Text>
          <Text style={[styles.rateVal, { color: COLORS.lime }]}>
            {money(rate?.[row.metro])}
          </Text>
        </View>
        <View style={styles.rateCol}>
          <Text style={styles.rateColHead}>REGIONAL</Text>
          <Text style={styles.rateVal}>{money(rate?.[row.reg])}</Text>
        </View>
      </View>
    ))}
  </View>
);

// ─── small UI pieces ────────────────────────────────────────────────────────

const Field = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  secureTextEntry,
  editable = true,
  error,
  hint,
  maxLength,
  autoCapitalize = "none",
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: any;
  secureTextEntry?: boolean;
  editable?: boolean;
  error?: string;
  hint?: string;
  maxLength?: number;
  autoCapitalize?: "none" | "words" | "sentences";
}) => (
  <View style={styles.fieldWrap}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      style={[
        styles.input,
        !editable && styles.inputDisabled,
        !!error && { borderColor: COLORS.danger },
      ]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={COLORS.textMuted}
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
      editable={editable}
      autoCorrect={false}
      autoCapitalize={autoCapitalize}
      maxLength={maxLength}
    />
    {!!hint && !error && <Text style={styles.hint}>{hint}</Text>}
    {!!error && <Text style={styles.error}>{error}</Text>}
  </View>
);

// ─── document upload panel (used for partner documents + staff licence) ─────

type DocRow = {
  id: number;
  document_name: string;
  document_type?: string;
  document_category: string;
  document_no?: string;
  document_expiry?: string;
  file?: string;
  exp?: boolean;
  no?: boolean;
};

// ─── document number / expiry ↔ uploaded file check ─────────────────────────
// Same restrictions as the Documents screen (contractor) and Verification
// Forms (staff): the uploaded photo / PDF is read (OCR) and must be the right
// kind of document, contain the typed number and show the chosen expiry date.

const OCR_TIMEOUT_MS = 60000;
const UNREADABLE_MSG =
  "We could not read the uploaded file. Please upload a clearer photo or PDF.";

/** Reads all text inside a local photo / PDF. Returns null when unreadable. */
const readFileText = async (
  uri: string,
  type?: string | null,
): Promise<string | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race<string>([
      extractDocumentText(uri, type),
      new Promise<string>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), OCR_TIMEOUT_MS);
      }),
    ]);
  } catch (e) {
    console.log("ADMIN DOC OCR FAILED:", e);
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

/**
 * OCR sometimes misreads ONE character of a long number (bold digits inside a
 * box, thin print…). Numbers of 8+ characters therefore also match when the
 * scanned text has the same number with a single wrong / missing / extra
 * character. Set to 0 for a strict exact match.
 */
const MAX_NUMBER_TYPOS = 1;
const MIN_LEN_FOR_TYPOS = 8;

/** true when a and b differ by at most one substitution / insertion / deletion */
const withinOneEdit = (a: string, b: string): boolean => {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};

const fuzzyContains = (text: string, number: string): boolean => {
  const needle = normalizeForMatch(number);
  if (MAX_NUMBER_TYPOS < 1 || needle.length < MIN_LEN_FOR_TYPOS) return false;
  const hay = normalizeForMatch(text);
  for (const len of [needle.length - 1, needle.length, needle.length + 1]) {
    for (let k = 0; k + len <= hay.length; k++) {
      if (withinOneEdit(needle, hay.slice(k, k + len))) return true;
    }
  }
  return false;
};

/** Accepts the number, or its digits without a leading prefix ("VIC 123456"). */
const numberFoundInText = (text: string, number: string): boolean => {
  if (textContainsDocumentNumber(text, number)) return true;
  const withoutPrefix = number.trim().replace(/^[A-Za-z]{1,3}[\s-]*/, "");
  if (
    normalizeForMatch(withoutPrefix).length >= 5 &&
    textContainsDocumentNumber(text, withoutPrefix)
  )
    return true;
  return fuzzyContains(text, number);
};

/** Downloads an already saved file and reads its text (null = failed). */
const readSavedFileText = async (stored: string): Promise<string | null> => {
  const origin = String(BASE_URL).replace(/\/api\/?$/, "");
  const url = stored.startsWith("http")
    ? stored
    : `${origin}/staff_documents/${stored}`;
  const ext = (stored.split("?")[0].split(".").pop() || "jpg")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (ext === "doc" || ext === "docx") return null;
  const localPath = `${RNFS.CachesDirectoryPath}/admindoc_${Date.now()}.${ext}`;
  try {
    await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
    return await readFileText(
      `file://${localPath}`,
      ext === "pdf" ? "application/pdf" : `image/${ext}`,
    );
  } catch (e) {
    console.log("ADMIN DOC DOWNLOAD FAILED:", e);
    return null;
  } finally {
    RNFS.unlink(localPath).catch(() => {});
  }
};

/**
 * Compares the file's text with the selected document. Returns an error
 * message, or null when it matches. Empty number / expiry are skipped.
 */
const checkDocAgainstText = (
  text: string,
  doc: DocRow,
  number: string,
  expiry: Date | null,
): string | null => {
  if (!text.trim()) return UNREADABLE_MSG;

  const label = prettyDocName(doc.document_name);
  const typeKey = resolveDocumentTypeKey(
    doc.document_type || doc.document_name,
    doc.document_name,
  );

  // WWCC: file content / number / expiry are not checked (same as the app)
  if (typeKey === "working_with_children") return null;

  if (typeKey) {
    const result = evaluateDocumentText(
      text,
      typeKey,
      doc.document_category || "",
      doc.document_name,
    );
    if (!result.isValid) {
      return (
        result.error ||
        `This file does not look like a valid ${label}. Please upload the correct file.`
      );
    }
  }

  // the back of a driver licence carries neither the number nor the expiry
  if (typeKey === "driver_license_back") return null;

  if (number && !numberFoundInText(text, number)) {
    console.log("ADMIN DOC OCR TEXT (number mismatch):", number, "→", text);
    return `The ${label} number "${number}" does not match the number found in the uploaded file. Please correct the number or upload the correct file.`;
  }

  if (expiry) {
    if (!textHasAnyDate(text)) {
      return `We could not find any date in the uploaded ${label} file. Please upload the correct file.`;
    }
    if (!findDatesInText(text).has(toDateKey(expiry))) {
      return `The expiry date ${toAuDate(
        expiry,
      )} does not match any date found in the uploaded ${label} file. Please correct the expiry date or upload the correct file.`;
    }
  }
  return null;
};

function DocUploadPanel({
  doc,
  userId,
  requireNumber,
  requireExpiry,
  onCancel,
  onSaved,
  copyTo,
}: {
  doc: DocRow;
  userId: number;
  requireNumber: boolean;
  requireExpiry: boolean;
  onCancel: () => void;
  onSaved: () => void | Promise<void>;
  /** Same common document of the other states – receives a copy on save */
  copyTo?: DocRow[];
}) {
  const [file, setFile] = useState<any>(null);
  const [uploadedName, setUploadedName] = useState<string>(
    doc.file ? String(doc.file).split("/").pop() || "" : "",
  );
  const [docNo, setDocNo] = useState(doc.document_no || "");
  const [expiry, setExpiry] = useState<Date | null>(
    parseApiDate(doc.document_expiry),
  );
  const [showPicker, setShowPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState("");
  // text read from the file + the number / expiry it was last verified with
  const fileTextRef = useRef<string | null>(null);
  const verifiedRef = useRef<string>("");
  // local copy of the file picked in this session (read again at Save if the
  // text could not be read right after picking)
  const localFileRef = useRef<{ uri: string; type: string } | null>(null);
  const originalRef = useRef({
    no: (doc.document_no || "").trim(),
    exp: parseApiDate(doc.document_expiry)
      ? toDateKey(parseApiDate(doc.document_expiry) as Date)
      : "",
  });
  const makeSig = (no: string, exp: Date | null) =>
    `${normalizeForMatch(no)}|${exp ? toDateKey(exp) : ""}`;

  const pickFile = async () => {
    try {
      // PDF or photo only – the content is read to check number / expiry
      const result = await pick({
        allowMultiSelection: false,
        type: [types.pdf, types.images],
      });
      const f = result?.[0];
      if (!f) return;

      if (f.size && f.size > MAX_FILE_SIZE) {
        setErr("File too large (max 5MB).");
        return;
      }
      const fileName = f.name ?? `upload_${Date.now()}`;
      const lower = fileName.toLowerCase();
      const mimeType =
        f.type ||
        (lower.endsWith(".pdf")
          ? "application/pdf"
          : lower.endsWith(".png")
          ? "image/png"
          : "image/jpeg");
      if (!ALLOWED_FILE_TYPES.includes(mimeType)) {
        setErr("Unsupported file type. Please upload a PDF or photo.");
        return;
      }

      setErr("");
      setUploading(true);

      // copy into app storage so OCR / PDF rendering / upload can read it
      let localUri = f.uri;
      try {
        const [copy] = await keepLocalCopy({
          files: [{ uri: f.uri, fileName }],
          destination: "cachesDirectory",
        });
        if (copy.status === "success") localUri = copy.localUri;
      } catch (copyErr) {
        console.log("keepLocalCopy failed:", copyErr);
      }

      // The file is always uploaded first – the number / expiry can be typed
      // before or after. Everything is compared with the file on Save.
      const picked = { uri: localUri, type: mimeType, name: fileName };
      const uploaded = await uploadFile(picked);
      const path = uploaded?.url || uploaded?.path || uploaded?.file || "";
      setFile(picked);
      setUploadedName(String(path).split("/").pop() || picked.name);

      // read the file now so Save is quick (a failure here is not an error)
      localFileRef.current = { uri: localUri, type: mimeType };
      verifiedRef.current = "";
      setChecking(true);
      fileTextRef.current = await readFileText(localUri, mimeType);
      setChecking(false);
    } catch (e: any) {
      if (
        e?.code === "CANCELED" ||
        e?.code === "cancel" ||
        e?.code === "OPERATION_CANCELED"
      )
        return;
      console.log("ADMIN DOC UPLOAD ERROR:", e);
      setErr("Upload failed. Please try again.");
    } finally {
      setChecking(false);
      setUploading(false);
    }
  };

  /** Number / expiry ↔ file check before the document is saved. */
  const verifyBeforeSave = async (): Promise<string | null> => {
    const no = docNo.trim();
    const sig = makeSig(no, expiry);
    if (fileTextRef.current !== null && verifiedRef.current === sig)
      return null;

    // file picked in this session but not read yet → read the local copy
    if (fileTextRef.current === null && localFileRef.current) {
      setChecking(true);
      fileTextRef.current = await readFileText(
        localFileRef.current.uri,
        localFileRef.current.type,
      );
      setChecking(false);
      if (fileTextRef.current === null || !fileTextRef.current.trim()) {
        fileTextRef.current = null;
        return UNREADABLE_MSG;
      }
    }

    // existing saved file: only re-check when number / expiry were changed
    if (fileTextRef.current === null) {
      const unchanged =
        no === originalRef.current.no &&
        (expiry ? toDateKey(expiry) : "") === originalRef.current.exp;
      if (unchanged) return null;
      if (!uploadedName) return null;
      setChecking(true);
      const read = await readSavedFileText(
        doc.file && String(doc.file).startsWith("http")
          ? String(doc.file)
          : uploadedName,
      );
      setChecking(false);
      if (read === null || !read.trim()) {
        return "We could not read the saved file to verify the document number / expiry date. Please upload the file again as a clear photo or PDF.";
      }
      fileTextRef.current = read;
    }

    const error = checkDocAgainstText(
      fileTextRef.current as string,
      doc,
      no,
      expiry,
    );
    if (error) return error;
    verifiedRef.current = sig;
    return null;
  };

  const save = async () => {
    if (!uploadedName) return setErr("Please upload the document file.");
    if (requireNumber && !docNo.trim())
      return setErr("Please enter the document number.");
    if (requireExpiry && !expiry)
      return setErr("Please select the expiry date.");
    if (expiry) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (expiry.getTime() < today.getTime())
        return setErr("This document has already expired.");
    }

    try {
      setSaving(true);
      setErr("");
      const mismatch = await verifyBeforeSave();
      if (mismatch) {
        setErr(mismatch);
        return;
      }
      const payload: any = {
        user_id: userId,
        document_no: docNo.trim(),
        document_expiry: expiry ? toApiDate(expiry) : "",
        file: uploadedName,
        document_category: doc.document_category,
        document_name: doc.document_name,
        document_type:
          doc.document_type ||
          String(doc.document_name).toLowerCase().replace(/\s+/g, "_"),
        exp: doc.exp ?? false,
        no: doc.no ?? false,
      };
      if (doc.id && doc.id > 0) payload.id = doc.id;

      const response = await fetch(`${BASE_URL}/guard-update-documents`, {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || json?.success === false) {
        setErr(json?.message || "Failed to save the document.");
        return;
      }

      // Common documents are uploaded once → copy to the same document of
      // every other state so each state shows it as completed.
      if (copyTo && copyTo.length > 0) {
        for (const t of copyTo) {
          try {
            await fetch(`${BASE_URL}/guard-update-documents`, {
              method: "POST",
              headers: await authHeaders(),
              body: JSON.stringify({
                ...payload,
                id: t.id,
                document_name: t.document_name,
                document_type:
                  t.document_type ||
                  String(t.document_name).toLowerCase().replace(/\s+/g, "_"),
                document_category: t.document_category,
                exp: t.exp ?? false,
                no: t.no ?? false,
              }),
            });
          } catch (e) {
            console.log("ADMIN COMMON DOC COPY ERROR:", t.id, e);
          }
        }
      }
      await onSaved();
    } catch (e) {
      console.log("ADMIN DOC SAVE ERROR:", e);
      setErr("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.docPanel}>
      <Text style={styles.docPanelTitle}>
        {prettyDocName(doc.document_name)}
      </Text>

      <TouchableOpacity
        style={styles.uploadBtn}
        onPress={pickFile}
        disabled={uploading}
        activeOpacity={0.8}
      >
        {uploading ? (
          <ActivityIndicator color={COLORS.lime} size="small" />
        ) : (
          <CloudUpload size={18} color={COLORS.lime} />
        )}
        <Text style={styles.uploadBtnText} numberOfLines={1}>
          {checking
            ? "Reading the document…"
            : uploadedName
            ? file?.name || uploadedName
            : "Choose file (PDF, JPG, PNG · max 5MB)"}
        </Text>
      </TouchableOpacity>

      <Field
        label={`Document number${requireNumber ? " *" : ""}`}
        value={docNo}
        onChangeText={(t) => setDocNo(t.slice(0, 20))}
        placeholder="Enter document number"
        autoCapitalize="none"
      />

      <View style={styles.fieldWrap}>
        <Text style={styles.label}>Expiry date{requireExpiry ? " *" : ""}</Text>
        <TouchableOpacity
          style={styles.input}
          onPress={() => setShowPicker(true)}
          activeOpacity={0.8}
        >
          <Text
            style={{
              color: expiry ? COLORS.text : COLORS.textMuted,
              fontSize: 14,
            }}
          >
            {expiry ? toAuDate(expiry) : "DD/MM/YYYY"}
          </Text>
        </TouchableOpacity>
        {showPicker && (
          <DateTimePicker
            value={expiry || new Date()}
            mode="date"
            minimumDate={new Date()}
            display={Platform.OS === "ios" ? "spinner" : "default"}
            themeVariant="dark"
            onChange={(_, d) => {
              if (Platform.OS !== "ios") setShowPicker(false);
              if (d) setExpiry(d);
            }}
          />
        )}
        {showPicker && Platform.OS === "ios" && (
          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() => setShowPicker(false)}
          >
            <Text style={styles.smallBtnText}>Done</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.hint}>
        Add the file, number and expiry date in any order. They are checked
        against each other when you tap Save document.
      </Text>

      {!!err && <Text style={styles.error}>{err}</Text>}

      <View style={styles.rowGap}>
        <TouchableOpacity
          style={[styles.btn, styles.btnGhost, { flex: 1 }]}
          onPress={onCancel}
          disabled={saving}
        >
          <Text style={styles.btnGhostText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.btn,
            styles.btnPrimary,
            { flex: 1 },
            (saving || uploading || checking) && styles.btnDisabled,
          ]}
          onPress={save}
          disabled={saving || uploading || checking}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.btnPrimaryText}>Save document</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── main modal ─────────────────────────────────────────────────────────────

export default function AdminUserFormModal({
  visible,
  mode,
  user,
  onClose,
  onChanged,
}: Props) {
  const isEdit = !!user?.id;
  const isStaffoo = mode === "staffoo";
  // Resource Partner staff and Staffoo staff share the staff personal fields
  const staffLike = mode === "staff" || isStaffoo;
  const reqId = useRef(0);

  const [step, setStep] = useState<
    "personal" | "documents" | "rates" | "forms" | "agreement"
  >("personal");
  const [userId, setUserId] = useState<number | null>(null);
  const [agreements, setAgreements] = useState<any[]>([]);
  const [loadingAgreements, setLoadingAgreements] = useState(false);
  const [sendingAgreement, setSendingAgreement] = useState(false);
  const [csTarget, setCsTarget] = useState<any | null>(null);
  const [countersigning, setCountersigning] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false); // personal info saved
  const [dirty, setDirty] = useState(false); // edited since the last save
  const [changed, setChanged] = useState(false); // anything persisted
  const [notice, setNotice] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // personal info
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateVal, setStateVal] = useState("");
  const [country, setCountry] = useState("");
  const [coordinates, setCoordinates] = useState("");
  // partner
  const [companyName, setCompanyName] = useState("");
  const [abn, setAbn] = useState("");
  const [acn, setAcn] = useState("");
  const [licenceNo, setLicenceNo] = useState("");
  const [statesAllowed, setStatesAllowed] = useState<string[]>([]);
  // staff
  const [gender, setGender] = useState("");
  // staffoo staff only
  const [visaStatus, setVisaStatus] = useState("");
  const [dob, setDob] = useState<Date | null>(null);
  const [originCountry, setOriginCountry] = useState("");
  const [controlRoom, setControlRoom] = useState(false);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [showVisaModal, setShowVisaModal] = useState(false);
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [partnerId, setPartnerId] = useState<number | null>(null);
  const [partners, setPartners] = useState<any[]>([]);
  const [partnerSearch, setPartnerSearch] = useState("");
  const [loadingPartners, setLoadingPartners] = useState(false);

  // address autocomplete
  const [predictions, setPredictions] = useState<any[]>([]);

  // documents
  const [activeDoc, setActiveDoc] = useState<DocRow | null>(null);
  const [activating, setActivating] = useState(false);
  // partner documents: collapsed sections ("common" / state code)
  const [collapsedDocs, setCollapsedDocs] = useState<Record<string, boolean>>(
    {},
  );

  // rates (read-only)
  const [ratesList, setRatesList] = useState<any[]>([]);
  const [historyList, setHistoryList] = useState<any[]>([]);
  const [loadingRates, setLoadingRates] = useState(false);
  const [ratesTab, setRatesTab] = useState<"active" | "history">("active");
  const [rateState, setRateState] = useState("");

  const markDirty = () => setDirty(true);

  // ─── profile loading ──────────────────────────────────────────────────────
  const applyProfile = useCallback(
    (res: any, prefill: boolean) => {
      const p = res?.data || {};
      setProfile(p);
      if (!prefill) return;

      const sub = p.customer || p.contractor || p.staff || {};
      setName(p.name || "");
      setEmail(p.email || "");
      setPhone(p.phone || sub.phone || "");
      setAddress(p.address || sub.address || "");
      setCity(p.city || sub.city || "");
      setStateVal(p.state || sub.state || "");
      setCountry(p.country || sub.country || "");
      setCoordinates(p.coordinates || sub.coordinates || "");

      if (mode === "partner") {
        const c = p.contractor || {};
        setCompanyName(c.company_name || p.company_name || "");
        setAbn(String(c.abn || p.abn || "").replace(/\D/g, ""));
        setAcn(String(c.acn || p.acn || "").replace(/\D/g, ""));
        setLicenceNo(c.security_license_no || p.security_license_no || "");
        let st = parseStates(c.states_allowed ?? p.states_allowed);
        if (st.length === 0 && Array.isArray(p.documents)) {
          const rev = Object.entries(STATE_TO_CATEGORY);
          st = Array.from(
            new Set(
              p.documents
                .map(
                  (d: any) =>
                    rev.find(([, cat]) => cat === d.document_category)?.[0],
                )
                .filter(Boolean) as string[],
            ),
          );
        }
        setStatesAllowed(st);
      }
      if (staffLike) {
        const s = p.staff || {};
        setGender(String(s.gender || p.gender || "").toLowerCase());
        setLicenceNo(s.security_license_no || p.security_license_no || "");
      }
      if (isStaffoo) {
        const s = p.staff || {};
        setVisaStatus(String(s.staff_document_type || ""));
        setDob(parseApiDate(s.date_of_birth));
        setOriginCountry(String(s.origin_country || ""));
        const crl = s.is_control_room_license ?? p.is_control_room_license;
        setControlRoom(
          crl === 1 || crl === "1" || crl === true || crl === "true",
        );
      }
    },
    [mode, staffLike, isStaffoo],
  );

  const loadProfile = useCallback(
    async (id: number, prefill = false) => {
      const my = ++reqId.current;
      try {
        if (prefill) setLoadingProfile(true);
        const res = await getUserProfile(id);
        if (my !== reqId.current) return null;
        if (res?.success && res?.data) {
          applyProfile(res, prefill);
          return res.data;
        }
      } catch (e) {
        console.log("ADMIN LOAD PROFILE ERROR:", e);
      } finally {
        if (prefill && my === reqId.current) setLoadingProfile(false);
      }
      return null;
    },
    [applyProfile],
  );

  const loadPartners = useCallback(async () => {
    try {
      setLoadingPartners(true);
      const res = await fetch(
        `${BASE_URL}/admin/get-contractors?page=1&per_page=1000&limit=1000`,
        { headers: await authHeaders(false) },
      );
      const json = await res.json().catch(() => null);
      setPartners(pickList(json));
    } catch (e) {
      console.log("ADMIN LOAD PARTNERS ERROR:", e);
    } finally {
      setLoadingPartners(false);
    }
  }, []);

  // reset every time the modal opens
  useEffect(() => {
    if (!visible) return;
    setStep("personal");
    setUserId(user?.id ?? null);
    setProfile(null);
    setSaved(false);
    setDirty(false);
    setChanged(false);
    setNotice(null);
    setErrors({});
    setPredictions([]);
    setActiveDoc(null);
    setRatesList([]);
    setHistoryList([]);
    setAgreements([]);
    setCsTarget(null);
    setRatesTab("active");
    setRateState("");
    setName(user?.name || "");
    setEmail(user?.email || "");
    setPhone("");
    setAddress("");
    setCity("");
    setStateVal("");
    setCountry("");
    setCoordinates("");
    setCompanyName("");
    setAbn("");
    setAcn("");
    setLicenceNo("");
    setStatesAllowed([]);
    setGender("");
    setVisaStatus("");
    setDob(null);
    setOriginCountry("");
    setControlRoom(false);
    setShowDobPicker(false);
    setShowVisaModal(false);
    setShowCountryModal(false);
    setCountrySearch("");
    setPartnerId(null);
    setPartnerSearch("");

    if (user?.id) loadProfile(user.id, true);
    if (mode === "staff" && !user?.id) loadPartners();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mode, user?.id]);

  // an existing record whose personal info is already complete counts as saved
  const personalComplete = useMemo(() => {
    if (!isEdit) return false;
    const base =
      !!name.trim() &&
      !!email.trim() &&
      !!phone.trim() &&
      !!address.trim() &&
      !!city.trim();
    if (mode === "partner")
      return base && !!companyName.trim() && statesAllowed.length > 0;
    if (isStaffoo)
      return (
        base &&
        !!gender &&
        !!licenceNo.trim() &&
        !!visaStatus &&
        !!dob &&
        !!originCountry.trim()
      );
    if (mode === "staff") return base && !!gender && !!licenceNo.trim();
    return base;
  }, [
    isEdit,
    name,
    email,
    phone,
    address,
    city,
    companyName,
    statesAllowed,
    gender,
    licenceNo,
    visaStatus,
    dob,
    originCountry,
    isStaffoo,
    mode,
  ]);

  const personalSaved = saved || (isEdit && personalComplete);
  const showNext = personalSaved && !dirty;

  const docs: any[] = useMemo(
    () => (Array.isArray(profile?.documents) ? profile.documents : []),
    [profile],
  );
  const isActive = profile?.is_active === 1 || profile?.is_active === true;

  // partner: state documents; staff: the Security Licence row
  const partnerDocs: DocRow[] = useMemo(() => {
    if (mode !== "partner") return [];
    const cats = statesAllowed
      .map((s) => STATE_TO_CATEGORY[s])
      .filter(Boolean)
      .map(norm);
    return docs.filter((d) => cats.includes(norm(d.document_category)));
  }, [mode, docs, statesAllowed]);

  // partner: Common Documents (shown once) + State-Specific Documents
  const partnerCommonDocs: DocRow[] = useMemo(() => {
    if (mode !== "partner") return [];
    const hostCat = statesAllowed
      .map((s) => STATE_TO_CATEGORY[s])
      .filter(Boolean)[0];
    const byKey = new Map<string, DocRow>();
    partnerDocs.forEach((d) => {
      const k = commonDocKey(d.document_name);
      if (!k) return;
      const cur = byKey.get(k);
      if (!cur) return void byKey.set(k, d);
      const isHost = norm(d.document_category) === norm(hostCat);
      const curIsHost = norm(cur.document_category) === norm(hostCat);
      if (
        (hasFile(d) && !hasFile(cur)) ||
        (hasFile(d) === hasFile(cur) && isHost && !curIsHost)
      )
        byKey.set(k, d);
    });
    return COMMON_DOC_ORDER.map((k) => byKey.get(k)).filter(
      Boolean,
    ) as DocRow[];
  }, [mode, partnerDocs, statesAllowed]);

  const partnerStateGroups = useMemo(() => {
    if (mode !== "partner") return [];
    return statesAllowed
      .map((code) => {
        const cat = STATE_TO_CATEGORY[code];
        if (!cat) return null;
        const label = STATES.find((s) => s.key === code)?.label || code;
        const items = partnerDocs.filter(
          (d) =>
            norm(d.document_category) === norm(cat) &&
            !commonDocKey(d.document_name),
        );
        return items.length ? { code, label, items } : null;
      })
      .filter(Boolean) as { code: string; label: string; items: DocRow[] }[];
  }, [mode, partnerDocs, statesAllowed]);

  const partnerDocsComplete = useMemo(
    () => stateDocsComplete(statesAllowed, docs),
    [statesAllowed, docs],
  );

  const licenceDoc: DocRow | null = useMemo(() => {
    if (mode !== "staff") return null;
    const found = docs.find(isSecurityLicenceDoc);
    if (found) return found;
    return {
      id: -1,
      document_name: "Security License",
      document_type: "security_license",
      document_category: docs[0]?.document_category || "contractor_staff",
    };
  }, [mode, docs]);

  const licenceUploaded = !!(licenceDoc && hasFile(licenceDoc));

  // staffoo: every staff document + the 100-point ID check
  const staffooDocs: DocRow[] = useMemo(
    () => (isStaffoo ? docs : []),
    [isStaffoo, docs],
  );
  const staffooPoints = useMemo(() => {
    if (!isStaffoo) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return staffooDocs.reduce((sum, d) => {
      if (!hasFile(d)) return sum;
      const exp = parseApiDate(d.document_expiry);
      if (exp && exp.getTime() < today.getTime()) return sum;
      return sum + staffDocPoints(d);
    }, 0);
  }, [isStaffoo, staffooDocs]);
  const staffooDocsComplete = staffooPoints >= 100;

  // ─── address autocomplete ─────────────────────────────────────────────────
  const fetchPlaces = async (text: string) => {
    if (text.length < 3) return setPredictions([]);
    try {
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
        text,
      )}&components=country:au&language=en&key=${GOOGLE_API_KEY}`;
      const res = await fetch(url);
      const json = await res.json();
      setPredictions(json.predictions || []);
    } catch {
      setPredictions([]);
    }
  };

  const selectPlace = async (description: string, placeId: string) => {
    Keyboard.dismiss();
    setAddress(description);
    setPredictions([]);
    markDirty();
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=address_components,geometry&key=${GOOGLE_API_KEY}`,
      );
      const json = await res.json();
      const r = json?.result;
      if (!r) return;
      const a = extractAddressComponents(r.address_components || []);
      if (a.city) setCity(a.city);
      if (a.state) setStateVal(a.state);
      if (a.country) setCountry(a.country);
      const lat = r.geometry?.location?.lat;
      const lng = r.geometry?.location?.lng;
      if (lat && lng) setCoordinates(`${lat},${lng}`);
    } catch (e) {
      console.log("ADMIN PLACE DETAILS ERROR:", e);
    }
  };

  // ─── validation ───────────────────────────────────────────────────────────
  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = "Full name is required";
    if (!email.trim()) e.email = "Email is required";
    else if (!EMAIL_RE.test(email.trim())) e.email = "Invalid email";

    if (!phone.trim()) e.phone = "Phone is required";
    else if (staffLike && !AU_PHONE_RE.test(phone.replace(/[\s()+-]/g, "")))
      e.phone = "Must be a valid Australian phone number";

    if (!address.trim()) e.address = "Address is required";
    if (!staffLike && !city.trim())
      e.address =
        e.address || "Pick the address from the suggestions (city is required)";

    if (mode === "partner") {
      if (!companyName.trim()) e.companyName = "Company name is required";
      if (statesAllowed.length === 0) e.states = "Select at least one state";
      if (acn && acn.length !== 9) e.acn = "ACN must be 9 digits";
      if (abn && abn.length !== 11) e.abn = "ABN must be 11 digits";
    }
    if (staffLike) {
      if (mode === "staff" && !isEdit && !partnerId)
        e.partner = "Select the Resource Partner";
      if (!gender) e.gender = "Gender is required";
      if (!licenceNo.trim())
        e.licenceNo = "Security licence number is required";
    }
    if (isStaffoo) {
      if (!visaStatus) e.visa = "Visa status is required";
      if (!dob) e.dob = "Date of birth is required";
      if (!originCountry.trim())
        e.originCountry = "Country of birth is required";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ─── save: Personal Information ───────────────────────────────────────────
  const updateViaUserUpdate = async (id: number) => {
    const form = new FormData();
    const put = (k: string, v: any) => {
      if (v !== undefined && v !== null) form.append(k, String(v));
    };
    put("name", name.trim());
    put("phone", phone.replace(/[^\d]/g, ""));
    put("address", address.trim());
    put("city", city.trim());
    put("state", stateVal.trim());
    put("country", country.trim());
    put("coordinates", coordinates);
    // email is never changed here – in the app an email change needs an OTP
    if (mode === "partner") {
      put("company_name", companyName.trim());
      put("abn", abn);
      put("acn", acn);
      put("security_license_no", licenceNo.trim());
      form.append("states_allowed", JSON.stringify(statesAllowed));
    }
    if (staffLike) {
      put("gender", gender);
      put("security_license_no", licenceNo.trim());
    }
    if (isStaffoo) {
      put("staff_document_type", visaStatus);
      if (dob) put("date_of_birth", toApiDate(dob));
      put("origin_country", originCountry.trim());
      put("is_control_room_license", controlRoom ? 1 : 0);
    }
    const res = await fetch(`${BASE_URL}/user-update/${id}`, {
      method: "POST",
      headers: await authHeaders(false),
      body: form,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(
        json?.message || json?.error || `Failed to save (${res.status})`,
      );
    }
    return json;
  };

  const findIdByEmail = async (endpoint: string, mail: string) => {
    const res = await fetch(
      `${BASE_URL}/admin/${endpoint}?page=1&per_page=1000&limit=1000&search=${encodeURIComponent(
        mail,
      )}`,
      { headers: await authHeaders(false) },
    );
    const json = await res.json().catch(() => null);
    const hit = pickList(json).find(
      (x: any) => String(x.email || "").toLowerCase() === mail,
    );
    return hit?.id ?? null;
  };

  const savePersonal = async () => {
    if (saving) return;
    Keyboard.dismiss();
    setNotice(null);
    if (!validate()) {
      setNotice({ type: "error", text: "Please fix the highlighted fields." });
      return;
    }

    try {
      setSaving(true);
      const mail = email.trim().toLowerCase();
      let id = userId;

      if (staffLike) {
        if (!id) {
          // mode "staff": created under the chosen Resource Partner
          // mode "staffoo": created under Staffoo itself (no partner)
          const parentId = isStaffoo ? STAFFOO_PARENT_ID : partnerId;
          const payload: any = {
            name: name.trim(),
            email: mail,
            phone: phone.trim(),
            security_license_no: licenceNo.trim(),
            gender,
            address: address.trim(),
            user_id: parentId,
          };
          if (isStaffoo) {
            payload.staff_document_type = visaStatus;
            if (dob) payload.date_of_birth = toApiDate(dob);
            payload.origin_country = originCountry.trim();
            payload.is_control_room_license = controlRoom ? 1 : 0;
          }
          if (city) payload.city = city;
          if (stateVal) payload.state = stateVal;
          if (country) payload.country = country;
          if (coordinates) payload.coordinates = coordinates;

          const res = await fetch(`${BASE_URL}/admin/create-staff`, {
            method: "POST",
            headers: await authHeaders(),
            body: JSON.stringify(payload),
          });
          const json = await res.json().catch(() => null);
          if (!res.ok || json?.success === false) {
            const msg =
              json?.errors?.email?.[0] ||
              json?.message ||
              "Failed to add staff. Please try again.";
            setErrors({ email: msg });
            setNotice({ type: "error", text: msg });
            return;
          }
          id = json?.data?.id ?? json?.user?.id ?? json?.staff?.id ?? null;
          if (!id) {
            const r2 = await fetch(
              `${BASE_URL}/get-contractor-staff/${parentId}`,
              {
                headers: await authHeaders(false),
              },
            );
            const j2 = await r2.json().catch(() => null);
            id =
              pickList(j2).find(
                (g: any) => String(g.email || "").toLowerCase() === mail,
              )?.id ?? null;
          }
          // make sure the Staffoo-only fields are stored through user-update
          if (isStaffoo && id) await updateViaUserUpdate(id);
        } else {
          await updateViaUserUpdate(id);
        }
      } else if (!id) {
        // client / partner: register, then save the rest of Personal Information
        const tempPassword = generatePassword();
        const reg: any = await registerUser({
          name: name.trim(),
          email: mail,
          password: tempPassword,
          password_confirmation: tempPassword,
          user_type: mode === "client" ? "customer" : "contractor",
          phone: phone.trim(),
        } as any);
        id =
          reg?.user?.id ??
          reg?.data?.user?.id ??
          reg?.data?.id ??
          reg?.id ??
          (await findIdByEmail(
            mode === "client" ? "get-customers" : "get-contractors",
            mail,
          ));
        if (!id)
          throw new Error("Account created, but it could not be located.");
        await updateViaUserUpdate(id);
      } else {
        await updateViaUserUpdate(id);
      }

      if (!id) throw new Error("Could not find the saved user.");

      setUserId(id);
      setSaved(true);
      setDirty(false);
      setChanged(true);
      const fresh = await loadProfile(id, false);

      if (mode === "client") {
        onChanged(isEdit ? "Client updated" : "Client added");
        onClose();
        return;
      }
      if (isStaffoo) {
        // Personal Information is in → on to the Documents tab
        setStep("documents");
        setNotice({
          type: "success",
          text: "Personal information saved. Add the documents (100 points required).",
        });
        return;
      }
      if (mode === "staff") {
        // Personal Information is in → straight on to the Security Licence
        setStep("documents");
        setNotice({
          type: "success",
          text: "Personal information saved. Upload the Security Licence to activate the account.",
        });
        return;
      }
      // partner → Next appears (state-aware)
      const needs =
        !fresh || !stateDocsComplete(statesAllowed, fresh.documents || []);
      setNotice({
        type: "success",
        text: needs
          ? "Personal information saved. Tap Next to add the documents."
          : "Personal information saved.",
      });
    } catch (e: any) {
      console.log("ADMIN SAVE PERSONAL ERROR:", e);
      setNotice({
        type: "error",
        text: e?.message || "Network error. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── activation (staff) ───────────────────────────────────────────────────
  const activateAccount = async (id: number) => {
    try {
      setActivating(true);
      const init = {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ admin_approved: 1 }),
      };
      let res = await fetch(`${BASE_URL}/user-approved-status/${id}`, init);
      if (res.status === 404)
        res = await fetch(`${BASE_URL}/admin/user-approved-status/${id}`, init);
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        setNotice({
          type: "error",
          text: json?.message || "Documents saved, but activation failed.",
        });
        return false;
      }
      await loadProfile(id, false);
      return true;
    } catch (e) {
      console.log("ADMIN ACTIVATE ERROR:", e);
      setNotice({ type: "error", text: "Network error while activating." });
      return false;
    } finally {
      setActivating(false);
    }
  };

  // after a document was saved
  const onDocSaved = async () => {
    if (!userId) return;
    setActiveDoc(null);
    setChanged(true);
    const fresh = await loadProfile(userId, false);

    if (mode === "staff") {
      const lic = (fresh?.documents || []).find(isSecurityLicenceDoc);
      const licOk = !!(lic && hasFile(lic));
      const active = fresh?.is_active === 1 || fresh?.is_active === true;
      if (personalSaved && licOk) {
        if (active) {
          setNotice({
            type: "success",
            text: "Security Licence saved. Account is active.",
          });
        } else {
          const ok = await activateAccount(userId);
          if (ok)
            setNotice({
              type: "success",
              text: "Security Licence saved and the account is now active.",
            });
        }
      } else {
        setNotice({ type: "success", text: "Document saved." });
      }
    } else {
      setNotice({ type: "success", text: "Document saved." });
    }
  };

  // ─── rates: view only (get-contractor-rates + charge-rate-requests) ───────
  const loadRates = useCallback(async (id: number) => {
    try {
      setLoadingRates(true);
      const headers = await authHeaders(false);
      const [r1, r2] = await Promise.all([
        fetch(`${BASE_URL}/get-contractor-rates/${id}`, { headers }),
        fetch(`${BASE_URL}/charge-rate-requests?user_id=${id}`, { headers }),
      ]);
      const j1 = await r1.json().catch(() => null);
      const j2 = await r2.json().catch(() => null);
      const hist: any[] = Array.isArray(j2?.data) ? [...j2.data] : [];
      hist.sort(
        (a, b) =>
          new Date(b.created_at || b.submitted_at || 0).getTime() -
          new Date(a.created_at || a.submitted_at || 0).getTime(),
      );
      setRatesList(Array.isArray(j1?.data) ? j1.data : []);
      setHistoryList(hist);
    } catch (e) {
      console.log("ADMIN LOAD RATES ERROR:", e);
    } finally {
      setLoadingRates(false);
    }
  }, []);

  useEffect(() => {
    if (step === "rates" && userId && mode === "partner") loadRates(userId);
  }, [step, userId, mode, loadRates]);

  // staffoo: last tab – activate the account once the documents are complete
  const finishStaffoo = async () => {
    if (!userId) return;
    if (staffooDocsComplete && !isActive) {
      const ok = await activateAccount(userId);
      if (!ok) return;
    }
    onChanged("Staff saved");
    onClose();
  };

  const closeAll = () => {
    if (changed) onChanged();
    onClose();
  };

  // ─── render ───────────────────────────────────────────────────────────────
  const filteredPartners = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    const list = q
      ? partners.filter((p) =>
          [p.name, p.email, p.contractor?.company_name]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)),
        )
      : partners;
    return list.slice(0, 30);
  }, [partners, partnerSearch]);

  const selectedPartner = partners.find((p) => p.id === partnerId);

  const title = `${isEdit ? "Edit" : "Add"} ${TITLES[mode]}`;
  const hasDocsStep = mode === "partner" || staffLike;
  const docsTabLabel = mode === "staff" ? "Security Licence" : "Documents";
  const docsTabEnabled = hasDocsStep && !!userId && personalSaved;
  // Employment Agreement tab: only for Staffoo staff that are already Active
  const hasAgreementTab =
    isStaffoo && isEdit && (isActive || !!user?.is_active) && !!userId;

  // Same helper the Employment Agreements page uses (admin/ first, then plain path)
  const agrApi = async (method: string, path: string, body?: object | null) => {
    const token = await getAuthToken();
    const init: any = {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    };
    let res = await fetch(`${BASE_URL}/admin/${path}`, init);
    if (res.status === 404) res = await fetch(`${BASE_URL}/${path}`, init);
    const json = await res.json().catch(() => null);
    return { ok: res.ok && json?.success !== false, json };
  };

  // id of the logged-in admin (sent as admin_id)
  const getAdminId = async (): Promise<number | null> => {
    try {
      const uid = Number(await AsyncStorage.getItem("@user_id"));
      if (uid) return uid;
    } catch {}
    for (const key of ["user", "userData", "authUser"]) {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) continue;
        const u = JSON.parse(raw);
        const id = Number(u?.id ?? u?.user?.id);
        if (id) return id;
      } catch {}
    }
    return null;
  };

  // GET admin/employment-agreements?user_id=<staff user id>
  const loadAgreements = useCallback(async () => {
    if (!userId) return;
    setLoadingAgreements(true);
    try {
      const r = await agrApi("GET", `employment-agreements?user_id=${userId}`);
      const list = r.json?.data?.data ?? r.json?.data ?? [];
      setAgreements(Array.isArray(list) ? list : []);
    } catch (e) {
      console.log("EMPLOYMENT AGREEMENT FETCH ERROR:", e);
      setAgreements([]);
    } finally {
      setLoadingAgreements(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (visible && step === "agreement" && hasAgreementTab) loadAgreements();
  }, [visible, step, hasAgreementTab, loadAgreements]);

  // POST staff/<id>/employment-agreement/send { admin_id }  (also used for Resend)
  const sendAgreement = async () => {
    if (!userId) return;
    const adminId = await getAdminId();
    if (!adminId) {
      Alert.alert("Error", "Could not identify the logged-in admin.");
      return;
    }
    try {
      setSendingAgreement(true);
      const r = await agrApi(
        "POST",
        `staff/${userId}/employment-agreement/send`,
        { admin_id: adminId },
      );
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to send agreement.");
        return;
      }
      Toast.show({
        type: "success",
        text1: r.json?.message || "Employment agreement sent.",
      });
      await loadAgreements();
    } catch (e) {
      console.log("SEND AGREEMENT ERROR:", e);
      Alert.alert("Error", "Failed to send agreement.");
    } finally {
      setSendingAgreement(false);
    }
  };

  // POST employment-agreement/<id>/countersign { admin_id, signature_name, signature_image }
  const submitCountersign = async (p: {
    signature_name: string;
    signature_image: string;
  }) => {
    if (!csTarget) return;
    const adminId = await getAdminId();
    if (!adminId) {
      Alert.alert("Error", "Could not identify the logged-in admin.");
      return;
    }
    try {
      setCountersigning(true);
      const r = await agrApi(
        "POST",
        `employment-agreement/${csTarget.id}/countersign`,
        {
          admin_id: adminId,
          signature_name: p.signature_name,
          signature_image: p.signature_image,
        },
      );
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to countersign.");
        return;
      }
      Toast.show({
        type: "success",
        text1: r.json?.message || "Agreement fully executed.",
      });
      setCsTarget(null);
      await loadAgreements();
    } catch (e) {
      console.log("COUNTERSIGN ERROR:", e);
      Alert.alert("Error", "Failed to countersign.");
    } finally {
      setCountersigning(false);
    }
  };

  const hasFormsTab = isStaffoo;
  const formsTabEnabled = hasFormsTab && !!userId && personalSaved;
  const hasRatesTab = mode === "partner";
  const ratesTabEnabled = hasRatesTab && !!userId && personalSaved;

  const renderPersonal = () => (
    <>
      {mode === "staff" && !isEdit && (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Resource Partner *</Text>
          {selectedPartner ? (
            <TouchableOpacity
              style={[styles.input, styles.partnerChosen]}
              onPress={() => {
                setPartnerId(null);
                markDirty();
              }}
            >
              <Text style={{ color: COLORS.text, flex: 1 }} numberOfLines={1}>
                {selectedPartner.contractor?.company_name ||
                  selectedPartner.name}
              </Text>
              <Text style={{ color: COLORS.primary, fontSize: 12 }}>
                Change
              </Text>
            </TouchableOpacity>
          ) : (
            <>
              <TextInput
                style={[
                  styles.input,
                  !!errors.partner && { borderColor: COLORS.danger },
                ]}
                value={partnerSearch}
                onChangeText={setPartnerSearch}
                placeholder="Search partner by name or email"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
              />
              <View style={styles.listBox}>
                {loadingPartners ? (
                  <ActivityIndicator
                    color={COLORS.primary}
                    style={{ margin: 12 }}
                  />
                ) : filteredPartners.length === 0 ? (
                  <Text style={styles.hint}>No Resource Partners found.</Text>
                ) : (
                  <ScrollView
                    nestedScrollEnabled
                    style={{ maxHeight: 170 }}
                    keyboardShouldPersistTaps="handled"
                  >
                    {filteredPartners.map((p) => (
                      <TouchableOpacity
                        key={p.id}
                        style={styles.listRow}
                        onPress={() => {
                          setPartnerId(p.id);
                          markDirty();
                        }}
                      >
                        <Text style={styles.listRowTitle} numberOfLines={1}>
                          {p.contractor?.company_name || p.name}
                        </Text>
                        <Text style={styles.listRowSub} numberOfLines={1}>
                          {p.email}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
              </View>
            </>
          )}
          {!!errors.partner && (
            <Text style={styles.error}>{errors.partner}</Text>
          )}
        </View>
      )}

      <Field
        label="Full name *"
        value={name}
        onChangeText={(t) => {
          setName(t);
          markDirty();
        }}
        placeholder="Full name"
        autoCapitalize="words"
        error={errors.name}
      />
      <Field
        label="Email *"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          markDirty();
        }}
        placeholder="name@example.com"
        keyboardType="email-address"
        editable={!isEdit}
        hint={
          isEdit
            ? "Email can only be changed by the user (OTP verification)."
            : undefined
        }
        error={errors.email}
      />
      <Field
        label="Phone *"
        value={phone}
        onChangeText={(t) => {
          setPhone(t);
          markDirty();
        }}
        placeholder="04xx xxx xxx"
        keyboardType="phone-pad"
        error={errors.phone}
      />
      {mode === "partner" && (
        <>
          <Field
            label="Company name *"
            value={companyName}
            onChangeText={(t) => {
              setCompanyName(t);
              markDirty();
            }}
            placeholder="Company name"
            autoCapitalize="words"
            error={errors.companyName}
          />
          <Field
            label="ACN (9 digits)"
            value={acn}
            onChangeText={(t) => {
              setAcn(t.replace(/\D/g, "").slice(0, 9));
              markDirty();
            }}
            keyboardType="numeric"
            maxLength={9}
            error={errors.acn}
          />
          <Field
            label="ABN (11 digits)"
            value={abn}
            onChangeText={(t) => {
              setAbn(t.replace(/\D/g, "").slice(0, 11));
              markDirty();
            }}
            keyboardType="numeric"
            maxLength={11}
            error={errors.abn}
          />
        </>
      )}

      {isStaffoo && (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Visa Status *</Text>
          <TouchableOpacity
            style={[
              styles.input,
              styles.selectInput,
              !!errors.visa && { borderColor: COLORS.danger },
            ]}
            activeOpacity={0.8}
            onPress={() => setShowVisaModal(true)}
          >
            <Text
              style={{
                color: visaStatus ? COLORS.text : COLORS.textMuted,
                fontSize: 14,
                flex: 1,
              }}
            >
              {VISA_OPTIONS.find((v) => v.value === visaStatus)?.label ||
                "Select Status"}
            </Text>
            <ChevronRight
              size={16}
              color={COLORS.textMuted}
              style={{ transform: [{ rotate: "90deg" }] }}
            />
          </TouchableOpacity>
          {!!errors.visa && <Text style={styles.error}>{errors.visa}</Text>}
        </View>
      )}

      {(mode === "partner" || staffLike) && (
        <Field
          label={`Security licence number${staffLike ? " *" : ""}`}
          value={licenceNo}
          onChangeText={(t) => {
            setLicenceNo(t);
            markDirty();
          }}
          placeholder="Licence number"
          error={errors.licenceNo}
        />
      )}

      {isStaffoo && (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Date of Birth *</Text>
          <TouchableOpacity
            style={[
              styles.input,
              styles.selectInput,
              !!errors.dob && { borderColor: COLORS.danger },
            ]}
            activeOpacity={0.8}
            onPress={() => setShowDobPicker(true)}
          >
            <Text
              style={{
                color: dob ? COLORS.text : COLORS.textMuted,
                fontSize: 14,
                flex: 1,
              }}
            >
              {dob ? toAuDate(dob) : "DD/MM/YYYY"}
            </Text>
          </TouchableOpacity>
          {showDobPicker && (
            <DateTimePicker
              value={dob || new Date(2000, 0, 1)}
              mode="date"
              maximumDate={new Date()}
              display={Platform.OS === "ios" ? "spinner" : "default"}
              themeVariant="dark"
              onChange={(_, d) => {
                if (Platform.OS !== "ios") setShowDobPicker(false);
                if (d) {
                  setDob(d);
                  markDirty();
                }
              }}
            />
          )}
          {showDobPicker && Platform.OS === "ios" && (
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() => setShowDobPicker(false)}
            >
              <Text style={styles.smallBtnText}>Done</Text>
            </TouchableOpacity>
          )}
          {!!errors.dob && <Text style={styles.error}>{errors.dob}</Text>}
        </View>
      )}

      {staffLike && (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>Gender *</Text>
          <View style={styles.chipRow}>
            {GENDERS.map((g) => (
              <TouchableOpacity
                key={g.value}
                style={[styles.chip, gender === g.value && styles.chipActive]}
                onPress={() => {
                  setGender(g.value);
                  markDirty();
                }}
              >
                <Text
                  style={[
                    styles.chipText,
                    gender === g.value && styles.chipTextActive,
                  ]}
                >
                  {g.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {!!errors.gender && <Text style={styles.error}>{errors.gender}</Text>}
        </View>
      )}

      {isStaffoo && (
        <>
          <View style={styles.fieldWrap}>
            <Text style={styles.label}>Country of Birth *</Text>
            <TouchableOpacity
              style={[
                styles.input,
                styles.selectInput,
                !!errors.originCountry && { borderColor: COLORS.danger },
              ]}
              activeOpacity={0.8}
              onPress={() => setShowCountryModal(true)}
            >
              <Text
                style={{
                  color: originCountry ? COLORS.text : COLORS.textMuted,
                  fontSize: 14,
                  flex: 1,
                }}
              >
                {originCountry || "Select Country of Birth"}
              </Text>
              <ChevronRight
                size={16}
                color={COLORS.textMuted}
                style={{ transform: [{ rotate: "90deg" }] }}
              />
            </TouchableOpacity>
            {!!errors.originCountry && (
              <Text style={styles.error}>{errors.originCountry}</Text>
            )}
          </View>

          <View style={styles.fieldWrap}>
            <Text style={styles.label}>Control Room Licence</Text>
            <View style={styles.chipRow}>
              {[
                { label: "No", v: false },
                { label: "Yes", v: true },
              ].map((o) => (
                <TouchableOpacity
                  key={o.label}
                  style={[
                    styles.chip,
                    controlRoom === o.v && styles.chipActive,
                  ]}
                  onPress={() => {
                    setControlRoom(o.v);
                    markDirty();
                  }}
                >
                  <Text
                    style={[
                      styles.chipText,
                      controlRoom === o.v && styles.chipTextActive,
                    ]}
                  >
                    {o.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </>
      )}

      {mode === "partner" && (
        <View style={styles.fieldWrap}>
          <Text style={styles.label}>States allowed *</Text>
          <View style={styles.chipRow}>
            {STATES.map((s) => {
              const on = statesAllowed.includes(s.key);
              return (
                <TouchableOpacity
                  key={s.key}
                  style={[styles.chip, on && styles.chipActive]}
                  onPress={() => {
                    setStatesAllowed((prev) =>
                      prev.includes(s.key)
                        ? prev.filter((x) => x !== s.key)
                        : [...prev, s.key],
                    );
                    markDirty();
                  }}
                >
                  <Text style={[styles.chipText, on && styles.chipTextActive]}>
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {!!errors.states && <Text style={styles.error}>{errors.states}</Text>}
        </View>
      )}

      <View style={styles.fieldWrap}>
        <Text style={styles.label}>Address *</Text>
        <TextInput
          style={[
            styles.input,
            !!errors.address && { borderColor: COLORS.danger },
          ]}
          value={address}
          onChangeText={(t) => {
            setAddress(t);
            setCity("");
            setStateVal("");
            setCountry("");
            setCoordinates("");
            markDirty();
            fetchPlaces(t);
          }}
          placeholder="Start typing the address"
          placeholderTextColor={COLORS.textMuted}
          autoCorrect={false}
        />
        {predictions.length > 0 && (
          <View style={styles.listBox}>
            {predictions.slice(0, 5).map((p: any) => (
              <TouchableOpacity
                key={p.place_id}
                style={styles.listRow}
                onPress={() => selectPlace(p.description, p.place_id)}
              >
                <Text style={styles.listRowTitle} numberOfLines={2}>
                  {p.description}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {!!errors.address && <Text style={styles.error}>{errors.address}</Text>}
        {!!city && (
          <Text style={styles.hint}>
            {[
              city,
              STATES.find((x) => x.key === stateVal.toLowerCase())?.label ||
                stateVal.toUpperCase(),
              country,
            ]
              .filter(Boolean)
              .join(", ")}
          </Text>
        )}
      </View>
    </>
  );

  const renderDocuments = () => {
    if (!userId)
      return <Text style={styles.hint}>Save Personal Information first.</Text>;

    // staffoo: the same Documents screen a staff user sees (100-point ID
    // check, visa / security licence verification) for this staff member
    if (isStaffoo) {
      return (
        <View
          style={{
            height: Math.round(Dimensions.get("window").height * 0.68),
            borderRadius: 14,
            overflow: "hidden",
            marginHorizontal: -8,
          }}
        >
          <DocumentsScreen
            embedded
            adminUserId={userId}
            navigation={EMBEDDED_NAVIGATION}
            onStaffProceed={() => {
              setNotice(null);
              setStep("forms");
            }}
          />
        </View>
      );
    }

    if (activeDoc) {
      const isLicence = mode === "staff";
      return (
        <DocUploadPanel
          doc={activeDoc}
          userId={userId}
          requireNumber={isLicence ? true : !!activeDoc.no}
          requireExpiry={isLicence ? true : !!activeDoc.exp}
          onCancel={() => setActiveDoc(null)}
          onSaved={onDocSaved}
          copyTo={
            mode === "partner" && commonDocKey(activeDoc.document_name)
              ? partnerDocs.filter(
                  (d) =>
                    d.id !== activeDoc.id &&
                    commonDocKey(d.document_name) ===
                      commonDocKey(activeDoc.document_name),
                )
              : undefined
          }
        />
      );
    }

    const renderDocRow = (d: DocRow, i: number) => {
      const done = hasFile(d);
      return (
        <View key={`${d.id}-${i}`} style={styles.docRow}>
          <FileText
            size={18}
            color={done ? COLORS.success : COLORS.textMuted}
          />
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text style={styles.docRowTitle} numberOfLines={1}>
              {prettyDocName(d.document_name)}
            </Text>
            <Text
              style={[
                styles.docRowSub,
                { color: done ? COLORS.success : COLORS.warning },
              ]}
            >
              {done ? "Uploaded" : "Missing"}
              {isStaffoo && staffDocPoints(d) > 0
                ? ` · ${staffDocPoints(d)} points`
                : ""}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() => setActiveDoc(d)}
            activeOpacity={0.8}
          >
            <Text style={styles.smallBtnText}>
              {done ? "Replace" : "Upload"}
            </Text>
          </TouchableOpacity>
        </View>
      );
    };

    const rows: DocRow[] = isStaffoo
      ? staffooDocs
      : mode === "staff"
      ? licenceDoc
        ? [licenceDoc]
        : []
      : partnerDocs;

    if (rows.length === 0) {
      return (
        <Text style={styles.hint}>
          {isStaffoo
            ? "No documents were found for this staff member yet."
            : "No documents are required yet. Check the selected states and save Personal Information."}
        </Text>
      );
    }

    // partner: Company (common) Documents + State Specific Documents,
    // laid out like the admin portal's "Update Profile" screen
    if (mode === "partner") {
      const toggle = (k: string) =>
        setCollapsedDocs((c) => ({ ...c, [k]: !c[k] }));

      const viewFile = (d: DocRow) => {
        const stored = String(d.file || "");
        const origin = String(BASE_URL).replace(/\/api\/?$/, "");
        const url = stored.startsWith("http")
          ? stored
          : `${origin}/staff_documents/${stored
              .split("/")
              .map(encodeURIComponent)
              .join("/")}`;
        Linking.openURL(url).catch(() =>
          Alert.alert("Error", "Could not open this file."),
        );
      };

      const fmtExp = (v?: string) => {
        const d = parseApiDate(v);
        return d ? toAuDate(d) : v ? String(v) : "—";
      };

      const renderPartnerRow = (d: DocRow, i: number) => {
        const done = hasFile(d);
        return (
          <View key={`${d.id}-${i}`} style={styles.pDocRow}>
            <View style={styles.pDocIcon}>
              <FileText size={15} color={COLORS.textSecondary} />
            </View>
            <View style={{ flex: 1, marginHorizontal: 10 }}>
              <Text style={styles.docRowTitle} numberOfLines={2}>
                {prettyDocName(d.document_name)}
              </Text>
              {done ? (
                <Text style={styles.pDocMeta} numberOfLines={1}>
                  {d.document_no ? `No. ${d.document_no}` : "No. —"}
                  {"  ·  "}
                  Exp {fmtExp(d.document_expiry)}
                </Text>
              ) : (
                <Text style={[styles.pDocMeta, { color: COLORS.warning }]}>
                  Missing
                </Text>
              )}
            </View>
            {done && (
              <TouchableOpacity
                style={styles.pViewBtn}
                onPress={() => viewFile(d)}
                activeOpacity={0.8}
              >
                <Eye size={13} color={COLORS.lime} />
                <Text style={styles.pViewBtnText}>View</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.pEditBtn}
              onPress={() => setActiveDoc(d)}
              activeOpacity={0.8}
            >
              <Pencil size={14} color={COLORS.lime} />
            </TouchableOpacity>
          </View>
        );
      };

      const renderGroup = (
        key: string,
        title: string,
        subtitle: string | null,
        icon: React.ReactNode,
        items: DocRow[],
      ) => {
        const done = items.filter(hasFile).length;
        const complete = items.length > 0 && done === items.length;
        const open = !collapsedDocs[key];
        return (
          <View key={key} style={styles.pGroup}>
            <TouchableOpacity
              style={styles.pGroupHeader}
              onPress={() => toggle(key)}
              activeOpacity={0.8}
            >
              <View style={styles.pGroupIcon}>{icon}</View>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.pGroupTitle}>{title}</Text>
                {subtitle ? (
                  <Text style={styles.docSectionSub}>{subtitle}</Text>
                ) : null}
              </View>
              <View
                style={[
                  styles.docSectionPill,
                  {
                    backgroundColor: complete
                      ? COLORS.successBg
                      : "rgba(245,166,35,0.12)",
                  },
                ]}
              >
                <Text
                  style={{
                    color: complete ? COLORS.success : COLORS.warning,
                    fontWeight: "800",
                    fontSize: 11,
                  }}
                >
                  {done}/{items.length} uploaded
                </Text>
              </View>
              {open ? (
                <ChevronUp size={18} color={COLORS.textSecondary} />
              ) : (
                <ChevronDown size={18} color={COLORS.textSecondary} />
              )}
            </TouchableOpacity>
            {open && items.map(renderPartnerRow)}
          </View>
        );
      };

      return (
        <>
          {partnerCommonDocs.length > 0 &&
            renderGroup(
              "common",
              "Company Documents",
              "Applies across all operating states",
              <Building2 size={16} color="#fff" />,
              partnerCommonDocs,
            )}

          {partnerStateGroups.length > 0 && (
            <>
              <View style={styles.pStateHeading}>
                <MapPin size={14} color={COLORS.lime} />
                <Text style={styles.pStateHeadingText}>
                  STATE SPECIFIC DOCUMENTS
                </Text>
              </View>
              <Text style={[styles.docSectionSub, { marginBottom: 10 }]}>
                Licenses and permits for operating states
              </Text>
              {partnerStateGroups.map((g) =>
                renderGroup(
                  g.code,
                  g.label,
                  null,
                  <MapPin size={16} color="#fff" />,
                  g.items,
                ),
              )}
            </>
          )}
        </>
      );
    }

    return (
      <>
        {mode === "staff" && (
          <Text style={styles.sectionHint}>
            Upload the Security Licence. Once it is saved the account is
            activated.
          </Text>
        )}
        {isStaffoo && (
          <View
            style={[
              styles.statusPill,
              {
                alignSelf: "flex-start",
                marginBottom: 12,
                backgroundColor: staffooDocsComplete
                  ? COLORS.successBg
                  : COLORS.dangerBg,
              },
            ]}
          >
            <Text
              style={{
                color: staffooDocsComplete ? COLORS.success : COLORS.warning,
                fontWeight: "700",
                fontSize: 12,
              }}
            >
              {staffooPoints} / 100 Points
            </Text>
          </View>
        )}
        {rows.map(renderDocRow)}
        {mode === "staff" && licenceUploaded && (
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: isActive ? COLORS.successBg : COLORS.dangerBg,
              },
            ]}
          >
            <Text
              style={{
                color: isActive ? COLORS.success : COLORS.danger,
                fontWeight: "700",
                fontSize: 12,
              }}
            >
              {isActive
                ? "Account active"
                : activating
                ? "Activating…"
                : "Account inactive"}
            </Text>
          </View>
        )}
      </>
    );
  };

  const renderForms = () => {
    if (!userId)
      return <Text style={styles.hint}>Save Personal Information first.</Text>;
    return (
      <View
        style={{
          height: Math.round(Dimensions.get("window").height * 0.68),
          borderRadius: 14,
          overflow: "hidden",
          marginHorizontal: -8,
        }}
      >
        <StaffFormsScreen
          embedded
          adminUserId={userId}
          navigation={EMBEDDED_NAVIGATION}
        />
      </View>
    );
  };

  const renderRates = () => {
    if (!userId)
      return <Text style={styles.hint}>Save Personal Information first.</Text>;
    if (loadingRates)
      return (
        <ActivityIndicator
          color={COLORS.primary}
          style={{ marginVertical: 30 }}
        />
      );

    const toggle = (
      <View style={styles.ratesToggle}>
        {(["active", "history"] as const).map((t) => {
          const on = ratesTab === t;
          return (
            <TouchableOpacity
              key={t}
              style={[styles.ratesToggleBtn, on && styles.ratesToggleBtnOn]}
              onPress={() => setRatesTab(t)}
            >
              <Text
                style={[styles.ratesToggleText, on && { color: COLORS.text }]}
              >
                {t === "active" ? "Active Rates" : "Archived History"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );

    if (ratesTab === "history") {
      return (
        <>
          {toggle}
          {historyList.length === 0 ? (
            <Text style={styles.hint}>No rate requests yet.</Text>
          ) : (
            historyList.map((h, i) => {
              const isDraft = Number(h.is_submitted) === 0;
              const st = String(
                h.status || (isDraft ? "draft" : "pending"),
              ).toLowerCase();
              const color =
                st === "approved"
                  ? COLORS.success
                  : st === "rejected"
                  ? COLORS.danger
                  : isDraft
                  ? COLORS.textMuted
                  : COLORS.warning;
              return (
                <View
                  key={`${h.id ?? i}`}
                  style={[styles.docPanel, { marginBottom: 12 }]}
                >
                  <View style={styles.rateCardHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.docPanelTitle}>
                        {stateLabel(h.state)}
                      </Text>
                      <Text style={styles.rateTime}>
                        {fmtDate(h.created_at || h.submitted_at)}
                      </Text>
                    </View>
                    <Text style={{ color, fontSize: 12, fontWeight: "800" }}>
                      {isDraft ? "Draft" : prettyDocName(st)}
                    </Text>
                  </View>
                  <RateTable rate={h} />
                </View>
              );
            })
          )}
        </>
      );
    }

    const missing = statesAllowed.filter(
      (c) => rateStatusFor(c, ratesList, historyList) === "missing",
    );
    const codes = statesAllowed.length
      ? statesAllowed
      : ratesList.map((r) => String(r.state || "").toLowerCase());
    const code = codes.includes(rateState) ? rateState : codes[0];
    const rate = ratesList.find(
      (r) => String(r.state || "").toLowerCase() === (code || "").toLowerCase(),
    );

    return (
      <>
        {toggle}
        {missing.length > 0 && (
          <View style={styles.missingBanner}>
            <Text style={styles.missingTitle}>Rates Missing!</Text>
            <Text style={styles.missingText}>
              Rates for {missing.map(stateLabel).join(", ")}{" "}
              {missing.length > 1 ? "are" : "is"} missing. Rates have not been
              added yet for these states.
            </Text>
          </View>
        )}

        {codes.length === 0 ? (
          <Text style={styles.hint}>No states are assigned yet.</Text>
        ) : (
          <>
            <View style={[styles.chipRow, { marginBottom: 14 }]}>
              {codes.map((c) => {
                const m =
                  RATE_STATUS_META[rateStatusFor(c, ratesList, historyList)];
                const on = c === code;
                return (
                  <TouchableOpacity
                    key={c}
                    style={[styles.chip, on && styles.chipActive]}
                    onPress={() => setRateState(c)}
                  >
                    <View
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      <Text
                        style={[styles.chipText, on && styles.chipTextActive]}
                      >
                        {stateLabel(c)}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: m.color },
                        ]}
                      >
                        <Text style={styles.statusBadgeText}>{m.label}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {rate ? (
              <View style={styles.docPanel}>
                <Text style={[styles.docPanelTitle, { marginBottom: 8 }]}>
                  Rates for {stateLabel(code)}
                </Text>
                <RateTable rate={rate} />
              </View>
            ) : (
              <View
                style={[
                  styles.docPanel,
                  { alignItems: "center", paddingVertical: 26 },
                ]}
              >
                <FileText size={30} color={COLORS.textMuted} />
                <Text
                  style={[
                    styles.docPanelTitle,
                    { marginTop: 10, marginBottom: 4 },
                  ]}
                >
                  No Rates Assigned
                </Text>
                <Text style={styles.hint}>
                  No active rates have been submitted for {stateLabel(code)}.
                </Text>
              </View>
            )}
          </>
        )}
      </>
    );
  };

  // footer buttons
  const AGR_FILE_BASE = `${String(BASE_URL).replace(/\/api\/?$/, "")}/storage`;
  const AGR_STATUS: Record<string, string> = {
    pending_signature: "Pending Employee Signature",
    awaiting_countersignature: "Awaiting Countersignature",
    fully_executed: "Fully Executed",
  };
  const AGR_BADGE: Record<string, { bg: string; fg: string }> = {
    pending_signature: { bg: "rgba(245,166,35,0.14)", fg: COLORS.warning },
    awaiting_countersignature: { bg: "rgba(75,158,245,0.16)", fg: "#4B9EF5" },
    fully_executed: { bg: COLORS.successBg, fg: COLORS.success },
  };
  // same status logic as the Employment Agreements page
  const agrStatusKey = (a: any): string => {
    const st = String(a?.status || "").toLowerCase();
    if (st === "fully_executed" || a?.employer_signed_at)
      return "fully_executed";
    if (
      st.includes("counter") ||
      (a?.employee_signed_at && !a?.employer_signed_at)
    )
      return "awaiting_countersignature";
    if (st === "pending_signature" || st === "" || st === "pending")
      return "pending_signature";
    return st;
  };
  const agrUrl = (path?: string | null) =>
    !path
      ? null
      : /^https?:\/\//i.test(path)
      ? path
      : `${AGR_FILE_BASE}/${String(path).replace(/^\/+/, "")}`;
  const openAgrUrl = (url: string | null) => {
    if (!url) {
      Alert.alert("PDF", "No PDF available.");
      return;
    }
    Linking.openURL(url).catch(() =>
      Alert.alert("Error", "Could not open this file."),
    );
  };
  const agrDate = (iso?: string | null) => {
    // use the date part as saved (no timezone shift) -> "19 Nov 2026"
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return "";
    const mon = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ][Number(m[2]) - 1];
    return `${Number(m[3])} ${mon} ${m[1]}`;
  };

  const renderAgreement = () => (
    <ScrollView
      style={styles.body}
      contentContainerStyle={{ paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
    >
      {loadingAgreements ? (
        <ActivityIndicator
          color={COLORS.primary}
          style={{ marginVertical: 40 }}
        />
      ) : agreements.length === 0 ? (
        <View style={styles.agrEmpty}>
          <View style={styles.agrIcon}>
            <FileText size={22} color={COLORS.lime} />
          </View>
          <Text style={styles.agrEmptyTitle}>
            No Employment Agreement Sent Yet
          </Text>
          <Text style={styles.agrEmptyText}>
            Sending fills in every Schedule 1 field automatically from this
            staff member's registration data — there's nothing to type here.
            They'll confirm their Employment Category (default Casual) and
            Classification Level themselves, right before they sign on their
            phone.
          </Text>
          <TouchableOpacity
            style={[styles.agrPdfBtn, styles.agrEmptyBtn]}
            activeOpacity={0.85}
            disabled={sendingAgreement}
            onPress={sendAgreement}
          >
            {sendingAgreement ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Send size={16} color="#fff" />
                <Text style={styles.agrPdfBtnText}>
                  Send Employment Agreement
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        agreements.map((a: any) => {
          const st = agrStatusKey(a);
          const executed = st === "fully_executed";
          const badge = AGR_BADGE[st] || AGR_BADGE.pending_signature;
          const type = a?.employment_type
            ? String(a.employment_type).charAt(0).toUpperCase() +
              String(a.employment_type).slice(1)
            : "";
          const meta = [
            type,
            a?.classification_level ? `Level ${a.classification_level}` : "",
            a?.commencement_date
              ? `Commencing ${agrDate(a.commencement_date)}`
              : "",
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <View key={a?.id} style={{ marginBottom: 18 }}>
              <View style={styles.agrCard}>
                <View style={styles.agrIcon}>
                  <FileText size={20} color={COLORS.lime} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.agrNumber} numberOfLines={1}>
                    {a?.agreement_number}
                  </Text>
                  {!!meta && <Text style={styles.agrMeta}>{meta}</Text>}
                </View>
                <View style={[styles.agrBadge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.agrBadgeText, { color: badge.fg }]}>
                    {AGR_STATUS[st] || st}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.agrPdfBtn}
                activeOpacity={0.85}
                onPress={() =>
                  openAgrUrl(agrUrl(a?.signed_pdf_path || a?.pdf_path))
                }
              >
                <FileText size={16} color="#fff" />
                <Text style={styles.agrPdfBtnText}>View Agreement PDF</Text>
              </TouchableOpacity>

              {(a?.fwis_attached || a?.ceis_attached) && (
                <>
                  <Text style={styles.agrSection}>STATUTORY ATTACHMENTS</Text>
                  <View style={styles.agrAttachRow}>
                    {!!a?.fwis_attached && (
                      <TouchableOpacity
                        style={styles.agrAttach}
                        activeOpacity={0.85}
                        onPress={() => openAgrUrl(agrUrl("statutory/fwis.pdf"))}
                      >
                        <FileText size={14} color={COLORS.danger} />
                        <Text style={styles.agrAttachText}>
                          Fair Work Information Statement
                        </Text>
                      </TouchableOpacity>
                    )}
                    {!!a?.ceis_attached && (
                      <TouchableOpacity
                        style={styles.agrAttach}
                        activeOpacity={0.85}
                        onPress={() => openAgrUrl(agrUrl("statutory/ceis.pdf"))}
                      >
                        <FileText size={14} color={COLORS.danger} />
                        <Text style={styles.agrAttachText}>
                          Casual Employment Information Statement
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </>
              )}

              {st === "pending_signature" && (
                <TouchableOpacity
                  style={styles.agrOutlineBtn}
                  activeOpacity={0.85}
                  disabled={sendingAgreement}
                  onPress={sendAgreement}
                >
                  {sendingAgreement ? (
                    <ActivityIndicator color={COLORS.text} size="small" />
                  ) : (
                    <>
                      <Send size={16} color={COLORS.text} />
                      <Text style={styles.agrOutlineBtnText}>
                        Resend to Employee
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              )}

              {st === "awaiting_countersignature" && (
                <TouchableOpacity
                  style={styles.agrPdfBtn}
                  activeOpacity={0.85}
                  onPress={() => setCsTarget(a)}
                >
                  <PenTool size={16} color="#fff" />
                  <Text style={styles.agrPdfBtnText}>Countersign</Text>
                </TouchableOpacity>
              )}

              {executed && (
                <View style={styles.agrSigned}>
                  <Check size={14} color={COLORS.success} />
                  <Text style={styles.agrSignedText}>
                    Signed by both parties — emailed to employee and admin.
                  </Text>
                </View>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );

  const renderFooter = () => {
    if (step === "agreement") {
      return (
        <View style={styles.footer}>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            style={[styles.btn, styles.btnGhost, { flex: 1 }]}
            onPress={closeAll}
          >
            <Text style={styles.btnGhostText}>Close</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (step === "forms") {
      return (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.btn, styles.btnGhost, { flex: 1 }]}
            onPress={() => setStep("documents")}
          >
            <Text style={styles.btnGhostText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btn,
              styles.btnPrimary,
              { flex: 1.4 },
              activating && styles.btnDisabled,
            ]}
            disabled={activating}
            onPress={finishStaffoo}
          >
            {activating ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.btnPrimaryText}>Finish</Text>
            )}
          </TouchableOpacity>
        </View>
      );
    }
    if (step === "documents" && isStaffoo) {
      return (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.btn, styles.btnGhost, { flex: 1 }]}
            onPress={() => setStep("personal")}
          >
            <Text style={styles.btnGhostText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, styles.btnGhost, { flex: 1.4 }]}
            onPress={closeAll}
          >
            <Text style={styles.btnGhostText}>Close</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (step === "rates") {
      return (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.btn, styles.btnGhost, { flex: 1 }]}
            onPress={() => setStep("documents")}
          >
            <Text style={styles.btnGhostText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, styles.btnPrimary, { flex: 1.4 }]}
            onPress={closeAll}
          >
            <Text style={styles.btnPrimaryText}>Close</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (step === "documents") {
      const canFinish =
        mode === "staff" ? licenceUploaded : partnerDocsComplete;
      return (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.btn, styles.btnGhost, { flex: 1 }]}
            onPress={() => setStep("personal")}
          >
            <Text style={styles.btnGhostText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.btn,
              styles.btnPrimary,
              { flex: 1.4 },
              (!canFinish || activating) && styles.btnDisabled,
            ]}
            disabled={!canFinish || activating}
            onPress={() => {
              onChanged(
                mode === "staff" ? "Staff saved" : "Resource Partner saved",
              );
              onClose();
            }}
          >
            <Text style={styles.btnPrimaryText}>
              {mode === "staff" ? "Done" : "Finish"}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    // personal step
    const goNext = () => {
      setNotice(null);
      if (mode === "partner" && partnerDocsComplete) {
        // nothing left to upload – finish just like the app does
        onChanged("Resource Partner saved");
        onClose();
        return;
      }
      setStep("documents");
    };

    return (
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.btn, styles.btnGhost, { flex: 1 }]}
          onPress={closeAll}
        >
          <Text style={styles.btnGhostText}>
            {changed ? "Close" : "Cancel"}
          </Text>
        </TouchableOpacity>
        {hasDocsStep && showNext ? (
          <TouchableOpacity
            style={[styles.btn, styles.btnPrimary, { flex: 1.4 }]}
            onPress={goNext}
          >
            <Text style={styles.btnPrimaryText}>
              {mode === "partner" && partnerDocsComplete ? "Finish" : "Next"}
            </Text>
            {!(mode === "partner" && partnerDocsComplete) && (
              <ChevronRight size={16} color="#fff" />
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.btn,
              styles.btnPrimary,
              { flex: 1.4 },
              saving && styles.btnDisabled,
            ]}
            onPress={savePersonal}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.btnPrimaryText}>
                {staffLike && !isEdit ? "Save & Next" : "Save"}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={closeAll}
    >
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.sheetWrap}
        >
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              <TouchableOpacity onPress={closeAll} style={styles.closeBtn}>
                <X size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, flexShrink: 0 }}
              contentContainerStyle={[styles.tabs, { paddingRight: 4 }]}
            >
              <TouchableOpacity
                style={[styles.tab, step === "personal" && styles.tabActive]}
                onPress={() => setStep("personal")}
              >
                <Text
                  style={[
                    styles.tabText,
                    step === "personal" && styles.tabTextActive,
                  ]}
                >
                  Personal Information
                </Text>
              </TouchableOpacity>
              {hasDocsStep && (
                <TouchableOpacity
                  style={[
                    styles.tab,
                    step === "documents" && styles.tabActive,
                    !docsTabEnabled && { opacity: 0.4 },
                  ]}
                  disabled={!docsTabEnabled}
                  onPress={() => setStep("documents")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      step === "documents" && styles.tabTextActive,
                    ]}
                  >
                    {docsTabLabel}
                  </Text>
                </TouchableOpacity>
              )}
              {hasFormsTab && (
                <TouchableOpacity
                  style={[
                    styles.tab,
                    step === "forms" && styles.tabActive,
                    !formsTabEnabled && { opacity: 0.4 },
                  ]}
                  disabled={!formsTabEnabled}
                  onPress={() => setStep("forms")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      step === "forms" && styles.tabTextActive,
                    ]}
                  >
                    Verification Forms
                  </Text>
                </TouchableOpacity>
              )}
              {hasRatesTab && (
                <TouchableOpacity
                  style={[
                    styles.tab,
                    step === "rates" && styles.tabActive,
                    !ratesTabEnabled && { opacity: 0.4 },
                  ]}
                  disabled={!ratesTabEnabled}
                  onPress={() => setStep("rates")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      step === "rates" && styles.tabTextActive,
                    ]}
                  >
                    Rates
                  </Text>
                </TouchableOpacity>
              )}
              {hasAgreementTab && (
                <TouchableOpacity
                  style={[styles.tab, step === "agreement" && styles.tabActive]}
                  onPress={() => setStep("agreement")}
                >
                  <Text
                    style={[
                      styles.tabText,
                      step === "agreement" && styles.tabTextActive,
                    ]}
                  >
                    Employment Agreement
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {!!notice && (
              <View
                style={[
                  styles.notice,
                  notice.type === "error" && {
                    backgroundColor: COLORS.dangerBg,
                    borderColor: COLORS.danger,
                  },
                  notice.type === "success" && {
                    backgroundColor: COLORS.successBg,
                    borderColor: COLORS.success,
                  },
                ]}
              >
                {notice.type === "success" && (
                  <Check size={14} color={COLORS.success} />
                )}
                <Text
                  style={{
                    flex: 1,
                    marginLeft: notice.type === "success" ? 6 : 0,
                    fontSize: 12,
                    color:
                      notice.type === "error"
                        ? COLORS.danger
                        : notice.type === "success"
                        ? COLORS.success
                        : COLORS.textSecondary,
                  }}
                >
                  {notice.text}
                </Text>
              </View>
            )}

            {loadingProfile ? (
              <ActivityIndicator
                color={COLORS.primary}
                style={{ marginVertical: 40 }}
              />
            ) : step === "agreement" && hasAgreementTab ? (
              renderAgreement()
            ) : step === "forms" ? (
              <View style={styles.body}>{renderForms()}</View>
            ) : step === "documents" && isStaffoo ? (
              <View style={styles.body}>{renderDocuments()}</View>
            ) : (
              <ScrollView
                style={styles.body}
                contentContainerStyle={{ paddingBottom: 24 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {step === "personal"
                  ? renderPersonal()
                  : step === "rates"
                  ? renderRates()
                  : renderDocuments()}
              </ScrollView>
            )}

            {renderFooter()}

            {/* Countersign (same dialog as the Employment Agreements page) */}
            {!!csTarget && (
              <CountersignModal
                agreement={csTarget}
                submitting={countersigning}
                onClose={() => setCsTarget(null)}
                onSubmit={submitCountersign}
              />
            )}

            {/* Visa status picker (staffoo) */}
            <Modal
              visible={showVisaModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowVisaModal(false)}
            >
              <TouchableOpacity
                style={styles.pickOverlay}
                activeOpacity={1}
                onPress={() => setShowVisaModal(false)}
              >
                <View style={styles.pickCard}>
                  <Text style={styles.pickTitle}>Select Visa Status</Text>
                  {VISA_OPTIONS.map((v) => (
                    <TouchableOpacity
                      key={v.value}
                      style={styles.pickRow}
                      onPress={() => {
                        setVisaStatus(v.value);
                        setShowVisaModal(false);
                        markDirty();
                      }}
                    >
                      <Text
                        style={[
                          styles.pickText,
                          v.value === visaStatus && {
                            color: COLORS.lime,
                            fontWeight: "700",
                          },
                        ]}
                      >
                        {v.label}
                      </Text>
                      {v.value === visaStatus && (
                        <Check size={16} color={COLORS.lime} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              </TouchableOpacity>
            </Modal>

            {/* Country of birth picker (staffoo) */}
            <Modal
              visible={showCountryModal}
              transparent
              animationType="fade"
              onRequestClose={() => setShowCountryModal(false)}
            >
              <View style={styles.pickOverlay}>
                <View style={[styles.pickCard, { maxHeight: "75%" }]}>
                  <Text style={styles.pickTitle}>Country of Birth</Text>
                  <TextInput
                    style={[styles.input, { marginBottom: 8 }]}
                    value={countrySearch}
                    onChangeText={setCountrySearch}
                    placeholder="Search country..."
                    placeholderTextColor={COLORS.textMuted}
                    autoCorrect={false}
                  />
                  <FlatList
                    data={STATIC_COUNTRIES.filter((c) =>
                      c.name
                        .toLowerCase()
                        .includes(countrySearch.toLowerCase()),
                    )}
                    keyExtractor={(item) => item.code}
                    keyboardShouldPersistTaps="handled"
                    renderItem={({ item }) => {
                      const on = originCountry === item.name;
                      return (
                        <TouchableOpacity
                          style={styles.pickRow}
                          onPress={() => {
                            setOriginCountry(item.name);
                            setShowCountryModal(false);
                            setCountrySearch("");
                            markDirty();
                          }}
                        >
                          <Text
                            style={[
                              styles.pickText,
                              on && { color: COLORS.lime, fontWeight: "700" },
                            ]}
                          >
                            {item.name}
                          </Text>
                          {on && <Check size={16} color={COLORS.lime} />}
                        </TouchableOpacity>
                      );
                    }}
                  />
                  <TouchableOpacity
                    style={[styles.btn, styles.btnGhost, { marginTop: 8 }]}
                    onPress={() => {
                      setShowCountryModal(false);
                      setCountrySearch("");
                    }}
                  >
                    <Text style={styles.btnGhostText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Modal>
          </View>
        </KeyboardAvoidingView>
        {/* toasts from the embedded Verification Forms show above the modal */}
        {(step === "forms" ||
          step === "agreement" ||
          (step === "documents" && isStaffoo)) && <Toast />}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },

  title: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },

  tab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  tabActive: {
    backgroundColor: COLORS.primaryGlow,
    borderColor: COLORS.primaryBorder,
  },
  tabText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  tabTextActive: { color: COLORS.text },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    backgroundColor: COLORS.card,
  },
  body: { flexGrow: 0 },
  selectInput: { flexDirection: "row", alignItems: "center" },
  pickOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 20,
  },
  pickCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 16,
  },
  pickTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 10,
  },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  pickText: { color: COLORS.textSecondary, fontSize: 14 },
  fieldWrap: { marginBottom: 14 },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 12 : 9,
    color: COLORS.text,
    fontSize: 14,
    justifyContent: "center",
  },
  inputDisabled: { opacity: 0.55 },
  hint: { color: COLORS.textMuted, fontSize: 11, marginTop: 6 },
  sectionHint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 12,
    lineHeight: 18,
  },
  error: { color: COLORS.danger, fontSize: 11, marginTop: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#fff" },
  listBox: {
    marginTop: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    overflow: "hidden",
  },
  listRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  listRowTitle: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  listRowSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  partnerChosen: { flexDirection: "row", alignItems: "center" },

  docRowTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  docRowSub: { fontSize: 11, marginTop: 2, fontWeight: "600" },
  smallBtn: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    marginTop: 4,
  },
  smallBtnText: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  statusPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 4,
  },

  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  uploadBtnText: { color: COLORS.textSecondary, fontSize: 12, flex: 1 },
  rowGap: { flexDirection: "row", gap: 10, marginTop: 6 },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 26 : 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  btn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  btnPrimary: { backgroundColor: COLORS.primary },
  btnPrimaryText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  btnGhost: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  btnGhostText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  btnDisabled: { opacity: 0.45 },
  agrCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.card,
  },
  agrIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primaryGlow,
  },
  agrNumber: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  agrMeta: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  agrBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: COLORS.successBg,
  },
  agrBadgeText: { color: COLORS.success, fontSize: 11, fontWeight: "800" },
  agrPdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
  },
  agrPdfBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  agrSection: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginTop: 18,
    marginBottom: 8,
  },
  agrEmpty: {
    alignItems: "center",
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  agrEmptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 12,
    textAlign: "center",
  },
  agrEmptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 8,
  },
  agrEmptyBtn: { alignSelf: "stretch" },
  agrOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  agrOutlineBtnText: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  agrAttachRow: { gap: 8 },
  agrAttach: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  agrAttachText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    flexShrink: 1,
  },
  agrSigned: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 16,
  },
  agrSignedText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1,
  },
  ratesToggle: {
    flexDirection: "row",
    alignSelf: "flex-start",
    padding: 3,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 14,
  },
  ratesToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  ratesToggleBtnOn: { backgroundColor: COLORS.primaryGlow },
  ratesToggleText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  missingBanner: {
    backgroundColor: "rgba(245,166,35,0.12)",
    borderWidth: 1,
    borderColor: "rgba(245,166,35,0.35)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  missingTitle: { color: COLORS.warning, fontSize: 13, fontWeight: "800" },
  missingText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 18,
  },
  statusBadge: {
    marginLeft: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  rateCardHead: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  rateLabel: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  rateTime: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  rateCol: { flex: 1, alignItems: "flex-end" },
  rateColHead: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  rateVal: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },
  sheetWrap: { width: "100%", maxHeight: "96%" },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: "100%",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  tabs: { flexDirection: "row", gap: 8, marginBottom: 8 },

  docRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
  },

  pGroup: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    marginBottom: 12,
    overflow: "hidden",
  },
  pGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    gap: 8,
    backgroundColor: "rgba(8,127,114,0.10)",
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
  },
  pGroupIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  pGroupTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  pDocRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  pDocIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  pDocMeta: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  pViewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.primaryGlow,
    marginRight: 6,
  },
  pViewBtnText: { color: COLORS.lime, fontSize: 12, fontWeight: "700" },
  pEditBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  pStateHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    marginBottom: 2,
  },
  pStateHeadingText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  docSection: { marginBottom: 14 },
  docSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  docSectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  docSectionSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  docSectionPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  stateGroupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  stateGroupTitle: { color: COLORS.lime, fontSize: 13, fontWeight: "800" },

  docPanel: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 10,
  },
  docPanelTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 8,
  },
});
