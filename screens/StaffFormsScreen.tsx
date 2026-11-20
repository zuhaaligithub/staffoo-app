// import React, { useState, useEffect, useRef } from "react";
// import ReactNativeBlobUtil from "react-native-blob-util";
// import {
//   View,
//   Text,
//   TextInput,
//   TouchableOpacity,
//   StyleSheet,
//   ScrollView,
//   SafeAreaView,
//   StatusBar,
//   ActivityIndicator,
//   Modal,
//   Platform,
//   Animated,
//   Linking,
//   Alert,
// } from "react-native";

// import RNFS from "react-native-fs";
// import {
//   ArrowLeft,
//   ChevronDown,
//   FileText,
//   Building2,
//   BadgeCheck,
//   Send,
//   X,
//   Check,
//   Lock,
//   Download,
//   RotateCcw,
//   Trash2,
// } from "lucide-react-native";
// import FileViewer from "react-native-file-viewer";
// import AsyncStorage from "@react-native-async-storage/async-storage";
// import Toast from "react-native-toast-message";
// import { getUserProfile, uploadFile } from "../services/authApi";
// import DateTimePicker from "@react-native-community/datetimepicker";
// import SignatureScreen from "react-native-signature-canvas";
// import axios from "axios";
// import { generatePDF as pdfConvert } from "react-native-html-to-pdf";
// import * as DocumentPicker from "@react-native-documents/picker";
// import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
// import {
//   extractDocumentText,
//   findDatesInText,
//   normalizeForMatch,
//   textContainsDocumentNumber,
//   textHasAnyDate,
// } from "./utils/documentOcr";
// import { evaluateDocumentText } from "./utils/documentValidationRules";
// import { CommonActions } from "@react-navigation/native";

// // const BASE_URL = "https://apis.staffoo.com.au";
// const BASE_URL = "https://apis-staging.staffoo.com.au";
// const GOOGLE_API_KEY = "AIzaSyCS-DB39Kk-Z25C5GWymVGshXIALbjXPGY";
// const BRAND = "#087F72";
// const BRAND_DARK = "#050807";
// const BRAND_LIGHT = "#050807";
// const ACCENT = "#0047FF";
// const SUCCESS = "#A6BE4E";
// const ERROR = "#EF4444";
// const GRAY_BG = "#050807";
// const CARD_BG = "#050807";

// type StaffTab = "tfn" | "super" | "onboarding";

// type DocKey = "passport" | "security" | "firstAid";

// type FormUrls = {
//   tfn?: string;
//   super_form?: string;
//   onboarding?: string;
// };

// type PlaceSuggestion = {
//   place_id: string;
//   description: string;
// };

// const StaffFormsScreen = ({ navigation }: any) => {
//   const [activeStaffTab, setActiveStaffTab] = useState<StaffTab>("onboarding");
//   const [userId, setUserId] = useState<number | string | null>(null);
//   const [loading, setLoading] = useState(false);
//   const [fetching, setFetching] = useState(true);
//   const tabAnim = useRef(new Animated.Value(0)).current;
//   const [tabLoading, setTabLoading] = useState(false);
//   const [tfnNumber, setTfnNumber] = useState("");
//   const [tfnTitle, setTfnTitle] = useState("");
//   const [tfnFullName, setTfnFullName] = useState("");
//   const [tfnPrevName, setTfnPrevName] = useState("");
//   const [tfnDob, setTfnDob] = useState("");
//   const [tfnDobBackend, setTfnDobBackend] = useState("");
//   const [tfnAddress, setTfnAddress] = useState("");
//   const [basisOfPayment, setBasisOfPayment] = useState<string | null>(null);
//   const [australianResident, setAustralianResident] = useState<string | null>(
//     null,
//   );
//   const signatureRef = useRef<any>(null);
//   // Text scanned from each attached document + the number/expiry it was
//   // last verified against (used by the number / expiry ↔ file check)
//   const docTextRef = useRef<Partial<Record<DocKey, string>>>({});
//   const verifiedSigRef = useRef<Partial<Record<DocKey, string>>>({});
//   const [claimTaxFree, setClaimTaxFree] = useState<string | null>(null);
//   const [hasDebt, setHasDebt] = useState<string | null>(null);
//   const [signatureTfn, setSignatureTfn] = useState("");
//   const [dateTfn, setDateTfn] = useState("");
//   const [dateTfnBackend, setDateTfnBackend] = useState("");
//   const [tfnAddressSuggestions, setTfnAddressSuggestions] = useState<
//     PlaceSuggestion[]
//   >([]);
//   const [showTfnSuggestions, setShowTfnSuggestions] = useState(false);
//   const [onboardAddressSuggestions, setOnboardAddressSuggestions] = useState<
//     PlaceSuggestion[]
//   >([]);
//   const [showOnboardSuggestions, setShowOnboardSuggestions] = useState(false);
//   const addressDebounceRef = useRef<any>(null);
//   const [superFullName, setSuperFullName] = useState("");
//   const [superEmployeeNumber, setSuperEmployeeNumber] = useState("");
//   const [fundChoice, setFundChoice] = useState<"own" | "employer">("employer");
//   const [superFundName, setSuperFundName] = useState("");
//   const [superFundAbn, setSuperFundAbn] = useState("");
//   const [superFundUsi, setSuperFundUsi] = useState("");
//   const [superMemberNumber, setSuperMemberNumber] = useState("");
//   const [signatureSuper, setSignatureSuper] = useState("");
//   const [dateSuper, setDateSuper] = useState("");
//   const [dateSuperBackend, setDateSuperBackend] = useState("");
//   const [formUrls, setFormUrls] = useState<FormUrls>({});
//   const [onboardTfn, setOnboardTfn] = useState("");
//   const [onboardSuperFundName, setOnboardSuperFundName] = useState("");
//   const [onboardSuperUsi, setOnboardSuperUsi] = useState("");
//   const [onboardMemberNumber, setOnboardMemberNumber] = useState("");
//   const [onboardFullName, setOnboardFullName] = useState("");
//   const [onboardMobile, setOnboardMobile] = useState("");
//   const [onboardEmail, setOnboardEmail] = useState("");
//   const [onboardAddress, setOnboardAddress] = useState("");
//   const [passportNumber, setPassportNumber] = useState("");
//   const [passportCountry, setPassportCountry] = useState("Australia");
//   const [onboardDob, setOnboardDob] = useState("");
//   const [passportExpiry, setPassportExpiry] = useState("");
//   const [securityExpiry, setSecurityExpiry] = useState("");
//   const [firstAidExpiry, setFirstAidExpiry] = useState("");
//   const [onboardDobBackend, setOnboardDobBackend] = useState("");
//   const [passportExpiryBackend, setPassportExpiryBackend] = useState("");
//   const [securityExpiryBackend, setSecurityExpiryBackend] = useState("");
//   const [firstAidExpiryBackend, setFirstAidExpiryBackend] = useState("");
//   const [workRights, setWorkRights] = useState<string | null>(null);
//   const [otherVisaType, setOtherVisaType] = useState("");
//   const [residentialStatus, setResidentialStatus] = useState<string | null>(
//     null,
//   );
//   const [verifyingSecurity, setVerifyingSecurity] = useState(false);
//   const [isSecurityVerified, setIsSecurityVerified] = useState(false);
//   const [staffState, setStaffState] = useState("");
//   const [idChecks, setIdChecks] = useState({
//     primary_id: false,
//     drivers_license: false,
//     security_license: false,
//     medicare_or_utility: false,
//   });
//   const [bankName, setBankName] = useState("");
//   const [bsb, setBsb] = useState("");
//   const [accountNumber, setAccountNumber] = useState("");
//   const [securityLicence, setSecurityLicence] = useState("");
//   const [firstAidNumber, setFirstAidNumber] = useState("");

//   const [signatureOnboard, setSignatureOnboard] = useState("");
//   const [dateOnboard, setDateOnboard] = useState("");
//   const [dateOnboardBackend, setDateOnboardBackend] = useState("");
//   const [superConfirmation, setSuperConfirmation] = useState(false);

//   const [passportDoc, setPassportDoc] = useState("");
//   const [passportDocName, setPassportDocName] = useState("");
//   const [passportDocUploading, setPassportDocUploading] = useState(false);
//   const [showCustomAlert, setShowCustomAlert] = useState(false);
//   const [securityLicenseDoc, setSecurityLicenseDoc] = useState("");
//   const [securityLicenseDocName, setSecurityLicenseDocName] = useState("");
//   const [securityLicenseDocUploading, setSecurityLicenseDocUploading] =
//     useState(false);

//   const [firstAidDoc, setFirstAidDoc] = useState("");
//   const [firstAidDocName, setFirstAidDocName] = useState("");
//   const [firstAidDocUploading, setFirstAidDocUploading] = useState(false);

//   const [showTitleModal, setShowTitleModal] = useState(false);
//   const [showDatePicker, setShowDatePicker] = useState(false);
//   const [selectedDateField, setSelectedDateField] = useState<string | null>(
//     null,
//   );
//   const [showSignatureModal, setShowSignatureModal] = useState(false);
//   const [currentSignatureField, setCurrentSignatureField] = useState<
//     "tfn" | "super" | "onboard" | null
//   >(null);

//   // ── Step-flow state: tracks whether each tab has been successfully saved.
//   // Flow order is Onboarding → TFN → Superannuation. Saving a tab unlocks
//   // the next one and, for Onboarding/TFN, auto-navigates there.
//   const [tfnSaved, setTfnSaved] = useState(false);
//   const [superSaved, setSuperSaved] = useState(false);
//   const [onboardingSaved, setOnboardingSaved] = useState(false);

//   // ── Profile activation state ────────────────────────────────────────────
//   // `profileActivated` becomes true exactly once: when the user has
//   // completed all three forms AND tapped "Finish" on the completion alert.
//   // It is persisted to AsyncStorage under a per-user key so it survives
//   // logout/login and revisiting this screen, and it permanently suppresses
//   // the completion alert from then on — including after later edits to any
//   // of the three forms.
//   const [profileActivated, setProfileActivated] = useState(false);

//   // ── Dirty-tracking: baseline snapshot of each tab's fields, captured
//   // right after that tab finishes loading (from server) or right after a
//   // successful save. If the live fields drift from the baseline while the
//   // tab is marked "saved", we flip it back to unsaved so the Save button
//   // reappears instead of "Next".
//   const tfnSnapshotRef = useRef<string | null>(null);
//   const superSnapshotRef = useRef<string | null>(null);
//   const onboardSnapshotRef = useRef<string | null>(null);

//   const Api_Url = "https://apis.thescouts.com.au/api";
//   const titleOptions = ["Mr", "Mrs", "Miss"];
//   const autoFullName = tfnFullName;

//   const fetchAddressSuggestions = async (
//     text: string,
//     setSuggestions: (s: PlaceSuggestion[]) => void,
//     setShow: (v: boolean) => void,
//   ) => {
//     if (!text || text.length < 3) {
//       setSuggestions([]);
//       setShow(false);
//       return;
//     }

//     try {
//       const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
//         text,
//       )}&components=country:au&language=en&key=${GOOGLE_API_KEY}`;

//       const res = await axios.get(url);

//       const predictions: PlaceSuggestion[] =
//         res.data?.predictions?.map((p: any) => ({
//           place_id: p.place_id,
//           description: p.description,
//         })) || [];

//       setSuggestions(predictions);
//       setShow(predictions.length > 0);
//     } catch (e) {
//       console.error("Google Places Error:", e);
//       setSuggestions([]);
//       setShow(false);
//     }
//   };

//   const handleTfnAddressChange = (text: string) => {
//     setTfnAddress(text);
//     if (addressDebounceRef.current) clearTimeout(addressDebounceRef.current);
//     addressDebounceRef.current = setTimeout(() => {
//       fetchAddressSuggestions(
//         text,
//         setTfnAddressSuggestions,
//         setShowTfnSuggestions,
//       );
//     }, 400);
//   };

//   const handleOnboardAddressChange = (text: string) => {
//     setOnboardAddress(text);
//     if (addressDebounceRef.current) clearTimeout(addressDebounceRef.current);
//     addressDebounceRef.current = setTimeout(() => {
//       fetchAddressSuggestions(
//         text,
//         setOnboardAddressSuggestions,
//         setShowOnboardSuggestions,
//       );
//     }, 400);
//   };

//   useEffect(() => {
//     const loadAllFormData = async () => {
//       if (userId && activeStaffTab) {
//         resetAllFields();
//         setTabLoading(true);
//         await getStaffInfo(userId); // ← defaults first (name, address, dob, idChecks, etc.)
//         await fetchFormData(userId); // ← saved form data overrides defaults where present
//         applyDefaultSignedDate();
//         setTabLoading(false);
//       }
//     };

//     loadAllFormData();

//     const unsubscribe = navigation.addListener("focus", () => {
//       loadAllFormData();
//     });

//     return unsubscribe;
//   }, [activeStaffTab, userId, navigation]);

//   const applyDefaultSignedDate = () => {
//     const { display, backend } = getTodayParts();

//     setDateTfnBackend((prev) => {
//       if (!prev) setDateTfn(display);
//       return prev || backend;
//     });
//     setDateSuperBackend((prev) => {
//       if (!prev) setDateSuper(display);
//       return prev || backend;
//     });
//     setDateOnboardBackend((prev) => {
//       if (!prev) setDateOnboard(display);
//       return prev || backend;
//     });
//   };

//   useEffect(() => {
//     const init = async () => {
//       try {
//         const storedUser = await AsyncStorage.getItem("user");
//         if (!storedUser) return;

//         const parsed = JSON.parse(storedUser);
//         setUserId(parsed.id);
//         // Check activation status as early as possible so no stale
//         // "not activated" render can ever trigger the completion alert.
//         await syncActivationStatus(parsed.id);
//         await getStaffInfo(parsed.id);
//       } catch (e) {
//         console.log("Profile load error:", e);
//       }
//       setFetching(false);
//     };

//     init();
//   }, []);

//   // ══════════════════ Profile activation helpers ══════════════════
//   // Resolves whether this user's profile has already been activated.
//   // Source of truth #1: local persisted flag (works offline, survives a
//   // normal logout that only clears the auth token / user object, and
//   // survives revisiting this screen or switching tabs).
//   // Source of truth #2 (optional/best-effort): a server-provided flag on
//   // the staff record, in case the backend later starts returning one. If
//   // found, it's mirrored into AsyncStorage so subsequent checks are local.
//   // This function only ever moves profileActivated from false → true; it
//   // never resets an already-activated profile back to inactive.
//   const syncActivationStatus = async (
//     id: number | string,
//     serverData?: Record<string, any>,
//   ): Promise<boolean> => {
//     try {
//       const stored = await AsyncStorage.getItem(`profile_activated_${id}`);
//       if (stored === "true") {
//         setProfileActivated(true);
//         return true;
//       }

//       const serverActivated = !!(
//         serverData?.profile_activated ||
//         serverData?.is_profile_active ||
//         serverData?.profile_status === "active" ||
//         serverData?.staff?.profile_activated
//       );

//       if (serverActivated) {
//         await AsyncStorage.setItem(`profile_activated_${id}`, "true");
//         setProfileActivated(true);
//         return true;
//       }

//       return false;
//     } catch (e) {
//       console.log("syncActivationStatus error:", e);
//       return false;
//     }
//   };

//   // Called only when the user taps "Finish" on the one-time completion
//   // alert. Persists activation locally (and best-effort on the server if
//   // an endpoint exists), then navigates to the Profile page.
//   const handleActivateProfile = async () => {
//     if (!userId) return;
//     try {
//       setLoading(true);
//       const token = await getToken();

//       try {
//         await axios.post(
//           `${BASE_URL}/api/activate-profile`,
//           { user_id: userId },
//           { headers: { Authorization: `Bearer ${token}` } },
//         );
//       } catch (apiErr) {
//         // Best-effort only: even if this endpoint doesn't exist yet or
//         // fails, we still persist locally so the alert never reappears.
//         console.log("activate-profile API error:", apiErr);
//       }

//       await AsyncStorage.setItem(`profile_activated_${userId}`, "true");
//       setProfileActivated(true);

//       navigation.dispatch(
//         CommonActions.navigate({
//           name: "MainTabs",
//           params: { screen: "Profile" },
//         }),
//       );
//     } catch (err) {
//       console.log("Profile activation error:", err);
//       Toast.show({
//         type: "error",
//         text1: "Could not activate profile",
//         text2: "Please try again.",
//       });
//     } finally {
//       setLoading(false);
//     }
//   };

//   const showCompletionAlert = () => {
//     setShowCustomAlert(true);
//   };
//   // ══════════════════ Dirty-tracking snapshots ══════════════════
//   const buildTfnSnapshot = () =>
//     JSON.stringify({
//       tfnNumber,
//       tfnTitle,
//       tfnFullName,
//       tfnPrevName,
//       tfnAddress,
//       basisOfPayment,
//       australianResident,
//       claimTaxFree,
//       hasDebt,
//       signatureTfn,
//     });

//   const buildSuperSnapshot = () =>
//     JSON.stringify({
//       superFullName,
//       superEmployeeNumber,
//       fundChoice,
//       superFundName,
//       superFundAbn,
//       superFundUsi,
//       superMemberNumber,
//       signatureSuper,
//       superConfirmation,
//     });

//   const buildOnboardSnapshot = () =>
//     JSON.stringify({
//       onboardFullName,
//       onboardMobile,
//       onboardAddress,
//       passportNumber,
//       passportCountry,
//       passportExpiryBackend,
//       workRights,
//       otherVisaType,
//       onboardTfn,
//       onboardSuperFundName,
//       onboardSuperUsi,
//       onboardMemberNumber,
//       bankName,
//       bsb,
//       accountNumber,
//       securityLicence,
//       securityExpiryBackend,
//       firstAidNumber,
//       firstAidExpiryBackend,
//       passportDoc,
//       securityLicenseDoc,
//       firstAidDoc,
//       signatureOnboard,
//     });

//   // Capture a fresh baseline for whichever tab just finished loading from
//   // the server. tabLoading only toggles during the load flow, so this never
//   // fires while the user is simply typing.
//   useEffect(() => {
//     if (tabLoading) return;
//     if (activeStaffTab === "tfn") {
//       tfnSnapshotRef.current = buildTfnSnapshot();
//     } else if (activeStaffTab === "super") {
//       superSnapshotRef.current = buildSuperSnapshot();
//     } else if (activeStaffTab === "onboarding") {
//       onboardSnapshotRef.current = buildOnboardSnapshot();
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [tabLoading]);

//   // If a tab is marked "saved" but its fields have drifted from the last
//   // saved baseline, flip it back to unsaved so the Save button reappears.
//   useEffect(() => {
//     if (tabLoading || tfnSnapshotRef.current === null) return;
//     if (tfnSaved && buildTfnSnapshot() !== tfnSnapshotRef.current) {
//       setTfnSaved(false);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [
//     tfnNumber,
//     tfnTitle,
//     tfnFullName,
//     tfnPrevName,
//     tfnAddress,
//     basisOfPayment,
//     australianResident,
//     claimTaxFree,
//     hasDebt,
//     signatureTfn,
//   ]);

//   useEffect(() => {
//     if (tabLoading || superSnapshotRef.current === null) return;
//     if (superSaved && buildSuperSnapshot() !== superSnapshotRef.current) {
//       setSuperSaved(false);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [
//     superFullName,
//     superEmployeeNumber,
//     fundChoice,
//     superFundName,
//     superFundAbn,
//     superFundUsi,
//     superMemberNumber,
//     signatureSuper,
//     superConfirmation,
//   ]);

//   useEffect(() => {
//     if (tabLoading || onboardSnapshotRef.current === null) return;
//     if (
//       onboardingSaved &&
//       buildOnboardSnapshot() !== onboardSnapshotRef.current
//     ) {
//       setOnboardingSaved(false);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [
//     onboardFullName,
//     onboardMobile,
//     onboardAddress,
//     passportNumber,
//     passportCountry,
//     passportExpiryBackend,
//     workRights,
//     otherVisaType,
//     onboardTfn,
//     onboardSuperFundName,
//     onboardSuperUsi,
//     onboardMemberNumber,
//     bankName,
//     bsb,
//     accountNumber,
//     securityLicence,
//     securityExpiryBackend,
//     firstAidNumber,
//     firstAidExpiryBackend,
//     passportDoc,
//     securityLicenseDoc,
//     firstAidDoc,
//     signatureOnboard,
//   ]);

//   const getStaffInfo = async (staffId: number | string) => {
//     try {
//       const token = await getToken();

//       const response = await axios.get(
//         `${BASE_URL}/api/get-staff-info/${staffId}`,
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//           },
//         },
//       );

//       const data = response.data?.data || {};

//       // Keep the activation flag in sync in case the backend exposes one
//       // (never flips an already-activated profile back to inactive).
//       await syncActivationStatus(staffId, data);

//       if (data.name) {
//         const fullName = data.name.trim();
//         setTfnFullName(fullName);
//         setSuperFullName(fullName);
//         setOnboardFullName(fullName);
//       }
//       if (data.email) {
//         setOnboardEmail(data.email);
//       }
//       if (data.phone) {
//         setOnboardMobile(data.phone);
//       }
//       if (data.address) {
//         setTfnAddress(data.address);
//         setOnboardAddress(data.address);
//       }
//       const rawState =
//         data.state ||
//         data.staff?.state ||
//         data.contractor?.state ||
//         data.address_state ||
//         "";
//       if (rawState) {
//         setStaffState(rawState);
//       }
//       const dobRaw = data.date_of_birth;
//       if (dobRaw) {
//         const formattedDob = formatDateToDDMMYYYY(dobRaw);
//         setTfnDob(formattedDob);
//         setTfnDobBackend(dobRaw);
//         setOnboardDob(formattedDob);
//         setOnboardDobBackend(dobRaw);
//       }
//       if (data.passport_no) {
//         setPassportNumber(data.passport_no);
//       }
//       if (data.passport_expiry) {
//         setPassportExpiry(formatDateToDDMMYYYY(data.passport_expiry));
//         setPassportExpiryBackend(data.passport_expiry);
//       }
//       if (data.passport_attachment) {
//         setPassportDoc(data.passport_attachment);
//         setPassportDocName(data.passport_attachment);
//       }

//       if (data.security_license_no) {
//         setSecurityLicence(data.security_license_no);
//       }
//       if (data.security_license_expiry) {
//         setSecurityExpiry(formatDateToDDMMYYYY(data.security_license_expiry));
//         setSecurityExpiryBackend(data.security_license_expiry);
//         // Lock the expiry since it already exists from server
//         if (data.security_license_no) {
//           setIsSecurityVerified(true);
//         }
//       }
//       if (data.security_license_file) {
//         setSecurityLicenseDoc(data.security_license_file);
//         setSecurityLicenseDocName(data.security_license_file);
//       }
//       if (data.first_aid_no) {
//         setFirstAidNumber(data.first_aid_no);
//       }
//       if (data.first_aid_expiry) {
//         setFirstAidExpiry(formatDateToDDMMYYYY(data.first_aid_expiry));
//         setFirstAidExpiryBackend(data.first_aid_expiry);
//       }
//       if (data.first_aid_file) {
//         setFirstAidDoc(data.first_aid_file);
//         setFirstAidDocName(data.first_aid_file);
//       }
//       setIdChecks((prev) => ({
//         primary_id:
//           !!(data.passport_checkbox || data.passport_no) || prev.primary_id,
//         drivers_license:
//           !!(data.driving_license_checkbox || data.driving_license_no) ||
//           prev.drivers_license,
//         security_license:
//           !!(data.security_license_checkbox || data.security_license_no) ||
//           prev.security_license,

//         medicare_or_utility: prev.medicare_or_utility,
//       }));
//     } catch (error) {
//       console.log("get-staff-info error", error);
//     }
//   };

//   // Programmatic tab change used right after a successful save. It bypasses
//   // the lock checks below since the flow requirement that unlocks the next
//   // tab has just been satisfied.
//   const goToTabDirect = (tab: StaffTab) => {
//     setActiveStaffTab(tab);
//     Animated.spring(tabAnim, {
//       toValue: 1,
//       useNativeDriver: true,
//       tension: 100,
//       friction: 8,
//     }).start(() => tabAnim.setValue(0));
//   };

//   // Central place to move between tabs via the tab bar. Enforces the
//   // Onboarding → TFN → Superannuation order and drives the tab-switch
//   // animation.
//   const goToTab = (tab: StaffTab) => {
//     goToTabDirect(tab);
//   };
//   // Header back button: from Superannuation, go straight to the Profile
//   // page instead of the previous screen in the stack.
//   const handleBackPress = () => {
//     if (activeStaffTab === "super") {
//       navigation.dispatch(
//         CommonActions.navigate({
//           name: "MainTabs",
//           params: { screen: "Profile" },
//         }),
//       );
//       return;
//     }
//     navigation.goBack();
//   };

//   const openDatePicker = (field: string) => {
//     setSelectedDateField(field);
//     setShowDatePicker(true);
//   };

//   const handleDateChange = (event: any, selectedDate?: Date) => {
//     setShowDatePicker(false);
//     if (!selectedDate || !selectedDateField) return;
//     const dd = ("0" + selectedDate.getDate()).slice(-2);
//     const mm = ("0" + (selectedDate.getMonth() + 1)).slice(-2);
//     const yyyy = selectedDate.getFullYear();
//     const display = `${dd}/${mm}/${yyyy}`;
//     const backend = selectedDate.toISOString().split("T")[0];

//     switch (selectedDateField) {
//       case "tfnDob":
//         setTfnDob(display);
//         setTfnDobBackend(backend);
//         break;
//       case "onboardDob":
//         setOnboardDob(display);
//         setOnboardDobBackend(backend);
//         break;
//       case "dateTfn":
//         setDateTfn(display);
//         setDateTfnBackend(backend);
//         break;
//       case "dateSuper":
//         setDateSuper(display);
//         setDateSuperBackend(backend);
//         break;
//       case "dateOnboard":
//         setDateOnboard(display);
//         setDateOnboardBackend(backend);
//         break;
//       case "passportExp":
//         setPassportExpiry(display);
//         setPassportExpiryBackend(backend);
//         break;
//       case "faExp":
//         setFirstAidExpiry(display);
//         setFirstAidExpiryBackend(backend);
//         break;
//     }
//   };

//   const openSignature = (f: "tfn" | "super" | "onboard") => {
//     setCurrentSignatureField(f);
//     setShowSignatureModal(true);
//   };

//   const handleVerifySecurityLicence = async () => {
//     if (!securityLicence.trim()) {
//       Toast.show({
//         type: "error",
//         text1: "Please enter Security Licence Number",
//         position: "bottom",
//       });
//       return;
//     }

//     let userState = staffState;
//     if (!userState) {
//       try {
//         const uid = userId || (await AsyncStorage.getItem("@user_id"));
//         if (uid) {
//           const token = await getToken();
//           const res = await axios.get(`${BASE_URL}/api/get-staff-info/${uid}`, {
//             headers: { Authorization: `Bearer ${token}` },
//           });
//           const data = res.data?.data || {};
//           userState =
//             data.state ||
//             data.staff?.state ||
//             data.contractor?.state ||
//             data.address_state ||
//             "";
//           if (userState) setStaffState(userState);
//         }
//       } catch (e) {
//         console.log("Failed to re-fetch state:", e);
//       }
//     }

//     if (!userState) {
//       Toast.show({
//         type: "error",
//         text1: "State is required",
//         text2: "Please add your State in Profile first",
//         position: "bottom",
//       });
//       return;
//     }

//     try {
//       setVerifyingSecurity(true);

//       const token = await getToken();
//       const payload = {
//         document_type: "Security License",
//         license_number: securityLicence.trim(),
//         state: userState,
//       };

//       const response = await axios.post(
//         `${Api_Url}/documents-online-verification-staffoo`,
//         payload,
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         },
//       );

//       const data = response?.data;

//       if (data?.success === false) {
//         setIsSecurityVerified(false);
//         Toast.show({
//           type: "error",
//           text1: data?.message || "Verification failed",
//         });
//         return;
//       }

//       const expiryRaw =
//         data?.expiry ||
//         data?.expiry_date ||
//         data?.document_expiry ||
//         data?.data?.expiry ||
//         data?.data?.expiry_date;

//       if (expiryRaw) {
//         const dateObj = parseApiExpiryDate(expiryRaw);
//         if (dateObj) {
//           const dd = String(dateObj.getDate()).padStart(2, "0");
//           const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
//           const yyyy = dateObj.getFullYear();
//           const displayDate = `${dd}/${mm}/${yyyy}`;
//           const backendDate = `${yyyy}-${mm}-${dd}`;

//           setSecurityExpiry(displayDate);
//           setSecurityExpiryBackend(backendDate);
//           setIsSecurityVerified(true);

//           Toast.show({
//             type: "success",
//             text1: "✓ Security Licence verified successfully!",
//           });
//           return;
//         }

//         // Not a date (e.g. "current, pending renewal") → show the text as-is
//         const expiryText = String(expiryRaw).trim();
//         if (expiryText) {
//           setSecurityExpiry(expiryText);
//           setSecurityExpiryBackend(expiryText);
//           setIsSecurityVerified(true);

//           Toast.show({
//             type: "success",
//             text1: "✓ Security Licence verified successfully!",
//           });
//           return;
//         }
//       }

//       Toast.show({
//         type: "error",
//         text1: "Verification successful but could not retrieve expiry date",
//       });
//       setIsSecurityVerified(false);
//     } catch (error: any) {
//       console.error("Security Verify Error:", error);
//       Toast.show({
//         type: "error",
//         text1: error?.response?.data?.message || "Verification failed",
//       });
//       setIsSecurityVerified(false);
//     } finally {
//       setVerifyingSecurity(false);
//     }
//   };

//   const parseApiExpiryDate = (value: string): Date | null => {
//     if (!value) return null;

//     const ddmmyyyy = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
//     if (ddmmyyyy) {
//       const [, dd, mm, yyyy] = ddmmyyyy;
//       const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
//       return isNaN(d.getTime()) ? null : d;
//     }

//     const yyyymmdd = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
//     if (yyyymmdd) {
//       const [, yyyy, mm, dd] = yyyymmdd;
//       const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
//       return isNaN(d.getTime()) ? null : d;
//     }

//     const d = new Date(value);
//     return isNaN(d.getTime()) ? null : d;
//   };

//   const handleSaveSignature = async (signature: string) => {
//     try {
//       if (!signature || signature.length < 100) {
//         Toast.show({ type: "error", text1: "Invalid signature" });
//         return;
//       }
//       setLoading(true);
//       const base64Data = signature.replace("data:image/png;base64,", "");
//       const filePath = `${
//         RNFS.CachesDirectoryPath
//       }/signature_${Date.now()}.png`;
//       await RNFS.writeFile(filePath, base64Data, "base64");
//       const file = {
//         uri: Platform.OS === "ios" ? `file://${filePath}` : filePath,
//         type: "image/png",
//         name: `signature_${Date.now()}.png`,
//       };
//       const uploadResponse = await uploadFile(file);
//       const uploadedSignature =
//         uploadResponse?.url || uploadResponse?.file || uploadResponse?.path;
//       if (!uploadedSignature) throw new Error("Signature upload failed");

//       // today's date, used only if the field isn't already populated (e.g. from API)
//       const now = new Date();
//       const todayDisplay = `${String(now.getDate()).padStart(2, "0")}/${String(
//         now.getMonth() + 1,
//       ).padStart(2, "0")}/${now.getFullYear()}`;
//       const todayBackend = now.toISOString().split("T")[0];

//       if (currentSignatureField === "tfn") {
//         setSignatureTfn(uploadedSignature);
//         if (!dateTfnBackend) {
//           const { display, backend } = getTodayParts();
//           setDateTfn(display);
//           setDateTfnBackend(backend);
//         }
//       }
//       if (currentSignatureField === "super") {
//         setSignatureSuper(uploadedSignature);
//         if (!dateSuperBackend) {
//           const { display, backend } = getTodayParts();
//           setDateSuper(display);
//           setDateSuperBackend(backend);
//         }
//       }
//       if (currentSignatureField === "onboard") {
//         setSignatureOnboard(uploadedSignature);
//         if (!dateOnboardBackend) {
//           const { display, backend } = getTodayParts();
//           setDateOnboard(display);
//           setDateOnboardBackend(backend);
//         }
//       }

//       setShowSignatureModal(false);
//       Toast.show({
//         type: "success",
//         text1: "✓ Signature uploaded successfully",
//       });
//     } catch (error: any) {
//       Toast.show({
//         type: "error",
//         text1: "Upload failed",
//         text2: error.message,
//       });
//     } finally {
//       setLoading(false);
//     }
//   };
//   const getTodayParts = () => {
//     const now = new Date();
//     const display = `${String(now.getDate()).padStart(2, "0")}/${String(
//       now.getMonth() + 1,
//     ).padStart(2, "0")}/${now.getFullYear()}`;
//     const backend = now.toISOString().split("T")[0];
//     return { display, backend };
//   };

//   const getToken = async () =>
//     (await AsyncStorage.getItem("@auth_token")) ||
//     (await AsyncStorage.getItem("auth_token")) ||
//     (await AsyncStorage.getItem("@token"));

//   /* ───────── Document number / expiry ↔ uploaded file check ───────── */

//   const OCR_TIMEOUT_MS = 60000;
//   const UNREADABLE_MSG =
//     "We could not read the uploaded file. Please upload a clearer photo or PDF.";

//   /** "dd/mm/yyyy" (as shown in the form) → "yyyy-mm-dd" */
//   const displayToDateKey = (value: string): string | null => {
//     const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((value || "").trim());
//     return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
//   };

//   /** Reads the text of a local photo / PDF. Returns null when unreadable. */
//   const readFileText = async (
//     uri: string,
//     type?: string | null,
//   ): Promise<string | null> => {
//     let timer: ReturnType<typeof setTimeout> | undefined;
//     try {
//       return await Promise.race<string>([
//         extractDocumentText(uri, type),
//         new Promise<string>((_, reject) => {
//           timer = setTimeout(
//             () => reject(new Error("timeout")),
//             OCR_TIMEOUT_MS,
//           );
//         }),
//       ]);
//     } catch (e) {
//       console.log("Document OCR failed:", e);
//       return null;
//     } finally {
//       if (timer) clearTimeout(timer);
//     }
//   };

//   /** The number is accepted when it (or its digits without a leading
//    *  state / letter prefix such as "VIC 123456" → "123456") is in the text. */
//   const numberFoundInText = (text: string, number: string): boolean => {
//     if (textContainsDocumentNumber(text, number)) return true;
//     const withoutPrefix = number.trim().replace(/^[A-Za-z]{1,3}[\s-]*/, "");
//     return (
//       normalizeForMatch(withoutPrefix).length >= 5 &&
//       textContainsDocumentNumber(text, withoutPrefix)
//     );
//   };

//   const getDocValues = (key: DocKey) => {
//     if (key === "passport") {
//       return {
//         label: "Passport",
//         typeKey: "passport",
//         number: passportNumber.trim(),
//         expiry: passportExpiry,
//         checkExpiry: true,
//         storedName: passportDoc,
//       };
//     }
//     if (key === "security") {
//       return {
//         label: "Security Licence",
//         typeKey: "security_license",
//         number: securityLicence.trim(),
//         expiry: securityExpiry,
//         // expiry comes from the online licence verification (locked field)
//         checkExpiry: false,
//         storedName: securityLicenseDoc,
//       };
//     }
//     return {
//       label: "First Aid",
//       typeKey: "first_aid",
//       number: firstAidNumber.trim(),
//       expiry: firstAidExpiry,
//       checkExpiry: true,
//       storedName: firstAidDoc,
//     };
//   };

//   /**
//    * Compares the typed document number / expiry date with the text found in
//    * the uploaded file. Returns an error message, or null when they match.
//    * Empty values are skipped (they are required elsewhere).
//    */
//   const checkDocAgainstText = (
//     text: string,
//     label: string,
//     number: string,
//     expiry: string,
//     checkExpiry: boolean,
//     typeKey?: string,
//   ): string | null => {
//     if (!text.trim()) return UNREADABLE_MSG;

//     // The file must really be this type of document
//     if (typeKey) {
//       const result = evaluateDocumentText(text, typeKey, "", label);
//       if (!result.isValid) {
//         return (
//           result.error ||
//           `This file does not look like a valid ${label}. Please upload the correct file.`
//         );
//       }
//     }

//     if (number && !numberFoundInText(text, number)) {
//       return `The ${label} number "${number}" does not match the number found in the uploaded ${label} file. Please correct the number or upload the correct file.`;
//     }

//     if (checkExpiry && expiry) {
//       const key = displayToDateKey(expiry);
//       if (key) {
//         if (!textHasAnyDate(text)) {
//           return `We could not find any date in the uploaded ${label} file. Please upload the correct file.`;
//         }
//         if (!findDatesInText(text).has(key)) {
//           return `The ${label} expiry date ${expiry} does not match any date found in the uploaded ${label} file. Please correct the expiry date or upload the correct file.`;
//         }
//       }
//     }
//     return null;
//   };

//   const makeSignature = (
//     number: string,
//     expiry: string,
//     checkExpiry: boolean,
//   ) => `${normalizeForMatch(number)}|${checkExpiry ? expiry : ""}`;

//   /** Downloads an already saved file and reads its text (null = failed). */
//   const readSavedFileText = async (
//     storedName: string,
//   ): Promise<string | null> => {
//     const url = storedName.startsWith("http")
//       ? storedName
//       : `${BASE_URL}/staff_documents/${storedName}`;
//     const ext = (storedName.split("?")[0].split(".").pop() || "jpg")
//       .toLowerCase()
//       .replace(/[^a-z0-9]/g, "");
//     if (ext === "doc" || ext === "docx") return null;
//     const localPath = `${
//       RNFS.CachesDirectoryPath
//     }/formcheck_${Date.now()}.${ext}`;
//     try {
//       await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
//       return await readFileText(
//         `file://${localPath}`,
//         ext === "pdf" ? "application/pdf" : `image/${ext}`,
//       );
//     } catch (e) {
//       console.log("Saved file download failed:", e);
//       return null;
//     } finally {
//       RNFS.unlink(localPath).catch(() => {});
//     }
//   };

//   /**
//    * Runs before the Onboarding form is saved: every attached document must
//    * contain the number (and expiry date) typed in the form.
//    * Returns an error message, or null when everything matches.
//    */
//   const verifyOnboardingDocuments = async (): Promise<string | null> => {
//     const keys: DocKey[] = ["passport", "security", "firstAid"];
//     for (const key of keys) {
//       const { label, typeKey, number, expiry, checkExpiry, storedName } =
//         getDocValues(key);
//       if (!storedName) continue;

//       const signature = makeSignature(number, expiry, checkExpiry);
//       if (verifiedSigRef.current[key] === signature) continue;

//       let text = docTextRef.current[key];
//       if (text === undefined) {
//         const read = await readSavedFileText(storedName);
//         if (read === null) {
//           return `We could not read the attached ${label} document to verify it. Please upload it again as a clear photo or PDF.`;
//         }
//         text = read;
//         docTextRef.current[key] = text;
//       }

//       const error = checkDocAgainstText(
//         text,
//         label,
//         number,
//         expiry,
//         checkExpiry,
//         typeKey,
//       );
//       if (error) return error;
//       verifiedSigRef.current[key] = signature;
//     }
//     return null;
//   };

//   const uploadDocumentFile = async (
//     setUploading: (v: boolean) => void,
//     setFileName: (v: string) => void,
//     setStoredName: (v: string) => void,
//     key: DocKey,
//   ) => {
//     try {
//       // PDF or photo only – the content is read to check number / expiry
//       const result = await pick({
//         allowMultiSelection: false,
//         type: [types.pdf, types.images],
//       });
//       const file = result?.[0];
//       if (!file) return;

//       setUploading(true);

//       const fileName = file.name ?? `upload_${Date.now()}`;
//       const lower = fileName.toLowerCase();
//       const mimeType =
//         file.type ||
//         (lower.endsWith(".pdf")
//           ? "application/pdf"
//           : lower.endsWith(".png")
//           ? "image/png"
//           : "image/jpeg");

//       // copy into app storage so OCR / PDF rendering / upload can read it
//       let localUri = file.uri;
//       try {
//         const [copy] = await keepLocalCopy({
//           files: [{ uri: file.uri, fileName }],
//           destination: "cachesDirectory",
//         });
//         if (copy.status === "success") localUri = copy.localUri;
//       } catch (copyErr) {
//         console.log("keepLocalCopy failed:", copyErr);
//       }

//       // ── Read the file and compare it with the typed number / expiry ──
//       const text = await readFileText(localUri, mimeType);
//       if (text === null || !text.trim()) {
//         Toast.show({
//           type: "error",
//           text1: "Could not read the file",
//           text2: UNREADABLE_MSG,
//           position: "top",
//           visibilityTime: 6000,
//         });
//         return;
//       }

//       const { label, typeKey, number, expiry, checkExpiry } = getDocValues(key);
//       const mismatch = checkDocAgainstText(
//         text,
//         label,
//         number,
//         expiry,
//         checkExpiry,
//         typeKey,
//       );
//       if (mismatch) {
//         Toast.show({
//           type: "error",
//           text1: "Document does not match",
//           text2: mismatch,
//           position: "top",
//           visibilityTime: 7000,
//         });
//         return;
//       }

//       const token = await getToken();
//       const form = new FormData();
//       form.append("folder", "staff_documents");
//       form.append("file", {
//         uri: localUri,
//         type: mimeType,
//         name: fileName,
//       } as any);

//       const res = await axios.post(`${BASE_URL}/api/upload-file`, form, {
//         headers: {
//           Authorization: `Bearer ${token}`,
//           "Content-Type": "multipart/form-data",
//         },
//       });

//       const uploaded =
//         res.data?.file ||
//         res.data?.filename ||
//         res.data?.name ||
//         res.data?.data?.file ||
//         res.data?.data?.filename ||
//         res.data?.url ||
//         file.name;

//       // remember the text so Save can re-check if the number / expiry change
//       docTextRef.current[key] = text;
//       if (number || expiry) {
//         verifiedSigRef.current[key] = makeSignature(
//           number,
//           expiry,
//           checkExpiry,
//         );
//       } else {
//         delete verifiedSigRef.current[key];
//       }

//       setStoredName(uploaded);
//       setFileName(file.name || uploaded);
//       Toast.show({ type: "success", text1: "✓ Document uploaded" });
//     } catch (err: any) {
//       if (
//         err?.code === "CANCELED" ||
//         err?.code === "cancel" ||
//         err?.code === "OPERATION_CANCELED"
//       )
//         return;
//       Toast.show({
//         type: "error",
//         text1: "Upload failed",
//         text2: err?.message || "Try again",
//       });
//     } finally {
//       setUploading(false);
//     }
//   };

//   /** Forget the scanned text of a removed document */
//   const clearDocCheck = (key: DocKey) => {
//     delete docTextRef.current[key];
//     delete verifiedSigRef.current[key];
//   };

//   const openDocument = async (storedName: string) => {
//     if (!storedName) return;
//     try {
//       const url = storedName.startsWith("http")
//         ? storedName
//         : `${BASE_URL}/staff_documents/${storedName}`;
//       await Linking.openURL(url);
//     } catch {
//       Toast.show({ type: "error", text1: "Cannot open document" });
//     }
//   };

//   const generateTfnPdf = async (data: Record<string, any>): Promise<string> => {
//     const formatAUDate = (dateStr?: string): string => {
//       if (!dateStr) return "__/__/____";
//       try {
//         const date = new Date(dateStr);
//         if (isNaN(date.getTime())) return dateStr;
//         const dd = ("0" + date.getDate()).slice(-2);
//         const mm = ("0" + (date.getMonth() + 1)).slice(-2);
//         const yyyy = date.getFullYear();
//         return `${dd}/${mm}/${yyyy}`;
//       } catch {
//         return dateStr || "__/__/____";
//       }
//     };

//     const check = (value: any, expectedYes: boolean = true): string => {
//       if (value === undefined || value === null) return "☐";
//       const val = String(value).toLowerCase().trim();
//       if (expectedYes) {
//         return val === "1" || val === "yes" || val === "true" || val === "on"
//           ? "☑"
//           : "☐";
//       } else {
//         return val === "0" || val === "no" || val === "false" || val === "off"
//           ? "☑"
//           : "☐";
//       }
//     };

//     const html = `
// <!DOCTYPE html>
// <html>
// <head>
// <meta charset="utf-8" />
// <style>
//   @page { margin: 0; size: A4; }
//   body { margin: 0; padding: 0; font-family: Helvetica, Arial, sans-serif; color: #222; background: #fff; -webkit-print-color-adjust: exact !important; }
//   .header { background-color: #087F72 !important; color: #ffffff !important; text-align: center; padding: 22px 20px 18px; }
//   .header-title { font-size: 30px; font-weight: bold; }
//   .header-sub { font-size: 11px; }
//   .content { padding: 25px 30px; }
//   .title { color: #087F72; font-size: 24px; font-weight: bold; margin-bottom: 8px; }
//   .title-line { height: 3px; background: #087F72; margin-bottom: 20px; }
//   .form-box { border: 1px solid #d5d5d5; }
//   .section { border-bottom: 1px solid #ddd; padding: 14px 16px; }
//   .label { font-size: 11px; font-weight: bold; margin-bottom: 6px; color: #333; }
//   .field { min-height: 20px; border-bottom: 1px solid #888; font-size: 13px; padding: 2px 0; }
//   .checkbox-line { font-size: 12px; margin: 6px 0; }
// </style>
// </head>
// <body>
// <div class="header">
//   <div class="header-title">STAFFOO</div>
//   <div class="header-sub">Capital Services Pty Ltd | ABN: 48 613 317 838</div>
// </div>
// <div class="content">
//   <div class="title">Tax File Number (TFN) Declaration</div>
//   <div class="title-line"></div>
//   <div class="form-box">
//     <div class="section">
//       <div class="label">1. Tax file number (TFN)</div>
//       <div class="field">${data.tfn || "—"}</div>
//     </div>
//     <div class="section">
//   <div class="label">2. Name</div>
//   <div style="display:flex; gap:15px;">
//     <div style="flex:0.6"><small>Title:</small><div class="field">${
//       data.title || ""
//     }</div></div>
//     <div style="flex:1"><small>Full Name:</small><div class="field">${
//       data.full_name || ""
//     }</div></div>
//   </div>
// </div>
//     <div class="section">
//       <div class="label">3. Previous name (if applicable)</div>
//       <div class="field">${data.previous_name || "—"}</div>
//     </div>
//     <div class="section">
//       <div class="label">4. Date of Birth</div>
//       <div class="field">${formatAUDate(data.dob)}</div>
//     </div>
//     <div class="section">
//       <div class="label">5. Residential address</div>
//       <div class="field" style="min-height:45px;">${data.address || "—"}</div>
//     </div>
//     <div class="section">
//       <div class="label">6. Employment Type</div>
//       <div class="checkbox-line">
//         ${check(
//           data.basis_of_payment === "full-time",
//         )} Full-time &nbsp;&nbsp;&nbsp;
//         ${check(
//           data.basis_of_payment === "part-time",
//         )} Part-time &nbsp;&nbsp;&nbsp;
//         ${check(data.basis_of_payment === "casual")} Casual
//       </div>
//     </div>
//     <div class="section">
//       <div class="label">7. Are you an Australian resident for tax purposes?</div>
//       <div class="checkbox-line">
//         ${check(data.australian_resident)} Yes &nbsp;&nbsp;&nbsp;
//         ${check(data.australian_resident, false)} No
//       </div>
//     </div>
//     <div class="section">
//       <div class="label">8. Do you want to claim the tax-free threshold?</div>
//       <div class="checkbox-line">
//         ${check(data.claim_threshold)} Yes &nbsp;&nbsp;&nbsp;
//         ${check(data.claim_threshold, false)} No
//       </div>
//     </div>
//     <div class="section">
//       <div class="label">9. Do you have a HELP, VSL, FS, SSL or TSL debt?</div>
//       <div class="checkbox-line">
//         ${check(data.help_debt)} Yes &nbsp;&nbsp;&nbsp;
//         ${check(data.help_debt, false)} No
//       </div>
//     </div>
//   </div>
//   <div style="margin-top:50px;">
//     ${
//       data.signature
//         ? `<img src="${data.signature}" style="max-height:90px; max-width:320px; object-fit:contain;" />`
//         : '<div style="border-bottom:2px solid #333; width:280px; height:70px;"></div>'
//     }
//     <div style="font-weight:bold; margin-top:8px;">Employee Signature</div>
//     <div>Date: ${formatAUDate(data.signed_date || data.date)}</div>
//   </div>
// </div>
// </body>
// </html>`;

//     const result = await pdfConvert({
//       html,
//       fileName: `TFN_Declaration_${Date.now()}`,
//       directory: "Cache",
//       base64: false,
//       width: 595,
//       height: 842,
//     });

//     if (!result?.filePath) throw new Error("PDF generation failed");
//     return result.filePath;
//   };

//   const generateSuperPdf = async (
//     data: Record<string, any>,
//   ): Promise<string> => {
//     const formatAUDate = (dateStr?: string): string => {
//       if (!dateStr) return "__/__/____";
//       try {
//         const date = new Date(dateStr);
//         if (isNaN(date.getTime())) return dateStr;
//         const dd = ("0" + date.getDate()).slice(-2);
//         const mm = ("0" + (date.getMonth() + 1)).slice(-2);
//         const yyyy = date.getFullYear();
//         return `${dd}/${mm}/${yyyy}`;
//       } catch {
//         return dateStr || "__/__/____";
//       }
//     };

//     const html = `
// <!DOCTYPE html>
// <html>
// <head>
// <meta charset="utf-8" />
// <style>
//   @page { size: A4; margin: 0; }
//   html, body { margin: 0; padding: 0; font-family: Helvetica, Arial, sans-serif; background: #fff; -webkit-print-color-adjust: exact !important; }
//   .header { background-color: #087F72 !important; color: #ffffff !important; text-align: center; padding: 22px 20px 18px; }
//   body { margin: 0; padding: 0; font-family: Helvetica, Arial, sans-serif; color: #222; background: #fff; }
//   .page { width: 100%; padding: 0; }
//   .header-title { font-size: 30px; font-weight: bold; letter-spacing: 1px; margin-bottom: 5px; }
//   .header-sub { font-size: 11px; opacity: 0.95; }
//   .content { padding: 22px 28px 30px; }
//   .title { color: #087F72; font-size: 17px; font-weight: bold; margin-bottom: 6px; }
//   .title-line { height: 2px; background: #087F72; margin-bottom: 12px; }
//   .form-box { border: 1px solid #d7d7d7; }
//   .section { border-bottom: 1px solid #dcdcdc; padding: 10px 12px; }
//   .label { font-size: 10px; font-weight: bold; margin-bottom: 5px; color: #222; }
//   .field { border-bottom: 1px solid #888; min-height: 16px; font-size: 11px; padding-bottom: 2px; word-wrap: break-word; }
//   .checkbox-line { font-size: 10px; margin-top: 4px; line-height: 1.7; }
//   .employer-box { border: 1px solid #dcdcdc; padding: 10px 12px; margin-top: 10px; }
//   .employer-title { font-size: 10px; font-weight: bold; margin-bottom: 6px; }
//   .small { font-size: 9px; line-height: 1.5; }
//   .signature-area { margin-top: 18px; }
//   .signature-line { border-bottom: 1px solid #666; height: 80px; position: relative; padding: 5px; }
//   .signature-img { position: absolute; width: 100%; height: 100%; object-fit: contain; transform: scale(1.2); }
//   .signature-label { font-size: 9px; font-weight: bold; margin-top: 4px; }
//   .date { font-size: 9px; margin-top: 2px; }
// </style>
// </head>
// <body>
// <div class="page">
//   <div class="header">
//     <div class="header-title">STAFFOO</div>
//     <div class="header-sub">Capital Services Pty Ltd | ABN: 48 613 317 838</div>
//   </div>
//   <div class="content">
//     <div class="title">Superannuation Standard Choice Form</div>
//     <div class="title-line"></div>
//     <div class="form-box">
//       <div class="section">
//         <div class="label">Employee Details</div>
//         <div style="margin-bottom:10px;">
//           <div class="small">Name:</div>
//           <div class="field">${data.full_name || ""}</div>
//         </div>
//         <div>
//           <div class="small">Employee Number (if known):</div>
//           <div class="field">${data.employee_number || ""}</div>
//         </div>
//       </div>
//       <div class="section">
//         <div class="label">Choice of Fund</div>
//         <div class="checkbox-line">${
//           data.fund_choice === "own" ? "☑" : "☐"
//         } 1. I nominate my own individual fund:</div>
//         <div style="margin-top:8px;"><div class="small">Fund Name:</div><div class="field">${
//           data.fund_name || ""
//         }</div></div>
//         <div style="margin-top:8px;"><div class="small">Fund ABN:</div><div class="field">${
//           data.fund_abn || ""
//         }</div></div>
//         <div style="margin-top:8px;"><div class="small">Fund USI:</div><div class="field">${
//           data.fund_usi || ""
//         }</div></div>
//         <div style="margin-top:8px;"><div class="small">Member Account Number:</div><div class="field">${
//           data.member_account || ""
//         }</div></div>
//         <div class="checkbox-line" style="margin-top:16px;">${
//           data.fund_choice === "employer" ? "☑" : "☐"
//         } 2. Employer-nominated fund (default)</div>
//       </div>
//     </div>
//     <div class="employer-box">
//       <div class="employer-title">Employer Details (Pre-filled)</div>
//       <div class="small">Employer Name: Capital Services Pty Ltd</div>
//       <div class="small">ABN: 48 613 317 838</div>
//       <div class="small">Address: 21 Tigriswood Blvd, Truganina VIC 3029</div>
//     </div>
//     <div class="signature-area">
//       <div class="signature-line">${
//         data.signature
//           ? `<img src="${data.signature}" class="signature-img" />`
//           : ""
//       }</div>
//       <div class="signature-label">Employee Signature</div>
//       <div class="date">Date: ${formatAUDate(
//         data.signed_date || data.date,
//       )}</div>
//     </div>
//   </div>
// </div>
// </body>
// </html>`;

//     const result = await pdfConvert({
//       html,
//       fileName: `superannuation_${Date.now()}`,
//       directory: "Cache",
//       base64: false,
//     });

//     if (!result.filePath) throw new Error("Super PDF generation failed");
//     return result.filePath;
//   };

//   const generateOnboardingPdf = async (
//     data: Record<string, any>,
//   ): Promise<string> => {
//     const idRows = [
//       {
//         label: "Birth cert / Passport / Citizenship",
//         pts: 70,
//         key: "primary_id",
//       },
//       {
//         label: "Driver's licence / Govt photo ID",
//         pts: 40,
//         key: "drivers_license",
//       },
//       {
//         label: "Security licence (mandatory)",
//         pts: 40,
//         key: "security_license",
//       },
//       {
//         label: "Medicare / Utility bill / Bank stmt",
//         pts: 25,
//         key: "medicare_or_utility",
//       },
//     ];

//     const formatAUDate = (dateStr?: string): string => {
//       if (!dateStr) return "__/__/____";
//       try {
//         const date = new Date(dateStr);
//         if (isNaN(date.getTime())) return dateStr;
//         const dd = ("0" + date.getDate()).slice(-2);
//         const mm = ("0" + (date.getMonth() + 1)).slice(-2);
//         const yyyy = date.getFullYear();
//         return `${dd}/${mm}/${yyyy}`;
//       } catch {
//         return dateStr || "__/__/____";
//       }
//     };

//     let normalizedChecks: any = {};
//     if (typeof data.id_checks === "string") {
//       try {
//         normalizedChecks = JSON.parse(data.id_checks);
//       } catch (_) {}
//     } else {
//       normalizedChecks = data.id_checks || {};
//     }

//     const html = `
// <!DOCTYPE html>
// <html>
// <head>
// <meta charset="utf-8" />
// <style>
//   @page { size: A4; margin: 0; }
//   html, body { margin: 0; padding: 0; background: #fff; font-family: Helvetica, Arial, sans-serif; -webkit-print-color-adjust: exact !important; }
//   body { margin: 0; padding: 0; color: #222; }
//   .header { background-color: #087F72 !important; color: #ffffff !important; text-align: center; padding: 22px 20px 18px; display: flex; justify-content: space-between; align-items: center; }
//   .header-left { font-size: 24px; font-weight: bold; }
//   .header-right { text-align: right; font-size: 8px; line-height: 1.4; }
//   .content { padding: 10px 18px 14px; }
//   .title { text-align: center; color: #087F72; font-size: 16px; font-weight: bold; margin-bottom: 8px; }
//   .notice { border: 1px dashed #087F72; background: #eef4ff; color: #087F72; font-size: 8px; text-align: center; padding: 5px; margin-bottom: 10px; font-weight: bold; }
//   .section-title { background: #f1f5ff; color: #087F72; font-size: 10px; font-weight: bold; padding: 4px 6px; margin-top: 8px; border-left: 3px solid #087F72; }
//   .row { display: flex; gap: 10px; margin-top: 4px; }
//   .field { flex: 1; }
//   .field-label { font-size: 8px; font-weight: bold; margin-bottom: 2px; color: #333; }
//   .field-input { border: 1px solid #d8d8d8; min-height: 16px; padding: 2px 4px; font-size: 9px; background: #fff; }
//   .checkbox-line { font-size: 8px; margin-top: 4px; line-height: 1.6; }
//   table { width: 100%; border-collapse: collapse; margin-top: 5px; }
//   th { background: #f3f4f6; font-size: 8px; padding: 4px; border: 1px solid #dcdcdc; text-align: left; }
//   td { border: 1px solid #e2e2e2; padding: 4px; font-size: 8px; }
//   .declaration { margin-top: 10px; border: 1px solid #f2c46d; background: #fff8ea; padding: 6px; font-size: 7px; line-height: 1.5; color: #444; }
//   .signature-row { display: flex; justify-content: space-between; margin-top: 10px; }
//   .signature-box { width: 220px; }
//   .signature-line { border-bottom: 1px solid #666; height: 80px; position: relative; padding: 5px; }
//   .signature-img { position: absolute; width: 100%; height: 100%; object-fit: contain; transform: scale(1.2); }
//   .signature-label { font-size: 8px; font-weight: bold; margin-top: 3px; }
//   .date-box { width: 120px; }
// </style>
// </head>
// <body>
// <div class="page">
//   <div class="header">
//     <div class="header-left">STAFFOO</div>
//     <div class="header-right">Capital Services Pty Ltd<br/>ABN: 48 613 317 838<br/>21 Tigriswood Blvd, Truganina VIC 3029</div>
//   </div>
//   <div class="content">
//     <div class="title">EMPLOYEE ONBOARDING &amp; ID VERIFICATION FORM</div>
//     <div class="notice">MANDATORY: ATTACH CLEAR COPIES OF ALL DOCUMENTS WITH THIS FORM.</div>

//     <div class="section-title">1. PERSONAL CONTACT DETAILS</div>
//     <div class="row">
//       <div class="field"><div class="field-label">Full Name:</div><div class="field-input">${
//         data.full_name || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Date of Birth:</div><div class="field-input">${formatAUDate(
//         data.dob,
//       )}</div></div>
//     </div>
//     <div class="row">
//       <div class="field"><div class="field-label">Residential Address:</div><div class="field-input">${
//         data.address || ""
//       }</div></div>
//     </div>
//     <div class="row">
//       <div class="field"><div class="field-label">Phone Number:</div><div class="field-input">${
//         data.mobile || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Personal Email Address:</div><div class="field-input">${
//         data.email || ""
//       }</div></div>
//     </div>

//     <div class="section-title">2. PASSPORT &amp; WORK RIGHTS</div>
//     <div class="row">
//       <div class="field"><div class="field-label">Passport Number:</div><div class="field-input">${
//         data.passport_number || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Country of Issue:</div><div class="field-input">${
//         data.passport_country || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Passport Expiry Date:</div><div class="field-input">${formatAUDate(
//         data.passport_expiry,
//       )}</div></div>
//     </div>

//     <div class="checkbox-line">
//       Work Rights Status:
//       ${
//         data.work_rights === "citizen" ? "[✓]" : "[ ]"
//       } Australian Citizen/PR &nbsp;&nbsp;
//       ${
//         data.work_rights === "student" ? "[✓]" : "[ ]"
//       } Student Visa &nbsp;&nbsp;
//       ${
//         data.work_rights === "temporary" ? "[✓]" : "[ ]"
//       } Temporary Visa Holder &nbsp;&nbsp;
//       ${
//         data.work_rights &&
//         !["citizen", "student", "temporary"].includes(data.work_rights)
//           ? "[✓]"
//           : "[ ]"
//       } Other Visa
//     </div>

//     <div class="section-title">3. 100-POINT IDENTIFICATION CHECK</div>
//     <table>
//       <tr><th>Document Type</th><th style="width:60px;">Points</th><th style="width:70px;">Tick Attached</th></tr>
//       ${idRows
//         .map(
//           (r) =>
//             `<tr><td>${r.label}</td><td>${
//               r.pts
//             }</td><td style="text-align:center;">${
//               normalizedChecks[r.key] ? "[✓]" : "[ ]"
//             }</td></tr>`,
//         )
//         .join("")}
//     </table>

//     <div class="section-title">4. BANKING, TAX &amp; SUPERANNUATION</div>
//     <div class="row">
//       <div class="field"><div class="field-label">Bank Name:</div><div class="field-input">${
//         data.bank_name || ""
//       }</div></div>
//       <div class="field"><div class="field-label">BSB Number:</div><div class="field-input">${
//         data.bsb || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Account Number:</div><div class="field-input">${
//         data.account_number || ""
//       }</div></div>
//     </div>
//     <div class="row">
//       <div class="field"><div class="field-label">Tax File Number:</div><div class="field-input">${
//         data.tfn || ""
//       }</div></div>
//     </div>
//     <div class="row">
//       <div class="field"><div class="field-label">Super Fund Name:</div><div class="field-input">${
//         data.super_fund || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Super USI:</div><div class="field-input">${
//         data.super_usi || ""
//       }</div></div>
//     </div>
//     <div class="row">
//       <div class="field"><div class="field-label">Member Number:</div><div class="field-input">${
//         data.super_member || ""
//       }</div></div>
//     </div>

//     <div class="section-title">5. LICENCE &amp; CERTIFICATION</div>
//     <div class="row">
//       <div class="field"><div class="field-label">Security licence No:</div><div class="field-input">${
//         data.security_license || ""
//       }</div></div>
//       <div class="field"><div class="field-label">Licence Expiry:</div><div class="field-input">${formatAUDate(
//         data.security_license_expiry,
//       )}</div></div>
//     </div>
//     <div class="row">
//       <div class="field"><div class="field-label">First Aid Cert No:</div><div class="field-input">${
//         data.first_aid_cert || ""
//       }</div></div>
//       <div class="field"><div class="field-label">First Aid Expiry:</div><div class="field-input">${formatAUDate(
//         data.first_aid_expiry,
//       )}</div></div>
//     </div>

//     <div class="declaration">
//       I declare that the information provided here is true and authentic.
//     </div>

//     <div class="signature-row">
//       <div class="signature-box">
//         <div class="signature-line">
//           ${
//             data.signature
//               ? `<img src="${data.signature}" class="signature-img" />`
//               : ""
//           }
//         </div>
//         <div class="signature-label">Signature</div>
//       </div>
//       <div class="date-box">
//         <div style="height:28px; border-bottom:1px solid #666; font-size:10px; padding-top:14px;">
//           ${formatAUDate(data.signed_date || data.date)}
//         </div>
//         <div class="signature-label">Date</div>
//       </div>
//     </div>
//   </div>
// </div>
// </body>
// </html>`;

//     const result = await pdfConvert({
//       html,
//       fileName: `onboarding_${Date.now()}`,
//       directory: "Cache",
//       base64: false,
//     });

//     if (!result.filePath) throw new Error("Onboarding PDF generation failed");
//     return result.filePath;
//   };

//   const downloadFileToDevice = async (
//     sourcePath: string,
//     fileName: string,
//   ): Promise<string> => {
//     const cleanFileName = fileName.replace(/[^a-zA-Z0-9_\-. ]/g, "_");

//     if (Platform.OS === "android") {
//       try {
//         // Normalize to a plain path (no "file://") for react-native-blob-util.
//         const normalizedSource = sourcePath.startsWith("file://")
//           ? sourcePath.replace("file://", "")
//           : sourcePath;

//         const destPath =
//           await ReactNativeBlobUtil.MediaCollection.copyToMediaStore(
//             {
//               name: cleanFileName,
//               parentFolder: "", // saves directly in Downloads root
//               mimeType: "application/pdf",
//             },
//             "Download",
//             normalizedSource,
//           );

//         return destPath;
//       } catch (err) {
//         console.error("Download to device error (MediaStore):", err);
//         throw err;
//       }
//     }

//     // iOS
//     const destDir = RNFS.DocumentDirectoryPath;
//     const destPath = `${destDir}/${cleanFileName}`;

//     try {
//       const dirExists = await RNFS.exists(destDir);
//       if (!dirExists) {
//         await RNFS.mkdir(destDir);
//       }
//       const fileExists = await RNFS.exists(destPath);
//       if (fileExists) {
//         await RNFS.unlink(destPath);
//       }
//       await RNFS.copyFile(sourcePath, destPath);
//       return destPath;
//     } catch (err) {
//       console.error("Download to device error:", err);
//       throw err;
//     }
//   };

//   const generateUploadAndDownloadPdf = async (
//     pdfType: "tfn" | "super_form" | "onboarding",
//   ) => {
//     try {
//       setLoading(true);
//       const token = await getToken();
//       if (!token) throw new Error("Auth token not found");

//       const apiType = pdfType === "super_form" ? "superannuation" : pdfType;

//       const formRes = await axios.get(`${BASE_URL}/api/form-data`, {
//         params: { user_id: userId, type: apiType },
//         headers: { Authorization: `Bearer ${token}` },
//       });
//       const formData = formRes.data?.data || formRes.data || {};

//       let pdfFilePath = "";
//       let downloadFileName = "";
//       if (pdfType === "tfn") {
//         pdfFilePath = await generateTfnPdf(formData);
//         downloadFileName = "TFN_Declaration.pdf";
//       } else if (pdfType === "super_form") {
//         pdfFilePath = await generateSuperPdf(formData);
//         downloadFileName = "Superannuation_Form.pdf";
//       } else {
//         pdfFilePath = await generateOnboardingPdf(formData);
//         downloadFileName = "Onboarding_Form.pdf";
//       }

//       const form = new FormData();
//       form.append("user_id", String(userId));
//       form.append("type", pdfType);
//       form.append("folder", "onboarding_forms");
//       form.append("file", {
//         uri: Platform.OS === "ios" ? pdfFilePath : `file://${pdfFilePath}`,
//         type: "application/pdf",
//         name: `${pdfType}_${Date.now()}.pdf`,
//       } as any);

//       await axios.post(`${BASE_URL}/api/upload-staff-file`, form, {
//         headers: {
//           Authorization: `Bearer ${token}`,
//           "Content-Type": "multipart/form-data",
//         },
//       });

//       try {
//         await downloadFileToDevice(pdfFilePath, downloadFileName);
//         Toast.show({
//           type: "success",
//           text1: "✓ Document saved to your device",
//           text2:
//             Platform.OS === "android"
//               ? "Check your Downloads folder"
//               : "Check the Files app",
//         });
//       } catch (downloadErr: any) {
//         // The form itself was saved & uploaded successfully — only the
//         // local "save a copy to Downloads" step failed. Don't block the
//         // save flow or show a scary error for this secondary step.
//         console.error("Local download step failed:", downloadErr);
//         Toast.show({
//           type: "success",
//           text1: "✓ Form saved",
//           text2: "Couldn't save a local copy, but your data is safe.",
//         });
//       }
//     } catch (error: any) {
//       console.error("❌ PDF generate/upload/download error:", error);
//       Toast.show({
//         type: "error",
//         text1: "Document Save Failed",
//         text2: error?.response?.data?.message || error?.message || "Try again",
//       });
//     } finally {
//       setLoading(false);
//     }
//   };

//   const openPdf = async (url?: string) => {
//     if (!url) return;
//     try {
//       if (/^https?:\/\//.test(url)) {
//         await Linking.openURL(url);
//       } else {
//         const localUrl =
//           Platform.OS === "android" && !url.startsWith("file://")
//             ? `file://${url}`
//             : url;
//         await FileViewer.open(localUrl);
//       }
//     } catch (e) {
//       Toast.show({ type: "error", text1: "Cannot open PDF" });
//     }
//   };

//   const convertToYesNo = (val: any): string | null => {
//     if (val === 1 || val === "1" || val === true || val === "yes") return "yes";
//     if (val === 0 || val === "0" || val === false || val === "no") return "no";
//     return null;
//   };

//   const yesNoToBinary = (val: string | null): number | null => {
//     if (val === "yes") return 1;
//     if (val === "no") return 0;
//     return null;
//   };

//   const formatDateToDDMMYYYY = (dateStr?: string): string => {
//     if (!dateStr) return "";
//     try {
//       const date = new Date(dateStr);
//       if (isNaN(date.getTime())) return dateStr;
//       const dd = String(date.getDate()).padStart(2, "0");
//       const mm = String(date.getMonth() + 1).padStart(2, "0");
//       const yyyy = date.getFullYear();
//       return `${dd}/${mm}/${yyyy}`;
//     } catch {
//       return dateStr;
//     }
//   };

//   const fetchFormData = async (id: number | string) => {
//     try {
//       setTabLoading(true);

//       const token = await getToken();
//       if (!token) {
//         setTabLoading(false);
//         return;
//       }

//       const apiType =
//         activeStaffTab === "super" ? "superannuation" : activeStaffTab;

//       const res = await axios.get(`${BASE_URL}/api/form-data`, {
//         params: { user_id: id, type: apiType },
//         headers: { Authorization: `Bearer ${token}` },
//       });

//       const formData = res.data?.data;

//       if (!formData) {
//         console.log(`[Form Info]: No data for ${activeStaffTab}`);
//         if (activeStaffTab === "tfn") setTfnSaved(false);
//         else if (activeStaffTab === "super") setSuperSaved(false);
//         else if (activeStaffTab === "onboarding") setOnboardingSaved(false);
//         return;
//       }

//       if (activeStaffTab === "tfn") {
//         setTfnNumber(formData.tfn || "");
//         setTfnTitle(formData.title || "");
//         if (formData.full_name) setTfnFullName(formData.full_name);
//         setTfnPrevName(formData.previous_name || "");
//         if (formData.address) setTfnAddress(formData.address);
//         setBasisOfPayment(formData.basis_of_payment || "");
//         setAustralianResident(convertToYesNo(formData.australian_resident));
//         setClaimTaxFree(convertToYesNo(formData.claim_threshold));
//         setHasDebt(convertToYesNo(formData.help_debt));
//         setSignatureTfn(formData.signature || "");

//         if (formData.dob) {
//           setTfnDobBackend(formData.dob);
//           setTfnDob(formatDateToDDMMYYYY(formData.dob));
//         }
//         if (formData.signed_date) {
//           setDateTfnBackend(formData.signed_date);
//           setDateTfn(formatDateToDDMMYYYY(formData.signed_date));
//         }

//         setTfnSaved(!!formData.signature);
//       } else if (activeStaffTab === "super") {
//         if (formData.full_name) setSuperFullName(formData.full_name);
//         setSuperEmployeeNumber(formData.employee_number || "");
//         setFundChoice(formData.fund_choice || "employer");
//         setSuperFundName(formData.fund_name || "");
//         setSuperFundAbn(formData.fund_abn || "");
//         setSuperFundUsi(formData.fund_usi || "");
//         setSuperMemberNumber(formData.member_account || "");
//         setSignatureSuper(formData.signature || "");
//         setSuperConfirmation(
//           formData.super_confirm === 1 || formData.super_confirm === true,
//         );
//         if (formData.signed_date) {
//           setDateSuperBackend(formData.signed_date);
//           setDateSuper(formatDateToDDMMYYYY(formData.signed_date));
//         }

//         setSuperSaved(!!formData.signature);
//       } else if (activeStaffTab === "onboarding") {
//         setOnboardTfn(formData.tfn || "");
//         setOnboardSuperFundName(formData.super_fund || "");
//         setOnboardSuperUsi(formData.super_usi || "");
//         setOnboardMemberNumber(formData.super_member || "");
//         if (formData.full_name) setOnboardFullName(formData.full_name);
//         setOnboardMobile(formData.mobile || "");
//         setOnboardEmail(formData.email || "");
//         if (formData.address) setOnboardAddress(formData.address);
//         setPassportNumber(formData.passport_number || "");
//         setPassportCountry(formData.passport_country || "Australia");

//         if (formData.dob) {
//           setOnboardDobBackend(formData.dob);
//           setOnboardDob(formatDateToDDMMYYYY(formData.dob));
//         }

//         if (formData.work_rights) {
//           const standard = ["citizen", "student", "temporary"];
//           if (standard.includes(formData.work_rights)) {
//             setWorkRights(formData.work_rights);
//           } else {
//             setWorkRights("other");
//             setOtherVisaType(formData.work_rights);
//           }
//         }

//         if (formData.id_checks) {
//           let checks = formData.id_checks;
//           if (typeof checks === "string") {
//             try {
//               checks = JSON.parse(checks);
//             } catch {
//               checks = {};
//             }
//           }

//           setIdChecks({
//             primary_id: !!checks?.primary_id,
//             drivers_license: !!checks?.drivers_license,
//             security_license: !!checks?.security_license,
//             medicare_or_utility: !!checks?.medicare_or_utility,
//           });
//         }
//         setResidentialStatus(formData.residential_status || "");
//         setBankName(formData.bank_name || "");
//         setBsb(formData.bsb || "");
//         setAccountNumber(formData.account_number || "");
//         const savedLicence = formData.security_license || "";
//         const savedSecurityExpiry = formData.security_license_expiry || "";
//         setSecurityLicence(savedLicence);
//         if (savedSecurityExpiry) {
//           setSecurityExpiryBackend(savedSecurityExpiry);
//           setSecurityExpiry(formatDateToDDMMYYYY(savedSecurityExpiry));
//           if (savedLicence) {
//             setIsSecurityVerified(true);
//           }
//         } else {
//           setSecurityExpiry("");
//           setSecurityExpiryBackend("");
//           setIsSecurityVerified(false);
//         }

//         setFirstAidNumber(formData.first_aid_cert || "");
//         setSignatureOnboard(formData.signature || "");

//         if (formData.signed_date) {
//           setDateOnboardBackend(formData.signed_date);
//           setDateOnboard(formatDateToDDMMYYYY(formData.signed_date));
//         }
//         if (formData.passport_expiry) {
//           setPassportExpiryBackend(formData.passport_expiry);
//           setPassportExpiry(formatDateToDDMMYYYY(formData.passport_expiry));
//         }
//         if (formData.first_aid_expiry) {
//           setFirstAidExpiryBackend(formData.first_aid_expiry);
//           setFirstAidExpiry(formatDateToDDMMYYYY(formData.first_aid_expiry));
//         }

//         setPassportDoc(formData.passport_doc || "");
//         setSecurityLicenseDoc(formData.security_license_doc || "");
//         setFirstAidDoc(formData.first_aid_doc || "");

//         setOnboardingSaved(!!formData.signature);
//       }
//     } catch (error) {
//       console.log(`Failed to fetch form data for ${activeStaffTab}:`, error);
//     } finally {
//       setTabLoading(false);
//     }
//   };

//   const resetAllFields = () => {
//     const currentTfnDob = tfnDob;
//     const currentTfnDobBackend = tfnDobBackend;
//     const currentOnboardDob = onboardDob;
//     const currentOnboardDobBackend = onboardDobBackend;

//     setTfnNumber("");
//     setSignatureTfn("");
//     setSuperFundName("");
//     setSuperFundAbn("");
//     setSuperFundUsi("");
//     setSuperMemberNumber("");
//     setSignatureSuper("");
//     setPassportNumber("");
//     setBankName("");
//     setBsb("");
//     setAccountNumber("");
//     setSecurityLicence("");
//     setFirstAidNumber("");
//     setSignatureOnboard("");
//     setPassportDoc("");
//     setSecurityLicenseDoc("");
//     setFirstAidDoc("");

//     setIsSecurityVerified(false);
//     setSecurityExpiry("");
//     setSecurityExpiryBackend("");
//     setIdChecks({
//       primary_id: false,
//       drivers_license: false,
//       security_license: false,
//       medicare_or_utility: false,
//     });

//     setDateTfn("");
//     setDateTfnBackend("");
//     setDateSuper("");
//     setDateSuperBackend("");
//     setDateOnboard("");
//     setDateOnboardBackend("");
//     setPassportExpiry("");
//     setPassportExpiryBackend("");
//     setFirstAidExpiry("");
//     setFirstAidExpiryBackend("");

//     // NOTE: intentionally NOT resetting tfnSaved / superSaved / onboardingSaved
//     // here. Those three are the source of truth for tab locking and must
//     // persist across tab switches. fetchFormData() re-derives the correct
//     // value for whichever tab is being (re)loaded straight from the server
//     // immediately after this runs, and the other two tabs' flags are left
//     // untouched so their state doesn't get lost just because the user
//     // looked at a different tab.

//     if (currentTfnDob) {
//       setTfnDob(currentTfnDob);
//       setTfnDobBackend(currentTfnDobBackend);
//     }
//     if (currentOnboardDob) {
//       setOnboardDob(currentOnboardDob);
//       setOnboardDobBackend(currentOnboardDobBackend);
//     }
//   };

//   const formatDateSafe = (date: any, fieldName: string) => {
//     if (!date) return null;
//     const d = new Date(date);
//     if (isNaN(d.getTime())) return null;
//     return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
//       2,
//       "0",
//     )}-${String(d.getDate()).padStart(2, "0")}`;
//   };

//   /** Real dates → "yyyy-mm-dd"; text such as "current, pending renewal" is kept as-is */
//   const formatSecurityExpiry = (value: any) => {
//     if (!value) return null;
//     return (
//       formatDateSafe(value, "security_license_expiry") ?? String(value).trim()
//     );
//   };

//   const handleSave = async () => {
//     if (!userId || !activeStaffTab) return;

//     if (!isFormComplete(activeStaffTab)) {
//       Toast.show({
//         type: "error",
//         text1: "Incomplete Form",
//         text2: "Please complete all required (*) fields.",
//         position: "top",
//       });
//       return;
//     }

//     setLoading(true);

//     try {
//       const token = await getToken();
//       const headers = { Authorization: `Bearer ${token}` };
//       const savedTab = activeStaffTab;

//       if (savedTab === "tfn") {
//         const tfnPayload = {
//           user_id: userId,
//           tfn: tfnNumber,
//           title: tfnTitle,
//           full_name: tfnFullName,
//           previous_name: tfnPrevName,
//           dob: tfnDobBackend,
//           address: tfnAddress,
//           basis_of_payment: basisOfPayment,
//           australian_resident: australianResident,
//           claim_threshold: claimTaxFree,
//           help_debt: hasDebt,
//           signature: signatureTfn,
//           date: dateTfnBackend,
//         };

//         console.log("📤 TFN Payload:");
//         console.log(JSON.stringify(tfnPayload, null, 2));
//         await axios.post(`${BASE_URL}/api/tfn-declaration`, tfnPayload, {
//           headers,
//         });
//       } else if (savedTab === "super") {
//         const superPayload = {
//           user_id: userId,
//           full_name: superFullName || autoFullName,
//           employee_number: superEmployeeNumber,
//           fund_choice: fundChoice,
//           fund_name: fundChoice === "own" ? superFundName : "",
//           fund_abn: fundChoice === "own" ? superFundAbn : "",
//           fund_usi: fundChoice === "own" ? superFundUsi : "",
//           member_account: fundChoice === "own" ? superMemberNumber : "",
//           signature: signatureSuper,
//           date: dateSuperBackend,
//           super_confirm: superConfirmation ? 1 : 0,
//         };
//         console.log("📤 Super Payload:");
//         console.log(JSON.stringify(superPayload, null, 2));
//         await axios.post(`${BASE_URL}/api/superannuation`, superPayload, {
//           headers,
//         });
//       } else if (savedTab === "onboarding") {
//         // Attached documents must contain the typed number / expiry date
//         const docError = await verifyOnboardingDocuments();
//         if (docError) {
//           Toast.show({
//             type: "error",
//             text1: "Document does not match",
//             text2: docError,
//             position: "top",
//             visibilityTime: 7000,
//           });
//           return;
//         }

//         const onboardingPayload = {
//           user_id: userId,
//           full_name: onboardFullName || autoFullName,
//           dob: formatDateSafe(onboardDobBackend, "dob"),
//           residential_status: residentialStatus,
//           address: onboardAddress,
//           mobile: onboardMobile,
//           email: onboardEmail,
//           passport_number: passportNumber,
//           passport_country: passportCountry,
//           passport_expiry: formatDateSafe(
//             passportExpiryBackend,
//             "passport_expiry",
//           ),
//           work_rights: workRights === "other" ? otherVisaType : workRights,
//           tfn: onboardTfn,
//           super_fund: onboardSuperFundName,
//           super_usi: onboardSuperUsi,
//           super_member: onboardMemberNumber,
//           id_checks: {
//             primary_id: idChecks.primary_id,
//             drivers_license: idChecks.drivers_license,
//             security_license: idChecks.security_license,
//             medicare_or_utility: idChecks.medicare_or_utility,
//           },
//           bank_name: bankName,
//           bsb: bsb,
//           account_number: accountNumber,
//           security_license: securityLicence,
//           security_license_expiry: formatSecurityExpiry(securityExpiryBackend),
//           first_aid_cert: firstAidNumber,
//           first_aid_expiry: formatDateSafe(
//             firstAidExpiryBackend,
//             "first_aid_expiry",
//           ),
//           passport_doc: passportDoc,
//           security_license_doc: securityLicenseDoc,
//           first_aid_doc: firstAidDoc,
//           signature: signatureOnboard,
//           date: formatDateSafe(dateOnboardBackend, "date"),
//         };
//         console.log("📤 Onboarding Payload:");
//         console.log(JSON.stringify(onboardingPayload, null, 2));
//         await axios.post(`${BASE_URL}/api/onboarding`, onboardingPayload, {
//           headers,
//         });
//       }

//       Toast.show({ type: "success", text1: "✓ Form saved successfully!" });

//       // Mark this tab as saved AND capture a fresh dirty-tracking baseline
//       // so further edits (and only further edits) flip it back to unsaved.
//       if (savedTab === "tfn") {
//         setTfnSaved(true);
//         tfnSnapshotRef.current = buildTfnSnapshot();
//       } else if (savedTab === "super") {
//         setSuperSaved(true);
//         superSnapshotRef.current = buildSuperSnapshot();
//       } else if (savedTab === "onboarding") {
//         setOnboardingSaved(true);
//         onboardSnapshotRef.current = buildOnboardSnapshot();
//       }

//       const pdfType = savedTab === "super" ? "super_form" : savedTab;
//       await generateUploadAndDownloadPdf(
//         pdfType as "tfn" | "super_form" | "onboarding",
//       );

//       await fetchFormData(userId);

//       // Move to the next step in the Onboarding → TFN → Superannuation flow.
//       if (savedTab === "onboarding") {
//         goToTabDirect("tfn");
//       } else if (savedTab === "tfn") {
//         goToTabDirect("super");
//       } else if (savedTab === "super") {
//         // Superannuation is the final step. At this point onboarding and
//         // TFN were already required (and thus already saved) to unlock
//         // this tab, and this save just succeeded for super itself — so
//         // all three forms are now complete. Show the one-time completion
//         // alert, unless the profile has already been activated before
//         // (e.g. the user came back and re-saved this tab after editing).
//         if (!profileActivated) {
//           showCompletionAlert();
//         }
//       }
//     } catch (err: any) {
//       console.error("❌ Save/Upload Flow Error:", err);
//       Toast.show({
//         type: "error",
//         text1: "Save or Upload Failed",
//         text2:
//           err?.response?.data?.message ||
//           "Please check your connection and try again.",
//       });
//     } finally {
//       setLoading(false);
//     }
//   };

//   const isFormComplete = (tab: StaffTab): boolean => {
//     if (tab === "tfn") {
//       return !!(
//         tfnNumber &&
//         tfnTitle &&
//         tfnFullName &&
//         tfnDobBackend &&
//         tfnAddress &&
//         basisOfPayment &&
//         australianResident !== null &&
//         claimTaxFree !== null &&
//         hasDebt !== null &&
//         signatureTfn
//       );
//     }

//     if (tab === "super") {
//       return !!(
//         (superFullName || autoFullName) &&
//         signatureSuper &&
//         (fundChoice === "employer" ||
//           (fundChoice === "own" &&
//             superFundName &&
//             superFundAbn &&
//             superFundUsi &&
//             superMemberNumber)) &&
//         superConfirmation
//       );
//     }

//     if (tab === "onboarding") {
//       const isOtherVisaComplete =
//         workRights === "other" ? !!otherVisaType.trim() : true;

//       return !!(
//         // Existing fields
//         (
//           (onboardFullName || autoFullName) &&
//           onboardDobBackend &&
//           onboardAddress &&
//           onboardMobile &&
//           onboardEmail &&
//           passportNumber &&
//           passportCountry &&
//           passportExpiryBackend &&
//           workRights &&
//           isOtherVisaComplete &&
//           signatureOnboard &&
//           bankName &&
//           bsb &&
//           accountNumber &&
//           onboardTfn &&
//           onboardSuperFundName &&
//           onboardSuperUsi &&
//           onboardMemberNumber &&
//           securityLicence &&
//           securityExpiryBackend &&
//           firstAidNumber &&
//           firstAidExpiryBackend &&
//           // NEW: Make attachments mandatory
//           passportDoc?.trim() &&
//           securityLicenseDoc?.trim() &&
//           firstAidDoc?.trim()
//         )
//       );
//     }

//     return false;
//   };

//   if (fetching) {
//     return (
//       <SafeAreaView style={s.container}>
//         <View style={s.loadingWrap}>
//           <ActivityIndicator size="large" color={BRAND} />
//           <Text style={s.loadingText}>Loading your profile…</Text>
//         </View>
//       </SafeAreaView>
//     );
//   }

//   return (
//     <SafeAreaView style={s.container}>
//       <StatusBar barStyle="dark-content" backgroundColor="#f8faff" />

//       {/* Header */}
//       <View style={s.header}>
//         <TouchableOpacity onPress={handleBackPress} style={s.backBtn}>
//           <ArrowLeft size={20} color="#fff" />
//         </TouchableOpacity>
//         <Text style={s.headerTitle}>Staff Verification Forms</Text>
//         <View style={{ width: 40 }} />
//       </View>

//       {/* ── Tab Bar ── */}
//       <View style={s.tabBar}>
//         {[
//           { key: "onboarding", label: "Onboarding", Icon: BadgeCheck },
//           { key: "tfn", label: "TFN Declaration", Icon: FileText },
//           { key: "super", label: "Superannuation", Icon: Building2 },
//         ].map((tab) => {
//           const active = activeStaffTab === tab.key;
//           return (
//             <TouchableOpacity
//               key={tab.key}
//               style={[s.tabBtn, active && s.tabBtnActive]}
//               onPress={() => goToTab(tab.key as StaffTab)}
//               activeOpacity={0.7}
//             >
//               <tab.Icon size={18} color={active ? "#fff" : "#9AA9A6"} />
//               <Text style={[s.tabLabel, active && s.tabLabelActive]}>
//                 {tab.label}
//               </Text>
//             </TouchableOpacity>
//           );
//         })}
//       </View>

//       <ScrollView
//         contentContainerStyle={s.scrollContent}
//         keyboardShouldPersistTaps="handled"
//         nestedScrollEnabled={true} // ← THIS FIXES THE ERROR
//         showsVerticalScrollIndicator={true}
//       >
//         {activeStaffTab === "tfn" && (
//           <View style={s.card}>
//             <SectionLabel>Tax File Number</SectionLabel>
//             <Field label="TFN">
//               <StyledInput
//                 value={tfnNumber}
//                 onChangeText={setTfnNumber}
//                 placeholder="000 000 000"
//                 keyboardType="numeric"
//                 maxLength={11}
//               />
//             </Field>

//             <SectionLabel>Personal Details</SectionLabel>
//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Title">
//                   <TouchableOpacity
//                     style={s.selectBtn}
//                     onPress={() => setShowTitleModal(true)}
//                   >
//                     <Text
//                       style={[s.selectText, !tfnTitle && { color: "#9AA9A6" }]}
//                     >
//                       {tfnTitle || "Mr/Ms"}
//                     </Text>
//                     <ChevronDown size={14} color="#9AA9A6" />
//                   </TouchableOpacity>
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Full Name">
//                   <StyledInput
//                     value={tfnFullName}
//                     onChangeText={setTfnFullName}
//                     placeholder="Jane Smith"
//                   />
//                 </Field>
//               </View>
//             </View>

//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Previous name (if any)">
//                   <StyledInput
//                     value={tfnPrevName}
//                     onChangeText={setTfnPrevName}
//                     placeholder="—"
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Date of Birth">
//                   <DateButton
//                     disabled
//                     value={tfnDob}
//                     placeholder="dd/mm/yyyy"
//                     // onPress={() => openDatePicker("tfnDob")}
//                   />
//                 </Field>
//               </View>
//             </View>

//             <SectionLabel>Residential Address</SectionLabel>
//             <Field label="Residential Address">
//               <StyledInput
//                 value={tfnAddress}
//                 onChangeText={handleTfnAddressChange}
//                 placeholder="Start typing your address..."
//                 multiline={true}
//                 numberOfLines={3}
//                 textAlignVertical="top"
//               />
//             </Field>
//             {showTfnSuggestions && tfnAddressSuggestions.length > 0 && (
//               <View style={s.suggestionsContainer}>
//                 {tfnAddressSuggestions.map((item) => (
//                   <TouchableOpacity
//                     key={item.place_id}
//                     style={s.suggestionItem}
//                     onPress={() => {
//                       setTfnAddress(item.description);
//                       setTfnAddressSuggestions([]);
//                       setShowTfnSuggestions(false);
//                     }}
//                   >
//                     <Text style={s.suggestionText}>{item.description}</Text>
//                   </TouchableOpacity>
//                 ))}
//               </View>
//             )}

//             <SectionLabel>Employment</SectionLabel>
//             <Field label="Employment Type">
//               <RadioGroup
//                 options={[
//                   { label: "Full-time", value: "full-time" },
//                   { label: "Part-time", value: "part-time" },
//                   { label: "Casual", value: "casual" },
//                 ]}
//                 value={basisOfPayment}
//                 onChange={setBasisOfPayment}
//               />
//             </Field>

//             <SectionLabel>Declarations</SectionLabel>
//             <Field label="Australian resident for tax?">
//               <YesNoGroup
//                 value={australianResident}
//                 onChange={setAustralianResident}
//               />
//             </Field>
//             <Field label="Claim tax-free threshold?">
//               <YesNoGroup value={claimTaxFree} onChange={setClaimTaxFree} />
//             </Field>
//             <Field label="Have HELP / VSL / trade debt?">
//               <YesNoGroup value={hasDebt} onChange={setHasDebt} />
//             </Field>

//             <SectionLabel>Signature & Date</SectionLabel>
//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Signature">
//                   <SignatureButton
//                     value={signatureTfn}
//                     onPress={() => openSignature("tfn")}
//                     onClear={() => setSignatureTfn("")}
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Date">
//                   <DateButton
//                     value={dateTfn}
//                     placeholder="dd/mm/yyyy"
//                     disabled
//                     // onPress={() => openDatePicker("dateTfn")}
//                   />
//                 </Field>
//               </View>
//             </View>

//             <SaveButton
//               label="Save TFN & Next"
//               loading={loading}
//               disabled={!isFormComplete(activeStaffTab)}
//               onPress={handleSave}
//             />
//           </View>
//         )}

//         {/* ── SUPER TAB ── */}
//         {activeStaffTab === "super" && (
//           <View style={s.card}>
//             <SectionLabel>Employee Details</SectionLabel>
//             {/* Full Name — editable, autofilled from staff info */}
//             <Field label="Full Name">
//               <StyledInput
//                 value={superFullName}
//                 onChangeText={setSuperFullName}
//                 placeholder="Full Name"
//               />
//             </Field>
//             <Field label="Employee number (if known)">
//               <StyledInput
//                 value={superEmployeeNumber}
//                 onChangeText={setSuperEmployeeNumber}
//                 placeholder="Optional"
//               />
//             </Field>

//             <SectionLabel>Fund Choice</SectionLabel>
//             <RadioGroup
//               options={[
//                 { label: "I nominate my own super fund", value: "own" },
//                 {
//                   label: "Use the employer's default super fund",
//                   value: "employer",
//                 },
//               ]}
//               value={fundChoice}
//               onChange={(v: any) => setFundChoice(v)}
//             />

//             {fundChoice === "own" && (
//               <View style={s.ownFundBox}>
//                 <View style={s.row2}>
//                   <View style={{ flex: 1 }}>
//                     <Field label="Fund name">
//                       <StyledInput
//                         value={superFundName}
//                         onChangeText={setSuperFundName}
//                         placeholder="e.g. AustralianSuper"
//                       />
//                     </Field>
//                   </View>
//                   <View style={{ flex: 1 }}>
//                     <Field label="Fund ABN">
//                       <StyledInput
//                         value={superFundAbn}
//                         onChangeText={setSuperFundAbn}
//                         placeholder="12 345 678 901"
//                         keyboardType="numeric"
//                       />
//                     </Field>
//                   </View>
//                 </View>
//                 <View style={s.row2}>
//                   <View style={{ flex: 1 }}>
//                     <Field label="Fund USI">
//                       <StyledInput
//                         value={superFundUsi}
//                         onChangeText={setSuperFundUsi}
//                         placeholder="e.g. 12345678901001"
//                       />
//                     </Field>
//                   </View>
//                   <View style={{ flex: 1 }}>
//                     <Field label="Member account No.">
//                       <StyledInput
//                         value={superMemberNumber}
//                         onChangeText={setSuperMemberNumber}
//                         placeholder="Account Number"
//                       />
//                     </Field>
//                   </View>
//                 </View>
//               </View>
//             )}

//             <SectionLabel>Signature & Date</SectionLabel>
//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Signature">
//                   <SignatureButton
//                     value={signatureSuper}
//                     onPress={() => openSignature("super")}
//                     onClear={() => setSignatureSuper("")}
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Date">
//                   <DateButton
//                     value={dateSuper}
//                     placeholder="dd/mm/yyyy"
//                     disabled
//                     // onPress={() => openDatePicker("dateSuper")}
//                   />
//                 </Field>
//               </View>
//             </View>

//             <Field label="Declaration">
//               <TouchableOpacity
//                 style={{
//                   flexDirection: "row",
//                   alignItems: "center",
//                   marginVertical: 10,
//                 }}
//                 onPress={() => setSuperConfirmation(!superConfirmation)}
//               >
//                 <View
//                   style={{
//                     width: 20,
//                     height: 20,
//                     borderWidth: 1,
//                     borderColor: "#9AA9A6",
//                     marginRight: 10,
//                     justifyContent: "center",
//                     alignItems: "center",
//                     backgroundColor: superConfirmation
//                       ? "#087F72"
//                       : "transparent",
//                   }}
//                 >
//                   {superConfirmation && (
//                     <Text
//                       style={{
//                         color: "#fff",
//                         fontSize: 14,
//                         fontWeight: "bold",
//                       }}
//                     >
//                       ✓
//                     </Text>
//                   )}
//                 </View>
//                 <Text style={{ fontSize: 12, flex: 1, color: "#989696" }}>
//                   I confirm that the superannuation fund details provided are
//                   correct. I understand my super contributions will be paid into
//                   the fund I have selected above.
//                 </Text>
//               </TouchableOpacity>
//             </Field>

//             <SaveButton
//               label="Save Superannuation"
//               loading={loading}
//               disabled={!isFormComplete(activeStaffTab)}
//               onPress={handleSave}
//             />
//           </View>
//         )}

//         {/* ── ONBOARDING TAB ── */}
//         {activeStaffTab === "onboarding" && (
//           <View style={s.card}>
//             <SectionLabel>1. Contact Info</SectionLabel>

//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 {/* Full Name — editable, autofilled */}
//                 <Field label="Full Name (As per ID)">
//                   <StyledInput
//                     value={onboardFullName}
//                     onChangeText={setOnboardFullName}
//                     placeholder="Full Name"
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 {/* Mobile — editable, autofilled */}
//                 <Field label="Mobile Number">
//                   <StyledInput
//                     value={onboardMobile}
//                     onChangeText={setOnboardMobile}
//                     placeholder="0400 000 000"
//                     keyboardType="phone-pad"
//                   />
//                 </Field>
//               </View>
//             </View>

//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 {/* Email — DISABLED (read-only) */}
//                 <Field label="Email Address">
//                   <View style={[s.input, s.disabledInput]}>
//                     <Text style={s.disabledText} numberOfLines={1}>
//                       {onboardEmail || "name@domain.com"}
//                     </Text>
//                   </View>
//                 </Field>
//               </View>
//             </View>

//             <View style={{ flex: 1 }}>
//               <Field label="Date of Birth">
//                 <DateButton
//                   disabled
//                   value={onboardDob}
//                   placeholder="dd/mm/yyyy"
//                   // onPress={() => openDatePicker("onboardDob")}
//                 />
//               </Field>
//             </View>

//             <SectionLabel>Residential Details</SectionLabel>
//             <Field label="Residential Address">
//               <StyledInput
//                 value={onboardAddress}
//                 onChangeText={handleOnboardAddressChange}
//                 placeholder="Start typing your address..."
//                 multiline={true}
//                 numberOfLines={3}
//                 textAlignVertical="top"
//               />
//             </Field>
//             {showOnboardSuggestions && onboardAddressSuggestions.length > 0 && (
//               <View style={s.suggestionsContainer}>
//                 {onboardAddressSuggestions.map((item) => (
//                   <TouchableOpacity
//                     key={item.place_id}
//                     style={s.suggestionItem}
//                     onPress={() => {
//                       setOnboardAddress(item.description);
//                       setOnboardAddressSuggestions([]);
//                       setShowOnboardSuggestions(false);
//                     }}
//                   >
//                     <Text style={s.suggestionText}>{item.description}</Text>
//                   </TouchableOpacity>
//                 ))}
//               </View>
//             )}
//             <SectionLabel>2. Passport & Work Rights</SectionLabel>
//             <View style={s.row3}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Passport Number">
//                   <StyledInput
//                     value={passportNumber}
//                     onChangeText={setPassportNumber}
//                     placeholder="N1234567"
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Country">
//                   <StyledInput
//                     value={passportCountry}
//                     onChangeText={setPassportCountry}
//                     placeholder="Australia"
//                   />
//                 </Field>
//               </View>
//             </View>
//             <View style={{ flex: 1 }}>
//               <Field label="Passport Expiry">
//                 <DateButton
//                   value={passportExpiry}
//                   placeholder="dd/mm/yyyy"
//                   onPress={() => openDatePicker("passportExp")}
//                 />
//               </Field>
//             </View>

//             <DocUploadField
//               label="Upload Passport Document"
//               required
//               fileName={passportDocName}
//               uploading={passportDocUploading}
//               storedName={passportDoc}
//               onPick={() =>
//                 uploadDocumentFile(
//                   setPassportDocUploading,
//                   setPassportDocName,
//                   setPassportDoc,
//                   "passport",
//                 )
//               }
//               onView={() => openDocument(passportDoc)}
//               onClear={() => {
//                 setPassportDoc("");
//                 setPassportDocName("");
//                 clearDocCheck("passport");
//               }}
//             />

//             <Field label="Work Rights In Australia">
//               <RadioGroup
//                 options={[
//                   {
//                     label: "Australian Citizen / Permanent Resident",
//                     value: "citizen",
//                   },
//                   { label: "Student Visa", value: "student" },
//                   { label: "Temporary Visa Holder", value: "temporary" },
//                   { label: "Other Visa (please specify)", value: "other" },
//                 ]}
//                 value={workRights}
//                 onChange={setWorkRights}
//               />
//             </Field>

//             {workRights === "other" && (
//               <Field label="Visa Type">
//                 <StyledInput
//                   value={otherVisaType}
//                   onChangeText={setOtherVisaType}
//                   placeholder="Specify your visa type"
//                 />
//               </Field>
//             )}
//             <View style={{ opacity: 0.5 }} pointerEvents="none">
//               <SectionLabel>3. 100-Point Identification Check</SectionLabel>
//               <View style={s.idTable}>
//                 <IdCheckRow
//                   label="Birth Certificate, Passport, or Citizenship Certificate - 70 Points"
//                   checked={idChecks.primary_id}
//                   onPress={() =>
//                     setIdChecks((p) => ({ ...p, primary_id: !p.primary_id }))
//                   }
//                 />
//                 <IdCheckRow
//                   label="Driver Licence or Government Issued Photo ID - 40 Points"
//                   checked={idChecks.drivers_license}
//                   onPress={() =>
//                     setIdChecks((p) => ({
//                       ...p,
//                       drivers_license: !p.drivers_license,
//                     }))
//                   }
//                 />
//                 <IdCheckRow
//                   label="Security Licence (Mandatory) - 40 Points"
//                   checked={idChecks.security_license}
//                   onPress={() =>
//                     setIdChecks((p) => ({
//                       ...p,
//                       security_license: !p.security_license,
//                     }))
//                   }
//                 />
//                 <IdCheckRow
//                   label="Medicare Card, Utility Bill, or Bank Statement - 25 Points"
//                   checked={idChecks.medicare_or_utility}
//                   onPress={() =>
//                     setIdChecks((p) => ({
//                       ...p,
//                       medicare_or_utility: !p.medicare_or_utility,
//                     }))
//                   }
//                 />
//               </View>
//             </View>

//             <SectionLabel>4. Bank Details</SectionLabel>
//             <Field label="Bank Name">
//               <StyledInput
//                 value={bankName}
//                 onChangeText={setBankName}
//                 placeholder="e.g. CommBank"
//               />
//             </Field>
//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="BSB">
//                   <StyledInput
//                     value={bsb}
//                     onChangeText={setBsb}
//                     placeholder="000-000"
//                     keyboardType="numeric"
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Account Number">
//                   <StyledInput
//                     value={accountNumber}
//                     onChangeText={setAccountNumber}
//                     placeholder="1234 5678"
//                     keyboardType="numeric"
//                   />
//                 </Field>
//               </View>
//             </View>

//             <SectionLabel>5. Tax & Superannuation Details</SectionLabel>
//             <Field label="Tax File Number (TFN)">
//               <StyledInput
//                 value={onboardTfn}
//                 onChangeText={setOnboardTfn}
//                 placeholder="000 000 000"
//                 keyboardType="numeric"
//                 maxLength={11}
//               />
//             </Field>
//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Super Fund Name">
//                   <StyledInput
//                     value={onboardSuperFundName}
//                     onChangeText={setOnboardSuperFundName}
//                     placeholder="e.g. AustralianSuper"
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Super USI">
//                   <StyledInput
//                     value={onboardSuperUsi}
//                     onChangeText={setOnboardSuperUsi}
//                     placeholder="123456789012345"
//                   />
//                 </Field>
//               </View>
//             </View>
//             <Field label="Member Number">
//               <StyledInput
//                 value={onboardMemberNumber}
//                 onChangeText={setOnboardMemberNumber}
//                 placeholder="Member Account Number"
//               />
//             </Field>

//             <SectionLabel>6. Licence & Certification</SectionLabel>

//             <View style={{ flex: 1 }}>
//               <Field label="Security licence No.">
//                 <View
//                   style={[
//                     s.secVerifyRow,
//                     isSecurityVerified && s.secVerifyRowVerified,
//                   ]}
//                 >
//                   <TextInput
//                     style={s.secVerifyInput}
//                     value={securityLicence}
//                     onChangeText={(text: string) => {
//                       setSecurityLicence(text.toUpperCase());
//                       if (isSecurityVerified) {
//                         setIsSecurityVerified(false);
//                         setSecurityExpiry("");
//                         setSecurityExpiryBackend("");
//                       }
//                     }}
//                     placeholder="VIC 123456"
//                     placeholderTextColor="rgba(255,255,255,0.4)"
//                     autoCorrect={false}
//                     autoCapitalize="characters"
//                   />
//                   <TouchableOpacity
//                     style={[
//                       s.secVerifyBtn,
//                       verifyingSecurity && { opacity: 0.7 },
//                     ]}
//                     disabled={verifyingSecurity}
//                     onPress={handleVerifySecurityLicence}
//                   >
//                     {verifyingSecurity ? (
//                       <ActivityIndicator color="#fff" size="small" />
//                     ) : (
//                       <Text style={s.secVerifyBtnText}>
//                         {isSecurityVerified ? "Re-verify" : "Verify"}
//                       </Text>
//                     )}
//                   </TouchableOpacity>
//                 </View>
//               </Field>
//             </View>

//             <View style={{ flex: 1 }}>
//               <Field label="Security Licence Expiry">
//                 <TouchableOpacity
//                   style={[s.dateBtn, isSecurityVerified && s.dateBtnLocked]}
//                   disabled={isSecurityVerified}
//                   onPress={() => {
//                     if (!isSecurityVerified) openDatePicker("secExp");
//                   }}
//                   activeOpacity={isSecurityVerified ? 1 : 0.7}
//                 >
//                   <Text
//                     style={[
//                       s.dateBtnText,
//                       !securityExpiry && { color: "rgba(255,255,255,0.4)" },
//                       isSecurityVerified && { color: BRAND },
//                     ]}
//                   >
//                     {securityExpiry || "dd/mm/yyyy"}
//                   </Text>
//                   {isSecurityVerified && (
//                     <Lock size={16} color={BRAND} style={{ marginLeft: 8 }} />
//                   )}
//                 </TouchableOpacity>
//               </Field>
//             </View>

//             <DocUploadField
//               label="Upload Security Licence Document"
//               required
//               fileName={securityLicenseDocName}
//               uploading={securityLicenseDocUploading}
//               storedName={securityLicenseDoc}
//               onPick={() =>
//                 uploadDocumentFile(
//                   setSecurityLicenseDocUploading,
//                   setSecurityLicenseDocName,
//                   setSecurityLicenseDoc,
//                   "security",
//                 )
//               }
//               onView={() => openDocument(securityLicenseDoc)}
//               onClear={() => {
//                 setSecurityLicenseDoc("");
//                 setSecurityLicenseDocName("");
//                 clearDocCheck("security");
//               }}
//             />

//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="First Aid Certificate No.">
//                   <StyledInput
//                     value={firstAidNumber}
//                     onChangeText={setFirstAidNumber}
//                     placeholder="FA-001234"
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="First Aid Expiry">
//                   <DateButton
//                     value={firstAidExpiry}
//                     placeholder="dd/mm/yyyy"
//                     onPress={() => openDatePicker("faExp")}
//                   />
//                 </Field>
//               </View>
//             </View>

//             <DocUploadField
//               label="Upload First Aid Document"
//               required
//               fileName={firstAidDocName}
//               uploading={firstAidDocUploading}
//               storedName={firstAidDoc}
//               onPick={() =>
//                 uploadDocumentFile(
//                   setFirstAidDocUploading,
//                   setFirstAidDocName,
//                   setFirstAidDoc,
//                   "firstAid",
//                 )
//               }
//               onView={() => openDocument(firstAidDoc)}
//               onClear={() => {
//                 setFirstAidDoc("");
//                 setFirstAidDocName("");
//                 clearDocCheck("firstAid");
//               }}
//             />

//             <SectionLabel>Declaration & Signature</SectionLabel>
//             <View style={s.row2}>
//               <View style={{ flex: 1 }}>
//                 <Field label="Employee signature">
//                   <SignatureButton
//                     value={signatureOnboard}
//                     onPress={() => openSignature("onboard")}
//                     onClear={() => setSignatureOnboard("")}
//                   />
//                 </Field>
//               </View>
//               <View style={{ flex: 1 }}>
//                 <Field label="Date">
//                   <DateButton
//                     disabled
//                     value={dateOnboard}
//                     placeholder="dd/mm/yyyy"
//                     // onPress={() => openDatePicker("dateOnboard")}
//                   />
//                 </Field>
//               </View>
//             </View>

//             <SaveButton
//               label="Save Onboarding Form & Next"
//               loading={loading}
//               disabled={!isFormComplete(activeStaffTab)}
//               onPress={handleSave}
//             />
//           </View>
//         )}
//       </ScrollView>

//       {/* Date Picker Overlay */}
//       {showDatePicker && (
//         <DateTimePicker
//           value={new Date()}
//           mode="date"
//           textColor="#fff"
//           display={Platform.OS === "ios" ? "spinner" : "default"}
//           onChange={handleDateChange}
//         />
//       )}

//       <Modal
//         visible={showSignatureModal}
//         animationType="slide"
//         statusBarTranslucent
//       >
//         <SafeAreaView style={{ flex: 1, backgroundColor: "#0B1220" }}>
//           {/* ── Header ── */}
//           <View style={s.sigModalHeader}>
//             <TouchableOpacity
//               onPress={() => setShowSignatureModal(false)}
//               style={s.sigCancelBtn}
//               activeOpacity={0.7}
//             >
//               <X size={18} color="#F87171" />
//               <Text style={s.sigCancelText}>Cancel</Text>
//             </TouchableOpacity>

//             <Text style={s.sigModalTitle}>Draw Signature</Text>
//             <View style={{ width: 80 }} />
//           </View>

//           {/* ── Hint ── */}
//           <View style={s.sigHint}>
//             <Text style={s.sigHintText}>
//               Use your finger to draw your signature in the area below
//             </Text>
//           </View>

//           {/* ── Canvas ── */}
//           <View style={{ flex: 1, marginHorizontal: 16, marginTop: 12 }}>
//             <View style={s.sigCanvasCard}>
//               <SignatureScreen
//                 ref={signatureRef}
//                 onOK={(sig) => handleSaveSignature(sig)}
//                 onEmpty={() =>
//                   Toast.show({
//                     type: "error",
//                     text1: "Please draw a signature",
//                   })
//                 }
//                 autoClear={false}
//                 descriptionText=""
//                 clearText=" "
//                 confirmText=" "
//                 webStyle={`
//             * { box-sizing: border-box; }
//             html, body {
//               width: 100%; height: 100%;
//               margin: 0; padding: 0;
//               overflow: hidden;
//               background: transparent;
//             }
//             .m-signature-pad {
//               position: absolute; inset: 0;
//               box-shadow: none; border: none;
//               background: transparent;
//             }
//             .m-signature-pad--body {
//               position: absolute;
//               top: 0; left: 0; right: 0; bottom: 0;
//               border: none;
//               background: #ffffff;
//               border-radius: 16px;
//             }
//             canvas {
//               width: 100% !important;
//               height: 100% !important;
//               border-radius: 16px;
//             }
//             /* Hide default footer completely */
//             .m-signature-pad--footer { display: none !important; }
//           `}
//               />
//             </View>
//           </View>

//           {/* ── Beautiful Action Card ── */}
//           <View style={s.sigActionCard}>
//             {/* Clear */}
//             <TouchableOpacity
//               style={s.sigBtnClear}
//               activeOpacity={0.8}
//               onPress={() => signatureRef.current?.clearSignature()}
//             >
//               <Trash2 size={18} color="#F87171" />
//               <Text style={s.sigBtnClearText}>Clear</Text>
//             </TouchableOpacity>

//             {/* Undo */}
//             <TouchableOpacity
//               style={s.sigBtnUndo}
//               activeOpacity={0.8}
//               onPress={() => signatureRef.current?.undo()}
//             >
//               <RotateCcw size={18} color="#9AA9A6" />
//               <Text style={s.sigBtnUndoText}>Undo</Text>
//             </TouchableOpacity>

//             {/* Save */}
//             <TouchableOpacity
//               style={s.sigBtnSave}
//               activeOpacity={0.85}
//               onPress={() => signatureRef.current?.readSignature()}
//             >
//               <Check size={18} color="#03211E" />
//               <Text style={s.sigBtnSaveText}>Save Signature</Text>
//             </TouchableOpacity>
//           </View>
//         </SafeAreaView>
//       </Modal>

//       {/* Title Options Modal */}
//       <Modal visible={showTitleModal} transparent animationType="fade">
//         <TouchableOpacity
//           style={s.modalOverlay}
//           activeOpacity={1}
//           onPress={() => setShowTitleModal(false)}
//         >
//           <View style={s.modalSheet}>
//             <View style={s.modalHandle} />
//             <Text style={s.modalSheetTitle}>Select Title</Text>
//             {titleOptions.map((t) => (
//               <TouchableOpacity
//                 key={t}
//                 style={[s.modalOption, tfnTitle === t && s.modalOptionActive]}
//                 onPress={() => {
//                   setTfnTitle(t);
//                   setShowTitleModal(false);
//                 }}
//               >
//                 <Text
//                   style={[
//                     s.modalOptionText,
//                     tfnTitle === t && s.modalOptionTextActive,
//                   ]}
//                 >
//                   {t}
//                 </Text>
//                 {tfnTitle === t && <Check size={16} color={BRAND_DARK} />}
//               </TouchableOpacity>
//             ))}
//           </View>
//         </TouchableOpacity>
//       </Modal>

//       {/* ── Custom Completion Alert Modal ── */}
//       <Modal
//         visible={showCustomAlert}
//         transparent={true}
//         animationType="fade"
//         onRequestClose={() => {}}
//       >
//         <View style={s.modalOverlay1}>
//           <View style={s.alertContainer}>
//             <View style={s.alertIconContainer}>
//               <BadgeCheck size={36} color={BRAND} />
//             </View>
//             <Text style={s.alertTitle}>Forms Complete</Text>
//             <Text style={s.alertMessage}>
//               Great! All required documents and forms are complete. Click Finish
//               & Activate to activate your profile.
//             </Text>
//             <TouchableOpacity
//               style={s.alertButton}
//               onPress={() => {
//                 setShowCustomAlert(false);
//                 handleActivateProfile();
//               }}
//               activeOpacity={0.8}
//             >
//               <Text style={s.alertButtonText}>Finish & Activate</Text>
//             </TouchableOpacity>
//           </View>
//         </View>
//       </Modal>
//     </SafeAreaView>
//   );
// };

// // ══════════════════ Reusable Form Components ══════════════════
// const SectionLabel = ({ children }: { children: string }) => (
//   <View style={s.sectionLabelWrap}>
//     <Text style={s.sectionLabelText}>{children}</Text>
//   </View>
// );

// const Field = ({ label, children }: { label: string; children: any }) => (
//   <View style={s.fieldWrapper}>
//     <Text style={s.label}>
//       {label} <Text style={{ color: "red" }}>*</Text>
//     </Text>
//     {children}
//   </View>
// );

// const StyledInput = (props: any) => (
//   <TextInput
//     style={s.input}
//     placeholderTextColor="rgba(255,255,255,0.4)"
//     autoCorrect={false}
//     {...props}
//   />
// );

// const DateButton = ({ value, placeholder, onPress, disabled }: any) => (
//   <TouchableOpacity
//     style={[s.dateBtn, disabled && s.dateBtnLocked]}
//     onPress={disabled ? undefined : onPress}
//     disabled={disabled}
//     activeOpacity={disabled ? 1 : 0.7}
//   >
//     <Text
//       style={[
//         s.dateBtnText,
//         !value && { color: "rgba(255,255,255,0.4)" },
//         disabled && value && { color: BRAND },
//       ]}
//     >
//       {value || placeholder}
//     </Text>
//     {disabled && value ? (
//       <Lock size={16} color={BRAND} style={{ marginLeft: 8 }} />
//     ) : null}
//   </TouchableOpacity>
// );

// const SignatureButton = ({ value, onPress, onClear }: any) => (
//   <View style={s.sigContainer}>
//     {value ? (
//       <View style={s.sigUploadedBox}>
//         <Text style={s.sigUploadedText}>✓ Signature Added</Text>
//         <TouchableOpacity onPress={onClear} style={s.sigClearBtn}>
//           <X size={14} color="#EF4444" />
//         </TouchableOpacity>
//       </View>
//     ) : (
//       <TouchableOpacity style={s.sigPlaceholderBtn} onPress={onPress}>
//         <Text style={s.sigPlaceholderText}>Tap to add signature</Text>
//       </TouchableOpacity>
//     )}
//   </View>
// );

// const SaveButton = ({ label, loading, onPress, disabled }: any) => (
//   <TouchableOpacity
//     style={[s.saveBtn, disabled && { opacity: 0.5 }]}
//     onPress={onPress}
//     disabled={loading || disabled}
//   >
//     {loading ? (
//       <ActivityIndicator size="small" color={BRAND_DARK} />
//     ) : (
//       <Text style={s.saveBtnText}>{label}</Text>
//     )}
//   </TouchableOpacity>
// );

// // Replace your current IdCheckRow component with this improved version:
// const IdCheckRow = ({ label, checked, onPress }: any) => (
//   <TouchableOpacity style={s.idRow} onPress={onPress} activeOpacity={0.7}>
//     <Text style={s.idRowText} numberOfLines={2} ellipsizeMode="tail">
//       {label}
//     </Text>

//     <View style={[s.idCheckCircle, checked && s.idCheckCircleOn]}>
//       {checked && <Check size={14} color={BRAND_DARK} />}
//     </View>
//   </TouchableOpacity>
// );

// const RadioGroup = ({ options, value, onChange }: any) => (
//   <View style={s.radioGroup}>
//     {options.map((opt: any) => (
//       <TouchableOpacity
//         key={opt.value}
//         style={s.radioOpt}
//         onPress={() => onChange(opt.value)}
//       >
//         <View style={[s.radioCircle, value === opt.value && s.radioCircleOn]}>
//           {value === opt.value && <View style={s.radioDot} />}
//         </View>
//         <Text style={[s.radioLabel, value === opt.value && s.radioLabelOn]}>
//           {opt.label}
//         </Text>
//       </TouchableOpacity>
//     ))}
//   </View>
// );

// const YesNoGroup = ({ value, onChange }: any) => (
//   <View style={s.yesNoRow}>
//     {["yes", "no"].map((opt) => (
//       <TouchableOpacity
//         key={opt}
//         style={[s.yesNoBtn, value === opt && s.yesNoBtnOn]}
//         onPress={() => onChange(opt)}
//       >
//         <Text style={[s.yesNoText, value === opt && s.yesNoTextOn]}>
//           {opt.toUpperCase()}
//         </Text>
//       </TouchableOpacity>
//     ))}
//   </View>
// );

// const DocUploadField = ({
//   label,
//   required,
//   fileName,
//   uploading,
//   storedName,
//   onPick,
//   onView,
//   onClear,
// }: {
//   label: string;
//   required?: boolean;
//   fileName: string;
//   uploading: boolean;
//   storedName: string;
//   onPick: () => void;
//   onView: () => void;
//   onClear: () => void;
// }) => (
//   <View style={s.fieldWrap}>
//     <Text style={s.fieldLabel}>
//       {label}
//       {required && <Text style={{ color: ERROR }}> *</Text>}
//     </Text>
//     <View style={s.docUploadRow}>
//       <TouchableOpacity
//         style={s.docPickBtn}
//         onPress={onPick}
//         disabled={uploading}
//       >
//         {uploading ? (
//           <ActivityIndicator size="small" color={BRAND_DARK} />
//         ) : (
//           <Text style={s.docPickBtnText}>Choose File</Text>
//         )}
//       </TouchableOpacity>
//       <Text style={s.docFileName} numberOfLines={1} ellipsizeMode="middle">
//         {fileName || "No file chosen"}
//       </Text>
//       {storedName ? (
//         <TouchableOpacity onPress={onClear} style={s.docClearBtn}>
//           <X size={14} color={ERROR} />
//         </TouchableOpacity>
//       ) : null}
//     </View>
//     {storedName ? (
//       <TouchableOpacity style={s.docViewBtn} onPress={onView}>
//         <FileText size={14} color={BRAND} />
//         <Text style={s.docViewBtnText}>View Already Attached Document</Text>
//       </TouchableOpacity>
//     ) : null}
//   </View>
// );

// const s = StyleSheet.create({
//   container: { flex: 1, backgroundColor: "#050807", paddingTop: 25 },
//   fieldWrapper: { marginBottom: 12 },
//   label: { fontSize: 10, fontWeight: "600", color: "#929294", marginBottom: 4 },
//   asterisk: { color: "#EF4444", fontWeight: "bold" },
//   loadingWrap: { flex: 1, justifyContent: "center", alignItems: "center" },
//   loadingText: { marginTop: 12, color: "#fff", fontSize: 14 },
//   header: {
//     height: 56,
//     backgroundColor: BRAND_DARK,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     paddingHorizontal: 12,
//   },
//   headerTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
//   backBtn: {
//     width: 40,
//     height: 40,
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   tabBar: {
//     flexDirection: "row",
//     backgroundColor: BRAND_LIGHT,
//     padding: 4,
//     borderRadius: 8,
//     marginHorizontal: 10,
//     marginTop: 5,
//   },
//   tabItem: {
//     flex: 1,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 8,
//     borderRadius: 6,
//     gap: 6,
//   },
//   suggestionsContainer: {
//     backgroundColor: "#141C1B",
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     borderRadius: 10,
//     marginTop: 4,
//     marginBottom: 12,
//     maxHeight: 220,
//     overflow: "hidden",
//     zIndex: 10,
//   },
//   suggestionItem: {
//     padding: 14,
//     borderBottomWidth: 1,
//     borderBottomColor: "#2A3836",
//   },
//   suggestionText: { color: "#fff", fontSize: 13, lineHeight: 20 },
//   tabItemActive: { backgroundColor: BRAND },
//   tabText: { fontSize: 11, fontWeight: "600", color: "#9AA9A6" },
//   tabTextActive: { color: BRAND_DARK },
//   scrollContent: { padding: 12, paddingBottom: 40 },
//   card: {
//     backgroundColor: CARD_BG,
//     borderRadius: 16,
//     padding: 14,
//     borderWidth: 1,
//     borderColor: "darkgray",
//   },
//   sectionLabelWrap: {
//     marginTop: 5,
//     marginBottom: 6,
//     borderLeftWidth: 3,
//     borderLeftColor: BRAND,
//     paddingLeft: 8,
//   },
//   sectionLabelText: {
//     color: BRAND,
//     fontSize: 13,
//     fontWeight: "700",
//     textTransform: "uppercase",
//   },
//   fieldWrap: { marginBottom: 12 },
//   fieldLabel: {
//     color: "#9AA9A6",
//     fontSize: 11,
//     fontWeight: "600",
//     marginBottom: 4,
//   },
//   input: {
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     borderRadius: 6,
//     paddingHorizontal: 12,
//     paddingVertical: 10,
//     fontSize: 12,
//     color: "#fff",
//   },
//   // ── Disabled field style (email) ──────────────────────────────────────────
//   disabledInput: {
//     backgroundColor: "rgba(71,85,105,0.3)",
//     borderColor: "#2A3836",
//     justifyContent: "center",
//     minHeight: 40,
//   },
//   disabledText: {
//     color: "rgba(255,255,255,0.4)",
//     fontSize: 12,
//   },
//   row2: { flexDirection: "row", gap: 10 },
//   row3: { flexDirection: "row", gap: 8 },
//   selectBtn: {
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     borderRadius: 10,
//     paddingHorizontal: 12,
//     paddingVertical: 10,
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//   },
//   selectText: { color: "#fff", fontSize: 14 },
//   dateBtn: {
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     borderRadius: 7,
//     paddingHorizontal: 12,
//     paddingVertical: 10,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//   },
//   dateBtnLocked: {
//     borderColor: BRAND,
//     backgroundColor: "rgba(137,231,208,0.08)",
//   },
//   dateBtnText: { color: "#fff", fontSize: 12 },
//   sigContainer: { height: 44, justifyContent: "center" },
//   sigPlaceholderBtn: {
//     borderWidth: 1,
//     borderStyle: "dashed",
//     borderColor: BRAND,
//     borderRadius: 10,
//     height: "100%",
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   sigPlaceholderText: { color: BRAND, fontSize: 13, fontWeight: "600" },
//   sigUploadedBox: {
//     borderWidth: 1,
//     borderColor: BRAND,
//     borderRadius: 10,
//     height: "100%",
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//     paddingHorizontal: 12,
//   },
//   sigUploadedText: { color: BRAND, fontSize: 13, fontWeight: "600" },
//   sigClearBtn: { padding: 4 },
//   saveBtn: {
//     backgroundColor: BRAND,
//     borderRadius: 12,
//     paddingVertical: 14,
//     alignItems: "center",
//     marginTop: 20,
//   },
//   saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
//   downloadBtn: {
//     flexDirection: "row",
//     backgroundColor: "#fff",
//     borderRadius: 12,
//     paddingVertical: 12,
//     alignItems: "center",
//     justifyContent: "center",
//     marginTop: 12,
//     gap: 8,
//   },
//   downloadBtnText: { fontSize: 14, fontWeight: "700" },
//   ownFundBox: {
//     backgroundColor: "rgba(0,0,0,0.15)",
//     padding: 10,
//     borderRadius: 12,
//     marginTop: 4,
//     marginBottom: 12,
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//   },
//   radioGroup: { gap: 8, marginVertical: 4 },
//   radioOpt: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 8,
//     paddingVertical: 4,
//   },
//   radioCircle: {
//     width: 16,
//     height: 16,
//     borderRadius: 8,
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   radioCircleOn: { borderColor: BRAND },
//   radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: BRAND },
//   radioLabel: { color: "#9AA9A6", fontSize: 13 },
//   radioLabelOn: { color: "#fff" },
//   yesNoRow: { flexDirection: "row", gap: 10, marginTop: 4 },
//   yesNoBtn: {
//     flex: 1,
//     height: 40,
//     borderRadius: 10,
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   yesNoBtnOn: {
//     backgroundColor: "rgba(137, 231, 208, 0.15)",
//     borderColor: BRAND,
//   },
//   yesNoText: { fontSize: 13, color: "#9AA9A6", fontWeight: "600" },
//   yesNoTextOn: { color: BRAND },

//   modalOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(0, 0, 0, 0.6)",
//     justifyContent: "flex-end",
//   },
//   modalSheet: {
//     backgroundColor: CARD_BG,
//     borderTopLeftRadius: 20,
//     borderTopRightRadius: 20,
//     borderBottomLeftRadius: 20,
//     borderBottomRightRadius: 20,
//     padding: 12,
//     borderWidth: 2,
//     borderColor: "#748397",
//     paddingBottom: 30,
//   },
//   modalHandle: {
//     width: 40,
//     height: 4,
//     backgroundColor: "#5E6F6C",
//     borderRadius: 2,
//     alignSelf: "center",
//     marginBottom: 12,
//   },
//   modalSheetTitle: {
//     color: "#fff",
//     fontSize: 16,
//     fontWeight: "700",
//     marginBottom: 10,
//     textAlign: "center",
//   },
//   modalOption: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//     paddingVertical: 12,
//     paddingHorizontal: 15,
//     borderBottomWidth: 1,
//     borderBottomColor: "rgba(255,255,255,0.05)",
//     backgroundColor: "transparent",
//   },
//   modalOptionActive: { opacity: 0.8 },
//   modalOptionText: { color: "#fff", fontSize: 15 },
//   modalOptionTextActive: { color: BRAND, fontWeight: "600" },

//   tabBtn: {
//     flex: 1,
//     alignItems: "center",
//     padding: 7,
//     borderRadius: 8,
//     backgroundColor: BRAND_LIGHT,
//   },
//   tabBtnActive: {
//     backgroundColor: BRAND,
//     shadowColor: BRAND,
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.4,
//     shadowRadius: 10,
//     elevation: 8,
//   },
//   tabBtnLocked: { opacity: 0.5 },
//   tabLabel: { fontSize: 10, fontWeight: "700", color: "#9AA9A6", marginTop: 4 },
//   tabLabelActive: { color: "#fff", fontWeight: "700" },
//   tabLabelLocked: { color: "#5B6472" },
//   docUploadRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     borderRadius: 7,
//     overflow: "hidden",
//   },
//   docPickBtn: {
//     backgroundColor: BRAND,
//     paddingHorizontal: 14,
//     paddingVertical: 11,
//     minWidth: 100,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   docPickBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },
//   docFileName: { flex: 1, color: "#fff", fontSize: 12, paddingHorizontal: 10 },
//   docClearBtn: { padding: 10 },
//   docViewBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     marginTop: 6,
//     paddingVertical: 4,
//   },
//   docViewBtnText: {
//     color: BRAND,
//     fontSize: 12,
//     fontWeight: "600",
//     textDecorationLine: "underline",
//   },
//   secVerifyRow: {
//     flexDirection: "row",
//     borderWidth: 1,
//     borderColor: "#5E6F6C",
//     borderRadius: 7,
//     overflow: "hidden",
//   },
//   secVerifyRowVerified: {
//     borderColor: BRAND,
//   },
//   secVerifyInput: {
//     flex: 1,
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     fontSize: 12,
//     color: "#fff",
//   },
//   secVerifyBtn: {
//     backgroundColor: "#087F72",
//     paddingHorizontal: 18,
//     justifyContent: "center",
//     alignItems: "center",
//     minWidth: 80,
//     minHeight: 40,
//   },
//   secVerifyBtnText: { color: "#fff", fontWeight: "700", fontSize: 10 },
//   secVerifiedBadge: {
//     flexDirection: "row",
//     alignItems: "center",
//     backgroundColor: BRAND,
//     borderRadius: 8,
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     marginTop: 6,
//     marginBottom: 4,
//     alignSelf: "flex-start",
//     gap: 6,
//   },
//   secVerifiedBadgeText: {
//     color: BRAND_DARK,
//     fontSize: 12,
//     fontWeight: "700",
//   },

//   idTable: {
//     borderWidth: 1,
//     borderColor: "#525252",
//     borderRadius: 12,
//     overflow: "hidden",
//     marginBottom: 10,
//     backgroundColor: BRAND_LIGHT,
//   },

//   idRow: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//     paddingVertical: 10,
//     paddingHorizontal: 10,
//     borderBottomWidth: 1,
//     borderBottomColor: "rgba(137, 231, 208, 0.1)",
//     minHeight: 58, // ← Ensures consistent height
//   },

//   idRowText: {
//     flex: 1,
//     color: "#9AA9A6",
//     fontSize: 12.5, // Slightly smaller for better fit
//     lineHeight: 18,
//     paddingRight: 12,
//   },

//   idCheckCircle: {
//     width: 24,
//     height: 24,
//     borderRadius: 6,
//     borderWidth: 2,
//     borderColor: "#5E6F6C",
//     justifyContent: "center",
//     alignItems: "center",
//     flexShrink: 0, // ← Prevents shrinking
//     marginLeft: 8,
//   },

//   idCheckCircleOn: {
//     backgroundColor: BRAND,
//     borderColor: BRAND,
//   },

//   // Signature Modal
//   sigModalHeader: {
//     height: 56,
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//     paddingHorizontal: 16,
//     backgroundColor: "#0B1220",
//   },
//   sigCancelBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     paddingVertical: 6,
//     paddingHorizontal: 4,
//   },
//   sigCancelText: {
//     color: "#F87171",
//     fontSize: 15,
//     fontWeight: "600",
//   },
//   sigModalTitle: {
//     fontSize: 17,
//     fontWeight: "700",
//     color: "#F8FAFC",
//   },
//   sigHint: {
//     backgroundColor: "rgba(46, 177, 226, 0.08)",
//     paddingHorizontal: 20,
//     paddingVertical: 10,
//     borderBottomWidth: 1,
//     borderBottomColor: "rgba(46, 177, 226, 0.15)",
//   },
//   sigHintText: {
//     fontSize: 13,
//     color: "#9AA9A6",
//     textAlign: "center",
//     lineHeight: 18,
//   },

//   // Canvas card
//   sigCanvasCard: {
//     flex: 1,
//     borderRadius: 16,
//     overflow: "hidden",
//     backgroundColor: "#fff",
//     borderWidth: 1.5,
//     borderColor: "rgba(46, 177, 226, 0.25)",
//     // soft shadow
//     shadowColor: "#000",
//     shadowOffset: { width: 0, height: 8 },
//     shadowOpacity: 0.25,
//     shadowRadius: 16,
//     elevation: 10,
//   },

//   // Action card at the bottom
//   sigActionCard: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 10,
//     marginHorizontal: 16,
//     marginTop: 16,
//     marginBottom: 20,
//     padding: 12,
//     borderRadius: 18,
//     backgroundColor: "#0F1514",
//     borderWidth: 1,
//     borderColor: "rgba(148, 163, 184, 0.15)",
//   },

//   // Clear button
//   sigBtnClear: {
//     flex: 1,
//     height: 48,
//     borderRadius: 12,
//     backgroundColor: "rgba(248, 113, 113, 0.12)",
//     borderWidth: 1,
//     borderColor: "rgba(248, 113, 113, 0.35)",
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 6,
//   },
//   sigBtnClearText: {
//     color: "#F87171",
//     fontSize: 14,
//     fontWeight: "700",
//   },

//   // Undo button
//   sigBtnUndo: {
//     flex: 1,
//     height: 48,
//     borderRadius: 12,
//     backgroundColor: "rgba(148, 163, 184, 0.1)",
//     borderWidth: 1,
//     borderColor: "rgba(148, 163, 184, 0.25)",
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 6,
//   },
//   sigBtnUndoText: {
//     color: "#9AA9A6",
//     fontSize: 14,
//     fontWeight: "700",
//   },

//   // Save button (primary)
//   sigBtnSave: {
//     flex: 1.6,
//     height: 48,
//     borderRadius: 12,
//     backgroundColor: "#2EB1E2",
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 8,
//     // glow
//     shadowColor: "#2EB1E2",
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.45,
//     shadowRadius: 10,
//     elevation: 8,
//   },
//   sigBtnSaveText: {
//     color: "#03211E",
//     fontSize: 14,
//     fontWeight: "800",
//   },

//   modalOverlay1: {
//     flex: 1,
//     backgroundColor: "rgba(3, 5, 8, 0.8)",
//     justifyContent: "center",
//     alignItems: "center",
//     padding: 24,
//   },
//   alertContainer: {
//     width: "100%",
//     maxWidth: 340,
//     backgroundColor: CARD_BG,
//     borderRadius: 20,
//     borderWidth: 1,
//     borderColor: "#1F2937",
//     padding: 24,
//     alignItems: "center",
//     shadowColor: "#000",
//     shadowOffset: { width: 0, height: 10 },
//     shadowOpacity: 0.3,
//     shadowRadius: 20,
//     elevation: 10,
//   },
//   alertIconContainer: {
//     width: 64,
//     height: 64,
//     borderRadius: 32,
//     backgroundColor: "rgba(10, 124, 110, 0.15)",
//     justifyContent: "center",
//     alignItems: "center",
//     marginBottom: 16,
//   },
//   alertTitle: {
//     fontSize: 20,
//     fontWeight: "700",
//     color: "#FFFFFF",
//     textAlign: "center",
//     marginBottom: 8,
//   },
//   alertMessage: {
//     fontSize: 14,
//     color: "#9AA9A6",
//     textAlign: "center",
//     lineHeight: 20,
//     marginBottom: 24,
//   },
//   alertButton: {
//     width: "100%",
//     height: 48,
//     backgroundColor: BRAND,
//     borderRadius: 12,
//     justifyContent: "center",
//     alignItems: "center",
//   },
//   alertButtonText: {
//     fontSize: 15,
//     fontWeight: "600",
//     color: "#FFFFFF",
//   },
// });

// export default StaffFormsScreen;
import React, { useState, useEffect, useRef } from "react";
import ReactNativeBlobUtil from "react-native-blob-util";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Modal,
  Platform,
  Animated,
  Linking,
  Alert,
} from "react-native";

import RNFS from "react-native-fs";
import {
  ArrowLeft,
  ChevronDown,
  FileText,
  Building2,
  BadgeCheck,
  Send,
  X,
  Check,
  Lock,
  Download,
  RotateCcw,
  Trash2,
} from "lucide-react-native";
import FileViewer from "react-native-file-viewer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";
import { getUserProfile, uploadFile } from "../services/authApi";
import DateTimePicker from "@react-native-community/datetimepicker";
import SignatureScreen from "react-native-signature-canvas";
import axios from "axios";
import { generatePDF as pdfConvert } from "react-native-html-to-pdf";
import * as DocumentPicker from "@react-native-documents/picker";
import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
import {
  extractDocumentText,
  findDatesInText,
  normalizeForMatch,
  textContainsDocumentNumber,
  textHasAnyDate,
} from "./utils/documentOcr";
import { evaluateDocumentText } from "./utils/documentValidationRules";
import { CommonActions } from "@react-navigation/native";

// const BASE_URL = "https://apis.staffoo.com.au";
const BASE_URL = "https://apis-staging.staffoo.com.au";
const GOOGLE_API_KEY = "AIzaSyCS-DB39Kk-Z25C5GWymVGshXIALbjXPGY";
const BRAND = "#087F72";
const BRAND_DARK = "#050807";
const BRAND_LIGHT = "#050807";
const ACCENT = "#0047FF";
const SUCCESS = "#A6BE4E";
const ERROR = "#EF4444";
const GRAY_BG = "#050807";
const CARD_BG = "#050807";

type StaffTab = "tfn" | "super" | "onboarding";

type DocKey = "passport" | "security" | "firstAid";

type FormUrls = {
  tfn?: string;
  super_form?: string;
  onboarding?: string;
};

type PlaceSuggestion = {
  place_id: string;
  description: string;
};

// `embedded` + `adminUserId` are only passed by the admin Add / Edit Staff
// modal (AdminUserFormModal) so an admin can fill the forms for a staff
// member. A staff user opening this screen normally gets neither prop.
const StaffFormsScreen = ({
  navigation,
  embedded = false,
  adminUserId = null,
}: any) => {
  const [activeStaffTab, setActiveStaffTab] = useState<StaffTab>("onboarding");
  const [userId, setUserId] = useState<number | string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const tabAnim = useRef(new Animated.Value(0)).current;
  const [tabLoading, setTabLoading] = useState(false);
  const [tfnNumber, setTfnNumber] = useState("");
  const [tfnTitle, setTfnTitle] = useState("");
  const [tfnFullName, setTfnFullName] = useState("");
  const [tfnPrevName, setTfnPrevName] = useState("");
  const [tfnDob, setTfnDob] = useState("");
  const [tfnDobBackend, setTfnDobBackend] = useState("");
  const [tfnAddress, setTfnAddress] = useState("");
  const [basisOfPayment, setBasisOfPayment] = useState<string | null>(null);
  const [australianResident, setAustralianResident] = useState<string | null>(
    null,
  );
  const signatureRef = useRef<any>(null);
  // Text scanned from each attached document + the number/expiry it was
  // last verified against (used by the number / expiry ↔ file check)
  const docTextRef = useRef<Partial<Record<DocKey, string>>>({});
  const verifiedSigRef = useRef<Partial<Record<DocKey, string>>>({});
  const [claimTaxFree, setClaimTaxFree] = useState<string | null>(null);
  const [hasDebt, setHasDebt] = useState<string | null>(null);
  const [signatureTfn, setSignatureTfn] = useState("");
  const [dateTfn, setDateTfn] = useState("");
  const [dateTfnBackend, setDateTfnBackend] = useState("");
  const [tfnAddressSuggestions, setTfnAddressSuggestions] = useState<
    PlaceSuggestion[]
  >([]);
  const [showTfnSuggestions, setShowTfnSuggestions] = useState(false);
  const [onboardAddressSuggestions, setOnboardAddressSuggestions] = useState<
    PlaceSuggestion[]
  >([]);
  const [showOnboardSuggestions, setShowOnboardSuggestions] = useState(false);
  const addressDebounceRef = useRef<any>(null);
  const [superFullName, setSuperFullName] = useState("");
  const [superEmployeeNumber, setSuperEmployeeNumber] = useState("");
  const [fundChoice, setFundChoice] = useState<"own" | "employer">("employer");
  const [superFundName, setSuperFundName] = useState("");
  const [superFundAbn, setSuperFundAbn] = useState("");
  const [superFundUsi, setSuperFundUsi] = useState("");
  const [superMemberNumber, setSuperMemberNumber] = useState("");
  const [signatureSuper, setSignatureSuper] = useState("");
  const [dateSuper, setDateSuper] = useState("");
  const [dateSuperBackend, setDateSuperBackend] = useState("");
  const [formUrls, setFormUrls] = useState<FormUrls>({});
  const [onboardTfn, setOnboardTfn] = useState("");
  const [onboardSuperFundName, setOnboardSuperFundName] = useState("");
  const [onboardSuperUsi, setOnboardSuperUsi] = useState("");
  const [onboardMemberNumber, setOnboardMemberNumber] = useState("");
  const [onboardFullName, setOnboardFullName] = useState("");
  const [onboardMobile, setOnboardMobile] = useState("");
  const [onboardEmail, setOnboardEmail] = useState("");
  const [onboardAddress, setOnboardAddress] = useState("");
  const [passportNumber, setPassportNumber] = useState("");
  const [passportCountry, setPassportCountry] = useState("Australia");
  const [onboardDob, setOnboardDob] = useState("");
  const [passportExpiry, setPassportExpiry] = useState("");
  const [securityExpiry, setSecurityExpiry] = useState("");
  const [firstAidExpiry, setFirstAidExpiry] = useState("");
  const [onboardDobBackend, setOnboardDobBackend] = useState("");
  const [passportExpiryBackend, setPassportExpiryBackend] = useState("");
  const [securityExpiryBackend, setSecurityExpiryBackend] = useState("");
  const [firstAidExpiryBackend, setFirstAidExpiryBackend] = useState("");
  const [workRights, setWorkRights] = useState<string | null>(null);
  const [otherVisaType, setOtherVisaType] = useState("");
  const [residentialStatus, setResidentialStatus] = useState<string | null>(
    null,
  );
  const [verifyingSecurity, setVerifyingSecurity] = useState(false);
  const [isSecurityVerified, setIsSecurityVerified] = useState(false);
  const [staffState, setStaffState] = useState("");
  const [idChecks, setIdChecks] = useState({
    primary_id: false,
    drivers_license: false,
    security_license: false,
    medicare_or_utility: false,
  });
  const [bankName, setBankName] = useState("");
  const [bsb, setBsb] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [securityLicence, setSecurityLicence] = useState("");
  const [firstAidNumber, setFirstAidNumber] = useState("");

  const [signatureOnboard, setSignatureOnboard] = useState("");
  const [dateOnboard, setDateOnboard] = useState("");
  const [dateOnboardBackend, setDateOnboardBackend] = useState("");
  const [superConfirmation, setSuperConfirmation] = useState(false);

  const [passportDoc, setPassportDoc] = useState("");
  const [passportDocName, setPassportDocName] = useState("");
  const [passportDocUploading, setPassportDocUploading] = useState(false);
  const [showCustomAlert, setShowCustomAlert] = useState(false);
  const [securityLicenseDoc, setSecurityLicenseDoc] = useState("");
  const [securityLicenseDocName, setSecurityLicenseDocName] = useState("");
  const [securityLicenseDocUploading, setSecurityLicenseDocUploading] =
    useState(false);

  const [firstAidDoc, setFirstAidDoc] = useState("");
  const [firstAidDocName, setFirstAidDocName] = useState("");
  const [firstAidDocUploading, setFirstAidDocUploading] = useState(false);

  const [showTitleModal, setShowTitleModal] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDateField, setSelectedDateField] = useState<string | null>(
    null,
  );
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const [currentSignatureField, setCurrentSignatureField] = useState<
    "tfn" | "super" | "onboard" | null
  >(null);

  // ── Step-flow state: tracks whether each tab has been successfully saved.
  // Flow order is Onboarding → TFN → Superannuation. Saving a tab unlocks
  // the next one and, for Onboarding/TFN, auto-navigates there.
  const [tfnSaved, setTfnSaved] = useState(false);
  const [superSaved, setSuperSaved] = useState(false);
  const [onboardingSaved, setOnboardingSaved] = useState(false);

  // ── Profile activation state ────────────────────────────────────────────
  // `profileActivated` becomes true exactly once: when the user has
  // completed all three forms AND tapped "Finish" on the completion alert.
  // It is persisted to AsyncStorage under a per-user key so it survives
  // logout/login and revisiting this screen, and it permanently suppresses
  // the completion alert from then on — including after later edits to any
  // of the three forms.
  const [profileActivated, setProfileActivated] = useState(false);

  // ── Dirty-tracking: baseline snapshot of each tab's fields, captured
  // right after that tab finishes loading (from server) or right after a
  // successful save. If the live fields drift from the baseline while the
  // tab is marked "saved", we flip it back to unsaved so the Save button
  // reappears instead of "Next".
  const tfnSnapshotRef = useRef<string | null>(null);
  const superSnapshotRef = useRef<string | null>(null);
  const onboardSnapshotRef = useRef<string | null>(null);

  const Api_Url = "https://apis.thescouts.com.au/api";
  const titleOptions = ["Mr", "Mrs", "Miss"];
  const autoFullName = tfnFullName;

  const fetchAddressSuggestions = async (
    text: string,
    setSuggestions: (s: PlaceSuggestion[]) => void,
    setShow: (v: boolean) => void,
  ) => {
    if (!text || text.length < 3) {
      setSuggestions([]);
      setShow(false);
      return;
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
        text,
      )}&components=country:au&language=en&key=${GOOGLE_API_KEY}`;

      const res = await axios.get(url);

      const predictions: PlaceSuggestion[] =
        res.data?.predictions?.map((p: any) => ({
          place_id: p.place_id,
          description: p.description,
        })) || [];

      setSuggestions(predictions);
      setShow(predictions.length > 0);
    } catch (e) {
      console.error("Google Places Error:", e);
      setSuggestions([]);
      setShow(false);
    }
  };

  const handleTfnAddressChange = (text: string) => {
    setTfnAddress(text);
    if (addressDebounceRef.current) clearTimeout(addressDebounceRef.current);
    addressDebounceRef.current = setTimeout(() => {
      fetchAddressSuggestions(
        text,
        setTfnAddressSuggestions,
        setShowTfnSuggestions,
      );
    }, 400);
  };

  const handleOnboardAddressChange = (text: string) => {
    setOnboardAddress(text);
    if (addressDebounceRef.current) clearTimeout(addressDebounceRef.current);
    addressDebounceRef.current = setTimeout(() => {
      fetchAddressSuggestions(
        text,
        setOnboardAddressSuggestions,
        setShowOnboardSuggestions,
      );
    }, 400);
  };

  useEffect(() => {
    const loadAllFormData = async () => {
      if (userId && activeStaffTab) {
        resetAllFields();
        setTabLoading(true);
        await getStaffInfo(userId); // ← defaults first (name, address, dob, idChecks, etc.)
        await fetchFormData(userId); // ← saved form data overrides defaults where present
        applyDefaultSignedDate();
        setTabLoading(false);
      }
    };

    loadAllFormData();

    const unsubscribe = navigation.addListener("focus", () => {
      loadAllFormData();
    });

    return unsubscribe;
  }, [activeStaffTab, userId, navigation]);

  const applyDefaultSignedDate = () => {
    const { display, backend } = getTodayParts();

    setDateTfnBackend((prev) => {
      if (!prev) setDateTfn(display);
      return prev || backend;
    });
    setDateSuperBackend((prev) => {
      if (!prev) setDateSuper(display);
      return prev || backend;
    });
    setDateOnboardBackend((prev) => {
      if (!prev) setDateOnboard(display);
      return prev || backend;
    });
  };

  useEffect(() => {
    const init = async () => {
      try {
        if (embedded && adminUserId) {
          // admin editing a staff member: use that staff member, never the
          // logged-in admin, and never show the one-time completion alert
          setUserId(adminUserId);
          setProfileActivated(true);
          await getStaffInfo(adminUserId);
          setFetching(false);
          return;
        }
        const storedUser = await AsyncStorage.getItem("user");
        if (!storedUser) return;

        const parsed = JSON.parse(storedUser);
        setUserId(parsed.id);
        // Check activation status as early as possible so no stale
        // "not activated" render can ever trigger the completion alert.
        await syncActivationStatus(parsed.id);
        await getStaffInfo(parsed.id);
      } catch (e) {
        console.log("Profile load error:", e);
      }
      setFetching(false);
    };

    init();
  }, []);

  // ══════════════════ Profile activation helpers ══════════════════
  // Resolves whether this user's profile has already been activated.
  // Source of truth #1: local persisted flag (works offline, survives a
  // normal logout that only clears the auth token / user object, and
  // survives revisiting this screen or switching tabs).
  // Source of truth #2 (optional/best-effort): a server-provided flag on
  // the staff record, in case the backend later starts returning one. If
  // found, it's mirrored into AsyncStorage so subsequent checks are local.
  // This function only ever moves profileActivated from false → true; it
  // never resets an already-activated profile back to inactive.
  const syncActivationStatus = async (
    id: number | string,
    serverData?: Record<string, any>,
  ): Promise<boolean> => {
    try {
      const stored = await AsyncStorage.getItem(`profile_activated_${id}`);
      if (stored === "true") {
        setProfileActivated(true);
        return true;
      }

      const serverActivated = !!(
        serverData?.profile_activated ||
        serverData?.is_profile_active ||
        serverData?.profile_status === "active" ||
        serverData?.staff?.profile_activated
      );

      if (serverActivated) {
        await AsyncStorage.setItem(`profile_activated_${id}`, "true");
        setProfileActivated(true);
        return true;
      }

      return false;
    } catch (e) {
      console.log("syncActivationStatus error:", e);
      return false;
    }
  };

  // Called only when the user taps "Finish" on the one-time completion
  // alert. Persists activation locally (and best-effort on the server if
  // an endpoint exists), then navigates to the Profile page.
  const handleActivateProfile = async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const token = await getToken();

      try {
        await axios.post(
          `${BASE_URL}/api/activate-profile`,
          { user_id: userId },
          { headers: { Authorization: `Bearer ${token}` } },
        );
      } catch (apiErr) {
        // Best-effort only: even if this endpoint doesn't exist yet or
        // fails, we still persist locally so the alert never reappears.
        console.log("activate-profile API error:", apiErr);
      }

      await AsyncStorage.setItem(`profile_activated_${userId}`, "true");
      setProfileActivated(true);

      navigation.dispatch(
        CommonActions.navigate({
          name: "MainTabs",
          params: { screen: "Profile" },
        }),
      );
    } catch (err) {
      console.log("Profile activation error:", err);
      Toast.show({
        type: "error",
        text1: "Could not activate profile",
        text2: "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const showCompletionAlert = () => {
    setShowCustomAlert(true);
  };
  // ══════════════════ Dirty-tracking snapshots ══════════════════
  const buildTfnSnapshot = () =>
    JSON.stringify({
      tfnNumber,
      tfnTitle,
      tfnFullName,
      tfnPrevName,
      tfnAddress,
      basisOfPayment,
      australianResident,
      claimTaxFree,
      hasDebt,
      signatureTfn,
    });

  const buildSuperSnapshot = () =>
    JSON.stringify({
      superFullName,
      superEmployeeNumber,
      fundChoice,
      superFundName,
      superFundAbn,
      superFundUsi,
      superMemberNumber,
      signatureSuper,
      superConfirmation,
    });

  const buildOnboardSnapshot = () =>
    JSON.stringify({
      onboardFullName,
      onboardMobile,
      onboardAddress,
      passportNumber,
      passportCountry,
      passportExpiryBackend,
      workRights,
      otherVisaType,
      onboardTfn,
      onboardSuperFundName,
      onboardSuperUsi,
      onboardMemberNumber,
      bankName,
      bsb,
      accountNumber,
      securityLicence,
      securityExpiryBackend,
      firstAidNumber,
      firstAidExpiryBackend,
      passportDoc,
      securityLicenseDoc,
      firstAidDoc,
      signatureOnboard,
    });

  // Capture a fresh baseline for whichever tab just finished loading from
  // the server. tabLoading only toggles during the load flow, so this never
  // fires while the user is simply typing.
  useEffect(() => {
    if (tabLoading) return;
    if (activeStaffTab === "tfn") {
      tfnSnapshotRef.current = buildTfnSnapshot();
    } else if (activeStaffTab === "super") {
      superSnapshotRef.current = buildSuperSnapshot();
    } else if (activeStaffTab === "onboarding") {
      onboardSnapshotRef.current = buildOnboardSnapshot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabLoading]);

  // If a tab is marked "saved" but its fields have drifted from the last
  // saved baseline, flip it back to unsaved so the Save button reappears.
  useEffect(() => {
    if (tabLoading || tfnSnapshotRef.current === null) return;
    if (tfnSaved && buildTfnSnapshot() !== tfnSnapshotRef.current) {
      setTfnSaved(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tfnNumber,
    tfnTitle,
    tfnFullName,
    tfnPrevName,
    tfnAddress,
    basisOfPayment,
    australianResident,
    claimTaxFree,
    hasDebt,
    signatureTfn,
  ]);

  useEffect(() => {
    if (tabLoading || superSnapshotRef.current === null) return;
    if (superSaved && buildSuperSnapshot() !== superSnapshotRef.current) {
      setSuperSaved(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    superFullName,
    superEmployeeNumber,
    fundChoice,
    superFundName,
    superFundAbn,
    superFundUsi,
    superMemberNumber,
    signatureSuper,
    superConfirmation,
  ]);

  useEffect(() => {
    if (tabLoading || onboardSnapshotRef.current === null) return;
    if (
      onboardingSaved &&
      buildOnboardSnapshot() !== onboardSnapshotRef.current
    ) {
      setOnboardingSaved(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    onboardFullName,
    onboardMobile,
    onboardAddress,
    passportNumber,
    passportCountry,
    passportExpiryBackend,
    workRights,
    otherVisaType,
    onboardTfn,
    onboardSuperFundName,
    onboardSuperUsi,
    onboardMemberNumber,
    bankName,
    bsb,
    accountNumber,
    securityLicence,
    securityExpiryBackend,
    firstAidNumber,
    firstAidExpiryBackend,
    passportDoc,
    securityLicenseDoc,
    firstAidDoc,
    signatureOnboard,
  ]);

  const getStaffInfo = async (staffId: number | string) => {
    try {
      const token = await getToken();

      const response = await axios.get(
        `${BASE_URL}/api/get-staff-info/${staffId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = response.data?.data || {};

      // Keep the activation flag in sync in case the backend exposes one
      // (never flips an already-activated profile back to inactive).
      await syncActivationStatus(staffId, data);

      if (data.name) {
        const fullName = data.name.trim();
        setTfnFullName(fullName);
        setSuperFullName(fullName);
        setOnboardFullName(fullName);
      }
      if (data.email) {
        setOnboardEmail(data.email);
      }
      if (data.phone) {
        setOnboardMobile(data.phone);
      }
      if (data.address) {
        setTfnAddress(data.address);
        setOnboardAddress(data.address);
      }
      const rawState =
        data.state ||
        data.staff?.state ||
        data.contractor?.state ||
        data.address_state ||
        "";
      if (rawState) {
        setStaffState(rawState);
      }
      const dobRaw = data.date_of_birth;
      if (dobRaw) {
        const formattedDob = formatDateToDDMMYYYY(dobRaw);
        setTfnDob(formattedDob);
        setTfnDobBackend(dobRaw);
        setOnboardDob(formattedDob);
        setOnboardDobBackend(dobRaw);
      }
      if (data.passport_no) {
        setPassportNumber(data.passport_no);
      }
      if (data.passport_expiry) {
        setPassportExpiry(formatDateToDDMMYYYY(data.passport_expiry));
        setPassportExpiryBackend(data.passport_expiry);
      }
      if (data.passport_attachment) {
        setPassportDoc(data.passport_attachment);
        setPassportDocName(data.passport_attachment);
      }

      if (data.security_license_no) {
        setSecurityLicence(data.security_license_no);
      }
      if (data.security_license_expiry) {
        setSecurityExpiry(formatDateToDDMMYYYY(data.security_license_expiry));
        setSecurityExpiryBackend(data.security_license_expiry);
        // Lock the expiry since it already exists from server
        if (data.security_license_no) {
          setIsSecurityVerified(true);
        }
      }
      if (data.security_license_file) {
        setSecurityLicenseDoc(data.security_license_file);
        setSecurityLicenseDocName(data.security_license_file);
      }
      if (data.first_aid_no) {
        setFirstAidNumber(data.first_aid_no);
      }
      if (data.first_aid_expiry) {
        setFirstAidExpiry(formatDateToDDMMYYYY(data.first_aid_expiry));
        setFirstAidExpiryBackend(data.first_aid_expiry);
      }
      if (data.first_aid_file) {
        setFirstAidDoc(data.first_aid_file);
        setFirstAidDocName(data.first_aid_file);
      }
      setIdChecks((prev) => ({
        primary_id:
          !!(data.passport_checkbox || data.passport_no) || prev.primary_id,
        drivers_license:
          !!(data.driving_license_checkbox || data.driving_license_no) ||
          prev.drivers_license,
        security_license:
          !!(data.security_license_checkbox || data.security_license_no) ||
          prev.security_license,

        medicare_or_utility: prev.medicare_or_utility,
      }));
    } catch (error) {
      console.log("get-staff-info error", error);
    }
  };

  // Programmatic tab change used right after a successful save. It bypasses
  // the lock checks below since the flow requirement that unlocks the next
  // tab has just been satisfied.
  const goToTabDirect = (tab: StaffTab) => {
    setActiveStaffTab(tab);
    Animated.spring(tabAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start(() => tabAnim.setValue(0));
  };

  // Central place to move between tabs via the tab bar. Enforces the
  // Onboarding → TFN → Superannuation order and drives the tab-switch
  // animation.
  const goToTab = (tab: StaffTab) => {
    goToTabDirect(tab);
  };
  // Header back button: from Superannuation, go straight to the Profile
  // page instead of the previous screen in the stack.
  const handleBackPress = () => {
    if (activeStaffTab === "super") {
      navigation.dispatch(
        CommonActions.navigate({
          name: "MainTabs",
          params: { screen: "Profile" },
        }),
      );
      return;
    }
    navigation.goBack();
  };

  const openDatePicker = (field: string) => {
    setSelectedDateField(field);
    setShowDatePicker(true);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (!selectedDate || !selectedDateField) return;
    const dd = ("0" + selectedDate.getDate()).slice(-2);
    const mm = ("0" + (selectedDate.getMonth() + 1)).slice(-2);
    const yyyy = selectedDate.getFullYear();
    const display = `${dd}/${mm}/${yyyy}`;
    const backend = selectedDate.toISOString().split("T")[0];

    switch (selectedDateField) {
      case "tfnDob":
        setTfnDob(display);
        setTfnDobBackend(backend);
        break;
      case "onboardDob":
        setOnboardDob(display);
        setOnboardDobBackend(backend);
        break;
      case "dateTfn":
        setDateTfn(display);
        setDateTfnBackend(backend);
        break;
      case "dateSuper":
        setDateSuper(display);
        setDateSuperBackend(backend);
        break;
      case "dateOnboard":
        setDateOnboard(display);
        setDateOnboardBackend(backend);
        break;
      case "passportExp":
        setPassportExpiry(display);
        setPassportExpiryBackend(backend);
        break;
      case "faExp":
        setFirstAidExpiry(display);
        setFirstAidExpiryBackend(backend);
        break;
    }
  };

  const openSignature = (f: "tfn" | "super" | "onboard") => {
    setCurrentSignatureField(f);
    setShowSignatureModal(true);
  };

  const handleVerifySecurityLicence = async () => {
    if (!securityLicence.trim()) {
      Toast.show({
        type: "error",
        text1: "Please enter Security Licence Number",
        position: "bottom",
      });
      return;
    }

    let userState = staffState;
    if (!userState) {
      try {
        const uid = userId || (await AsyncStorage.getItem("@user_id"));
        if (uid) {
          const token = await getToken();
          const res = await axios.get(`${BASE_URL}/api/get-staff-info/${uid}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = res.data?.data || {};
          userState =
            data.state ||
            data.staff?.state ||
            data.contractor?.state ||
            data.address_state ||
            "";
          if (userState) setStaffState(userState);
        }
      } catch (e) {
        console.log("Failed to re-fetch state:", e);
      }
    }

    if (!userState) {
      Toast.show({
        type: "error",
        text1: "State is required",
        text2: "Please add your State in Profile first",
        position: "bottom",
      });
      return;
    }

    try {
      setVerifyingSecurity(true);

      const token = await getToken();
      const payload = {
        document_type: "Security License",
        license_number: securityLicence.trim(),
        state: userState,
      };

      const response = await axios.post(
        `${Api_Url}/documents-online-verification-staffoo`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );

      const data = response?.data;

      if (data?.success === false) {
        setIsSecurityVerified(false);
        Toast.show({
          type: "error",
          text1: data?.message || "Verification failed",
        });
        return;
      }

      const expiryRaw =
        data?.expiry ||
        data?.expiry_date ||
        data?.document_expiry ||
        data?.data?.expiry ||
        data?.data?.expiry_date;

      if (expiryRaw) {
        const dateObj = parseApiExpiryDate(expiryRaw);
        if (dateObj) {
          const dd = String(dateObj.getDate()).padStart(2, "0");
          const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
          const yyyy = dateObj.getFullYear();
          const displayDate = `${dd}/${mm}/${yyyy}`;
          const backendDate = `${yyyy}-${mm}-${dd}`;

          setSecurityExpiry(displayDate);
          setSecurityExpiryBackend(backendDate);
          setIsSecurityVerified(true);

          Toast.show({
            type: "success",
            text1: "✓ Security Licence verified successfully!",
          });
          return;
        }

        // Not a date (e.g. "current, pending renewal") → show the text as-is
        const expiryText = String(expiryRaw).trim();
        if (expiryText) {
          setSecurityExpiry(expiryText);
          setSecurityExpiryBackend(expiryText);
          setIsSecurityVerified(true);

          Toast.show({
            type: "success",
            text1: "✓ Security Licence verified successfully!",
          });
          return;
        }
      }

      Toast.show({
        type: "error",
        text1: "Verification successful but could not retrieve expiry date",
      });
      setIsSecurityVerified(false);
    } catch (error: any) {
      console.error("Security Verify Error:", error);
      Toast.show({
        type: "error",
        text1: error?.response?.data?.message || "Verification failed",
      });
      setIsSecurityVerified(false);
    } finally {
      setVerifyingSecurity(false);
    }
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

  const handleSaveSignature = async (signature: string) => {
    try {
      if (!signature || signature.length < 100) {
        Toast.show({ type: "error", text1: "Invalid signature" });
        return;
      }
      setLoading(true);
      const base64Data = signature.replace("data:image/png;base64,", "");
      const filePath = `${
        RNFS.CachesDirectoryPath
      }/signature_${Date.now()}.png`;
      await RNFS.writeFile(filePath, base64Data, "base64");
      const file = {
        uri: Platform.OS === "ios" ? `file://${filePath}` : filePath,
        type: "image/png",
        name: `signature_${Date.now()}.png`,
      };
      const uploadResponse = await uploadFile(file);
      const uploadedSignature =
        uploadResponse?.url || uploadResponse?.file || uploadResponse?.path;
      if (!uploadedSignature) throw new Error("Signature upload failed");

      // today's date, used only if the field isn't already populated (e.g. from API)
      const now = new Date();
      const todayDisplay = `${String(now.getDate()).padStart(2, "0")}/${String(
        now.getMonth() + 1,
      ).padStart(2, "0")}/${now.getFullYear()}`;
      const todayBackend = now.toISOString().split("T")[0];

      if (currentSignatureField === "tfn") {
        setSignatureTfn(uploadedSignature);
        if (!dateTfnBackend) {
          const { display, backend } = getTodayParts();
          setDateTfn(display);
          setDateTfnBackend(backend);
        }
      }
      if (currentSignatureField === "super") {
        setSignatureSuper(uploadedSignature);
        if (!dateSuperBackend) {
          const { display, backend } = getTodayParts();
          setDateSuper(display);
          setDateSuperBackend(backend);
        }
      }
      if (currentSignatureField === "onboard") {
        setSignatureOnboard(uploadedSignature);
        if (!dateOnboardBackend) {
          const { display, backend } = getTodayParts();
          setDateOnboard(display);
          setDateOnboardBackend(backend);
        }
      }

      setShowSignatureModal(false);
      Toast.show({
        type: "success",
        text1: "✓ Signature uploaded successfully",
      });
    } catch (error: any) {
      Toast.show({
        type: "error",
        text1: "Upload failed",
        text2: error.message,
      });
    } finally {
      setLoading(false);
    }
  };
  const getTodayParts = () => {
    const now = new Date();
    const display = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1,
    ).padStart(2, "0")}/${now.getFullYear()}`;
    const backend = now.toISOString().split("T")[0];
    return { display, backend };
  };

  const getToken = async () =>
    (await AsyncStorage.getItem("@auth_token")) ||
    (await AsyncStorage.getItem("auth_token")) ||
    (await AsyncStorage.getItem("@token"));

  /* ───────── Document number / expiry ↔ uploaded file check ───────── */

  const OCR_TIMEOUT_MS = 60000;
  const UNREADABLE_MSG =
    "We could not read the uploaded file. Please upload a clearer photo or PDF.";

  /** "dd/mm/yyyy" (as shown in the form) → "yyyy-mm-dd" */
  const displayToDateKey = (value: string): string | null => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec((value || "").trim());
    return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
  };

  /** Reads the text of a local photo / PDF. Returns null when unreadable. */
  const readFileText = async (
    uri: string,
    type?: string | null,
  ): Promise<string | null> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race<string>([
        extractDocumentText(uri, type),
        new Promise<string>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("timeout")),
            OCR_TIMEOUT_MS,
          );
        }),
      ]);
    } catch (e) {
      console.log("Document OCR failed:", e);
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  /** The number is accepted when it (or its digits without a leading
   *  state / letter prefix such as "VIC 123456" → "123456") is in the text. */
  const numberFoundInText = (text: string, number: string): boolean => {
    if (textContainsDocumentNumber(text, number)) return true;
    const withoutPrefix = number.trim().replace(/^[A-Za-z]{1,3}[\s-]*/, "");
    return (
      normalizeForMatch(withoutPrefix).length >= 5 &&
      textContainsDocumentNumber(text, withoutPrefix)
    );
  };

  const getDocValues = (key: DocKey) => {
    if (key === "passport") {
      return {
        label: "Passport",
        typeKey: "passport",
        number: passportNumber.trim(),
        expiry: passportExpiry,
        checkExpiry: true,
        storedName: passportDoc,
      };
    }
    if (key === "security") {
      return {
        label: "Security Licence",
        typeKey: "security_license",
        number: securityLicence.trim(),
        expiry: securityExpiry,
        // expiry comes from the online licence verification (locked field)
        checkExpiry: false,
        storedName: securityLicenseDoc,
      };
    }
    return {
      label: "First Aid",
      typeKey: "first_aid",
      number: firstAidNumber.trim(),
      expiry: firstAidExpiry,
      checkExpiry: true,
      storedName: firstAidDoc,
    };
  };

  /**
   * Compares the typed document number / expiry date with the text found in
   * the uploaded file. Returns an error message, or null when they match.
   * Empty values are skipped (they are required elsewhere).
   */
  const checkDocAgainstText = (
    text: string,
    label: string,
    number: string,
    expiry: string,
    checkExpiry: boolean,
    typeKey?: string,
  ): string | null => {
    if (!text.trim()) return UNREADABLE_MSG;

    // The file must really be this type of document
    if (typeKey) {
      const result = evaluateDocumentText(text, typeKey, "", label);
      if (!result.isValid) {
        return (
          result.error ||
          `This file does not look like a valid ${label}. Please upload the correct file.`
        );
      }
    }

    if (number && !numberFoundInText(text, number)) {
      return `The ${label} number "${number}" does not match the number found in the uploaded ${label} file. Please correct the number or upload the correct file.`;
    }

    if (checkExpiry && expiry) {
      const key = displayToDateKey(expiry);
      if (key) {
        if (!textHasAnyDate(text)) {
          return `We could not find any date in the uploaded ${label} file. Please upload the correct file.`;
        }
        if (!findDatesInText(text).has(key)) {
          return `The ${label} expiry date ${expiry} does not match any date found in the uploaded ${label} file. Please correct the expiry date or upload the correct file.`;
        }
      }
    }
    return null;
  };

  const makeSignature = (
    number: string,
    expiry: string,
    checkExpiry: boolean,
  ) => `${normalizeForMatch(number)}|${checkExpiry ? expiry : ""}`;

  /** Downloads an already saved file and reads its text (null = failed). */
  const readSavedFileText = async (
    storedName: string,
  ): Promise<string | null> => {
    const url = storedName.startsWith("http")
      ? storedName
      : `${BASE_URL}/staff_documents/${storedName}`;
    const ext = (storedName.split("?")[0].split(".").pop() || "jpg")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    if (ext === "doc" || ext === "docx") return null;
    const localPath = `${
      RNFS.CachesDirectoryPath
    }/formcheck_${Date.now()}.${ext}`;
    try {
      await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
      return await readFileText(
        `file://${localPath}`,
        ext === "pdf" ? "application/pdf" : `image/${ext}`,
      );
    } catch (e) {
      console.log("Saved file download failed:", e);
      return null;
    } finally {
      RNFS.unlink(localPath).catch(() => {});
    }
  };

  /**
   * Runs before the Onboarding form is saved: every attached document must
   * contain the number (and expiry date) typed in the form.
   * Returns an error message, or null when everything matches.
   */
  const verifyOnboardingDocuments = async (): Promise<string | null> => {
    const keys: DocKey[] = ["passport", "security", "firstAid"];
    for (const key of keys) {
      const { label, typeKey, number, expiry, checkExpiry, storedName } =
        getDocValues(key);
      if (!storedName) continue;

      const signature = makeSignature(number, expiry, checkExpiry);
      if (verifiedSigRef.current[key] === signature) continue;

      let text = docTextRef.current[key];
      if (text === undefined) {
        const read = await readSavedFileText(storedName);
        if (read === null) {
          return `We could not read the attached ${label} document to verify it. Please upload it again as a clear photo or PDF.`;
        }
        text = read;
        docTextRef.current[key] = text;
      }

      const error = checkDocAgainstText(
        text,
        label,
        number,
        expiry,
        checkExpiry,
        typeKey,
      );
      if (error) return error;
      verifiedSigRef.current[key] = signature;
    }
    return null;
  };

  const uploadDocumentFile = async (
    setUploading: (v: boolean) => void,
    setFileName: (v: string) => void,
    setStoredName: (v: string) => void,
    key: DocKey,
  ) => {
    try {
      // PDF or photo only – the content is read to check number / expiry
      const result = await pick({
        allowMultiSelection: false,
        type: [types.pdf, types.images],
      });
      const file = result?.[0];
      if (!file) return;

      setUploading(true);

      const fileName = file.name ?? `upload_${Date.now()}`;
      const lower = fileName.toLowerCase();
      const mimeType =
        file.type ||
        (lower.endsWith(".pdf")
          ? "application/pdf"
          : lower.endsWith(".png")
          ? "image/png"
          : "image/jpeg");

      // copy into app storage so OCR / PDF rendering / upload can read it
      let localUri = file.uri;
      try {
        const [copy] = await keepLocalCopy({
          files: [{ uri: file.uri, fileName }],
          destination: "cachesDirectory",
        });
        if (copy.status === "success") localUri = copy.localUri;
      } catch (copyErr) {
        console.log("keepLocalCopy failed:", copyErr);
      }

      // ── Read the file and compare it with the typed number / expiry ──
      const text = await readFileText(localUri, mimeType);
      if (text === null || !text.trim()) {
        Toast.show({
          type: "error",
          text1: "Could not read the file",
          text2: UNREADABLE_MSG,
          position: "top",
          visibilityTime: 6000,
        });
        return;
      }

      const { label, typeKey, number, expiry, checkExpiry } = getDocValues(key);
      const mismatch = checkDocAgainstText(
        text,
        label,
        number,
        expiry,
        checkExpiry,
        typeKey,
      );
      if (mismatch) {
        Toast.show({
          type: "error",
          text1: "Document does not match",
          text2: mismatch,
          position: "top",
          visibilityTime: 7000,
        });
        return;
      }

      const token = await getToken();
      const form = new FormData();
      form.append("folder", "staff_documents");
      form.append("file", {
        uri: localUri,
        type: mimeType,
        name: fileName,
      } as any);

      const res = await axios.post(`${BASE_URL}/api/upload-file`, form, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      const uploaded =
        res.data?.file ||
        res.data?.filename ||
        res.data?.name ||
        res.data?.data?.file ||
        res.data?.data?.filename ||
        res.data?.url ||
        file.name;

      // remember the text so Save can re-check if the number / expiry change
      docTextRef.current[key] = text;
      if (number || expiry) {
        verifiedSigRef.current[key] = makeSignature(
          number,
          expiry,
          checkExpiry,
        );
      } else {
        delete verifiedSigRef.current[key];
      }

      setStoredName(uploaded);
      setFileName(file.name || uploaded);
      Toast.show({ type: "success", text1: "✓ Document uploaded" });
    } catch (err: any) {
      if (
        err?.code === "CANCELED" ||
        err?.code === "cancel" ||
        err?.code === "OPERATION_CANCELED"
      )
        return;
      Toast.show({
        type: "error",
        text1: "Upload failed",
        text2: err?.message || "Try again",
      });
    } finally {
      setUploading(false);
    }
  };

  /** Forget the scanned text of a removed document */
  const clearDocCheck = (key: DocKey) => {
    delete docTextRef.current[key];
    delete verifiedSigRef.current[key];
  };

  const openDocument = async (storedName: string) => {
    if (!storedName) return;
    try {
      const url = storedName.startsWith("http")
        ? storedName
        : `${BASE_URL}/staff_documents/${storedName}`;
      await Linking.openURL(url);
    } catch {
      Toast.show({ type: "error", text1: "Cannot open document" });
    }
  };

  const generateTfnPdf = async (data: Record<string, any>): Promise<string> => {
    const formatAUDate = (dateStr?: string): string => {
      if (!dateStr) return "__/__/____";
      try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;
        const dd = ("0" + date.getDate()).slice(-2);
        const mm = ("0" + (date.getMonth() + 1)).slice(-2);
        const yyyy = date.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
      } catch {
        return dateStr || "__/__/____";
      }
    };

    const check = (value: any, expectedYes: boolean = true): string => {
      if (value === undefined || value === null) return "☐";
      const val = String(value).toLowerCase().trim();
      if (expectedYes) {
        return val === "1" || val === "yes" || val === "true" || val === "on"
          ? "☑"
          : "☐";
      } else {
        return val === "0" || val === "no" || val === "false" || val === "off"
          ? "☑"
          : "☐";
      }
    };

    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { margin: 0; size: A4; }
  body { margin: 0; padding: 0; font-family: Helvetica, Arial, sans-serif; color: #222; background: #fff; -webkit-print-color-adjust: exact !important; }
  .header { background-color: #087F72 !important; color: #ffffff !important; text-align: center; padding: 22px 20px 18px; }
  .header-title { font-size: 30px; font-weight: bold; }
  .header-sub { font-size: 11px; }
  .content { padding: 25px 30px; }
  .title { color: #087F72; font-size: 24px; font-weight: bold; margin-bottom: 8px; }
  .title-line { height: 3px; background: #087F72; margin-bottom: 20px; }
  .form-box { border: 1px solid #d5d5d5; }
  .section { border-bottom: 1px solid #ddd; padding: 14px 16px; }
  .label { font-size: 11px; font-weight: bold; margin-bottom: 6px; color: #333; }
  .field { min-height: 20px; border-bottom: 1px solid #888; font-size: 13px; padding: 2px 0; }
  .checkbox-line { font-size: 12px; margin: 6px 0; }
</style>
</head>
<body>
<div class="header">
  <div class="header-title">STAFFOO</div>
  <div class="header-sub">Capital Services Pty Ltd | ABN: 48 613 317 838</div>
</div>
<div class="content">
  <div class="title">Tax File Number (TFN) Declaration</div>
  <div class="title-line"></div>
  <div class="form-box">
    <div class="section">
      <div class="label">1. Tax file number (TFN)</div>
      <div class="field">${data.tfn || "—"}</div>
    </div>
    <div class="section">
  <div class="label">2. Name</div>
  <div style="display:flex; gap:15px;">
    <div style="flex:0.6"><small>Title:</small><div class="field">${
      data.title || ""
    }</div></div>
    <div style="flex:1"><small>Full Name:</small><div class="field">${
      data.full_name || ""
    }</div></div>
  </div>
</div>
    <div class="section">
      <div class="label">3. Previous name (if applicable)</div>
      <div class="field">${data.previous_name || "—"}</div>
    </div>
    <div class="section">
      <div class="label">4. Date of Birth</div>
      <div class="field">${formatAUDate(data.dob)}</div>
    </div>
    <div class="section">
      <div class="label">5. Residential address</div>
      <div class="field" style="min-height:45px;">${data.address || "—"}</div>
    </div>
    <div class="section">
      <div class="label">6. Employment Type</div>
      <div class="checkbox-line">
        ${check(
          data.basis_of_payment === "full-time",
        )} Full-time &nbsp;&nbsp;&nbsp;
        ${check(
          data.basis_of_payment === "part-time",
        )} Part-time &nbsp;&nbsp;&nbsp;
        ${check(data.basis_of_payment === "casual")} Casual
      </div>
    </div>
    <div class="section">
      <div class="label">7. Are you an Australian resident for tax purposes?</div>
      <div class="checkbox-line">
        ${check(data.australian_resident)} Yes &nbsp;&nbsp;&nbsp;
        ${check(data.australian_resident, false)} No
      </div>
    </div>
    <div class="section">
      <div class="label">8. Do you want to claim the tax-free threshold?</div>
      <div class="checkbox-line">
        ${check(data.claim_threshold)} Yes &nbsp;&nbsp;&nbsp;
        ${check(data.claim_threshold, false)} No
      </div>
    </div>
    <div class="section">
      <div class="label">9. Do you have a HELP, VSL, FS, SSL or TSL debt?</div>
      <div class="checkbox-line">
        ${check(data.help_debt)} Yes &nbsp;&nbsp;&nbsp;
        ${check(data.help_debt, false)} No
      </div>
    </div>
  </div>
  <div style="margin-top:50px;">
    ${
      data.signature
        ? `<img src="${data.signature}" style="max-height:90px; max-width:320px; object-fit:contain;" />`
        : '<div style="border-bottom:2px solid #333; width:280px; height:70px;"></div>'
    }
    <div style="font-weight:bold; margin-top:8px;">Employee Signature</div>
    <div>Date: ${formatAUDate(data.signed_date || data.date)}</div>
  </div>
</div>
</body>
</html>`;

    const result = await pdfConvert({
      html,
      fileName: `TFN_Declaration_${Date.now()}`,
      directory: "Cache",
      base64: false,
      width: 595,
      height: 842,
    });

    if (!result?.filePath) throw new Error("PDF generation failed");
    return result.filePath;
  };

  const generateSuperPdf = async (
    data: Record<string, any>,
  ): Promise<string> => {
    const formatAUDate = (dateStr?: string): string => {
      if (!dateStr) return "__/__/____";
      try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;
        const dd = ("0" + date.getDate()).slice(-2);
        const mm = ("0" + (date.getMonth() + 1)).slice(-2);
        const yyyy = date.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
      } catch {
        return dateStr || "__/__/____";
      }
    };

    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 0; }
  html, body { margin: 0; padding: 0; font-family: Helvetica, Arial, sans-serif; background: #fff; -webkit-print-color-adjust: exact !important; }
  .header { background-color: #087F72 !important; color: #ffffff !important; text-align: center; padding: 22px 20px 18px; }
  body { margin: 0; padding: 0; font-family: Helvetica, Arial, sans-serif; color: #222; background: #fff; }
  .page { width: 100%; padding: 0; }
  .header-title { font-size: 30px; font-weight: bold; letter-spacing: 1px; margin-bottom: 5px; }
  .header-sub { font-size: 11px; opacity: 0.95; }
  .content { padding: 22px 28px 30px; }
  .title { color: #087F72; font-size: 17px; font-weight: bold; margin-bottom: 6px; }
  .title-line { height: 2px; background: #087F72; margin-bottom: 12px; }
  .form-box { border: 1px solid #d7d7d7; }
  .section { border-bottom: 1px solid #dcdcdc; padding: 10px 12px; }
  .label { font-size: 10px; font-weight: bold; margin-bottom: 5px; color: #222; }
  .field { border-bottom: 1px solid #888; min-height: 16px; font-size: 11px; padding-bottom: 2px; word-wrap: break-word; }
  .checkbox-line { font-size: 10px; margin-top: 4px; line-height: 1.7; }
  .employer-box { border: 1px solid #dcdcdc; padding: 10px 12px; margin-top: 10px; }
  .employer-title { font-size: 10px; font-weight: bold; margin-bottom: 6px; }
  .small { font-size: 9px; line-height: 1.5; }
  .signature-area { margin-top: 18px; }
  .signature-line { border-bottom: 1px solid #666; height: 80px; position: relative; padding: 5px; }
  .signature-img { position: absolute; width: 100%; height: 100%; object-fit: contain; transform: scale(1.2); }
  .signature-label { font-size: 9px; font-weight: bold; margin-top: 4px; }
  .date { font-size: 9px; margin-top: 2px; }
</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="header-title">STAFFOO</div>
    <div class="header-sub">Capital Services Pty Ltd | ABN: 48 613 317 838</div>
  </div>
  <div class="content">
    <div class="title">Superannuation Standard Choice Form</div>
    <div class="title-line"></div>
    <div class="form-box">
      <div class="section">
        <div class="label">Employee Details</div>
        <div style="margin-bottom:10px;">
          <div class="small">Name:</div>
          <div class="field">${data.full_name || ""}</div>
        </div>
        <div>
          <div class="small">Employee Number (if known):</div>
          <div class="field">${data.employee_number || ""}</div>
        </div>
      </div>
      <div class="section">
        <div class="label">Choice of Fund</div>
        <div class="checkbox-line">${
          data.fund_choice === "own" ? "☑" : "☐"
        } 1. I nominate my own individual fund:</div>
        <div style="margin-top:8px;"><div class="small">Fund Name:</div><div class="field">${
          data.fund_name || ""
        }</div></div>
        <div style="margin-top:8px;"><div class="small">Fund ABN:</div><div class="field">${
          data.fund_abn || ""
        }</div></div>
        <div style="margin-top:8px;"><div class="small">Fund USI:</div><div class="field">${
          data.fund_usi || ""
        }</div></div>
        <div style="margin-top:8px;"><div class="small">Member Account Number:</div><div class="field">${
          data.member_account || ""
        }</div></div>
        <div class="checkbox-line" style="margin-top:16px;">${
          data.fund_choice === "employer" ? "☑" : "☐"
        } 2. Employer-nominated fund (default)</div>
      </div>
    </div>
    <div class="employer-box">
      <div class="employer-title">Employer Details (Pre-filled)</div>
      <div class="small">Employer Name: Capital Services Pty Ltd</div>
      <div class="small">ABN: 48 613 317 838</div>
      <div class="small">Address: 21 Tigriswood Blvd, Truganina VIC 3029</div>
    </div>
    <div class="signature-area">
      <div class="signature-line">${
        data.signature
          ? `<img src="${data.signature}" class="signature-img" />`
          : ""
      }</div>
      <div class="signature-label">Employee Signature</div>
      <div class="date">Date: ${formatAUDate(
        data.signed_date || data.date,
      )}</div>
    </div>
  </div>
</div>
</body>
</html>`;

    const result = await pdfConvert({
      html,
      fileName: `superannuation_${Date.now()}`,
      directory: "Cache",
      base64: false,
    });

    if (!result.filePath) throw new Error("Super PDF generation failed");
    return result.filePath;
  };

  const generateOnboardingPdf = async (
    data: Record<string, any>,
  ): Promise<string> => {
    const idRows = [
      {
        label: "Birth cert / Passport / Citizenship",
        pts: 70,
        key: "primary_id",
      },
      {
        label: "Driver's licence / Govt photo ID",
        pts: 40,
        key: "drivers_license",
      },
      {
        label: "Security licence (mandatory)",
        pts: 40,
        key: "security_license",
      },
      {
        label: "Medicare / Utility bill / Bank stmt",
        pts: 25,
        key: "medicare_or_utility",
      },
    ];

    const formatAUDate = (dateStr?: string): string => {
      if (!dateStr) return "__/__/____";
      try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;
        const dd = ("0" + date.getDate()).slice(-2);
        const mm = ("0" + (date.getMonth() + 1)).slice(-2);
        const yyyy = date.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
      } catch {
        return dateStr || "__/__/____";
      }
    };

    let normalizedChecks: any = {};
    if (typeof data.id_checks === "string") {
      try {
        normalizedChecks = JSON.parse(data.id_checks);
      } catch (_) {}
    } else {
      normalizedChecks = data.id_checks || {};
    }

    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; font-family: Helvetica, Arial, sans-serif; -webkit-print-color-adjust: exact !important; }
  body { margin: 0; padding: 0; color: #222; }
  .header { background-color: #087F72 !important; color: #ffffff !important; text-align: center; padding: 22px 20px 18px; display: flex; justify-content: space-between; align-items: center; }
  .header-left { font-size: 24px; font-weight: bold; }
  .header-right { text-align: right; font-size: 8px; line-height: 1.4; }
  .content { padding: 10px 18px 14px; }
  .title { text-align: center; color: #087F72; font-size: 16px; font-weight: bold; margin-bottom: 8px; }
  .notice { border: 1px dashed #087F72; background: #eef4ff; color: #087F72; font-size: 8px; text-align: center; padding: 5px; margin-bottom: 10px; font-weight: bold; }
  .section-title { background: #f1f5ff; color: #087F72; font-size: 10px; font-weight: bold; padding: 4px 6px; margin-top: 8px; border-left: 3px solid #087F72; }
  .row { display: flex; gap: 10px; margin-top: 4px; }
  .field { flex: 1; }
  .field-label { font-size: 8px; font-weight: bold; margin-bottom: 2px; color: #333; }
  .field-input { border: 1px solid #d8d8d8; min-height: 16px; padding: 2px 4px; font-size: 9px; background: #fff; }
  .checkbox-line { font-size: 8px; margin-top: 4px; line-height: 1.6; }
  table { width: 100%; border-collapse: collapse; margin-top: 5px; }
  th { background: #f3f4f6; font-size: 8px; padding: 4px; border: 1px solid #dcdcdc; text-align: left; }
  td { border: 1px solid #e2e2e2; padding: 4px; font-size: 8px; }
  .declaration { margin-top: 10px; border: 1px solid #f2c46d; background: #fff8ea; padding: 6px; font-size: 7px; line-height: 1.5; color: #444; }
  .signature-row { display: flex; justify-content: space-between; margin-top: 10px; }
  .signature-box { width: 220px; }
  .signature-line { border-bottom: 1px solid #666; height: 80px; position: relative; padding: 5px; }
  .signature-img { position: absolute; width: 100%; height: 100%; object-fit: contain; transform: scale(1.2); }
  .signature-label { font-size: 8px; font-weight: bold; margin-top: 3px; }
  .date-box { width: 120px; }
</style>
</head>
<body>
<div class="page">
  <div class="header">
    <div class="header-left">STAFFOO</div>
    <div class="header-right">Capital Services Pty Ltd<br/>ABN: 48 613 317 838<br/>21 Tigriswood Blvd, Truganina VIC 3029</div>
  </div>
  <div class="content">
    <div class="title">EMPLOYEE ONBOARDING &amp; ID VERIFICATION FORM</div>
    <div class="notice">MANDATORY: ATTACH CLEAR COPIES OF ALL DOCUMENTS WITH THIS FORM.</div>

    <div class="section-title">1. PERSONAL CONTACT DETAILS</div>
    <div class="row">
      <div class="field"><div class="field-label">Full Name:</div><div class="field-input">${
        data.full_name || ""
      }</div></div>
      <div class="field"><div class="field-label">Date of Birth:</div><div class="field-input">${formatAUDate(
        data.dob,
      )}</div></div>
    </div>
    <div class="row">
      <div class="field"><div class="field-label">Residential Address:</div><div class="field-input">${
        data.address || ""
      }</div></div>
    </div>
    <div class="row">
      <div class="field"><div class="field-label">Phone Number:</div><div class="field-input">${
        data.mobile || ""
      }</div></div>
      <div class="field"><div class="field-label">Personal Email Address:</div><div class="field-input">${
        data.email || ""
      }</div></div>
    </div>

    <div class="section-title">2. PASSPORT &amp; WORK RIGHTS</div>
    <div class="row">
      <div class="field"><div class="field-label">Passport Number:</div><div class="field-input">${
        data.passport_number || ""
      }</div></div>
      <div class="field"><div class="field-label">Country of Issue:</div><div class="field-input">${
        data.passport_country || ""
      }</div></div>
      <div class="field"><div class="field-label">Passport Expiry Date:</div><div class="field-input">${formatAUDate(
        data.passport_expiry,
      )}</div></div>
    </div>

    <div class="checkbox-line">
      Work Rights Status:
      ${
        data.work_rights === "citizen" ? "[✓]" : "[ ]"
      } Australian Citizen/PR &nbsp;&nbsp;
      ${
        data.work_rights === "student" ? "[✓]" : "[ ]"
      } Student Visa &nbsp;&nbsp;
      ${
        data.work_rights === "temporary" ? "[✓]" : "[ ]"
      } Temporary Visa Holder &nbsp;&nbsp;
      ${
        data.work_rights &&
        !["citizen", "student", "temporary"].includes(data.work_rights)
          ? "[✓]"
          : "[ ]"
      } Other Visa
    </div>

    <div class="section-title">3. 100-POINT IDENTIFICATION CHECK</div>
    <table>
      <tr><th>Document Type</th><th style="width:60px;">Points</th><th style="width:70px;">Tick Attached</th></tr>
      ${idRows
        .map(
          (r) =>
            `<tr><td>${r.label}</td><td>${
              r.pts
            }</td><td style="text-align:center;">${
              normalizedChecks[r.key] ? "[✓]" : "[ ]"
            }</td></tr>`,
        )
        .join("")}
    </table>

    <div class="section-title">4. BANKING, TAX &amp; SUPERANNUATION</div>
    <div class="row">
      <div class="field"><div class="field-label">Bank Name:</div><div class="field-input">${
        data.bank_name || ""
      }</div></div>
      <div class="field"><div class="field-label">BSB Number:</div><div class="field-input">${
        data.bsb || ""
      }</div></div>
      <div class="field"><div class="field-label">Account Number:</div><div class="field-input">${
        data.account_number || ""
      }</div></div>
    </div>
    <div class="row">
      <div class="field"><div class="field-label">Tax File Number:</div><div class="field-input">${
        data.tfn || ""
      }</div></div>
    </div>
    <div class="row">
      <div class="field"><div class="field-label">Super Fund Name:</div><div class="field-input">${
        data.super_fund || ""
      }</div></div>
      <div class="field"><div class="field-label">Super USI:</div><div class="field-input">${
        data.super_usi || ""
      }</div></div>
    </div>
    <div class="row">
      <div class="field"><div class="field-label">Member Number:</div><div class="field-input">${
        data.super_member || ""
      }</div></div>
    </div>

    <div class="section-title">5. LICENCE &amp; CERTIFICATION</div>
    <div class="row">
      <div class="field"><div class="field-label">Security licence No:</div><div class="field-input">${
        data.security_license || ""
      }</div></div>
      <div class="field"><div class="field-label">Licence Expiry:</div><div class="field-input">${formatAUDate(
        data.security_license_expiry,
      )}</div></div>
    </div>
    <div class="row">
      <div class="field"><div class="field-label">First Aid Cert No:</div><div class="field-input">${
        data.first_aid_cert || ""
      }</div></div>
      <div class="field"><div class="field-label">First Aid Expiry:</div><div class="field-input">${formatAUDate(
        data.first_aid_expiry,
      )}</div></div>
    </div>

    <div class="declaration">
      I declare that the information provided here is true and authentic.
    </div>

    <div class="signature-row">
      <div class="signature-box">
        <div class="signature-line">
          ${
            data.signature
              ? `<img src="${data.signature}" class="signature-img" />`
              : ""
          }
        </div>
        <div class="signature-label">Signature</div>
      </div>
      <div class="date-box">
        <div style="height:28px; border-bottom:1px solid #666; font-size:10px; padding-top:14px;">
          ${formatAUDate(data.signed_date || data.date)}
        </div>
        <div class="signature-label">Date</div>
      </div>
    </div>
  </div>
</div>
</body>
</html>`;

    const result = await pdfConvert({
      html,
      fileName: `onboarding_${Date.now()}`,
      directory: "Cache",
      base64: false,
    });

    if (!result.filePath) throw new Error("Onboarding PDF generation failed");
    return result.filePath;
  };

  const downloadFileToDevice = async (
    sourcePath: string,
    fileName: string,
  ): Promise<string> => {
    const cleanFileName = fileName.replace(/[^a-zA-Z0-9_\-. ]/g, "_");

    if (Platform.OS === "android") {
      try {
        // Normalize to a plain path (no "file://") for react-native-blob-util.
        const normalizedSource = sourcePath.startsWith("file://")
          ? sourcePath.replace("file://", "")
          : sourcePath;

        const destPath =
          await ReactNativeBlobUtil.MediaCollection.copyToMediaStore(
            {
              name: cleanFileName,
              parentFolder: "", // saves directly in Downloads root
              mimeType: "application/pdf",
            },
            "Download",
            normalizedSource,
          );

        return destPath;
      } catch (err) {
        console.error("Download to device error (MediaStore):", err);
        throw err;
      }
    }

    // iOS
    const destDir = RNFS.DocumentDirectoryPath;
    const destPath = `${destDir}/${cleanFileName}`;

    try {
      const dirExists = await RNFS.exists(destDir);
      if (!dirExists) {
        await RNFS.mkdir(destDir);
      }
      const fileExists = await RNFS.exists(destPath);
      if (fileExists) {
        await RNFS.unlink(destPath);
      }
      await RNFS.copyFile(sourcePath, destPath);
      return destPath;
    } catch (err) {
      console.error("Download to device error:", err);
      throw err;
    }
  };

  const generateUploadAndDownloadPdf = async (
    pdfType: "tfn" | "super_form" | "onboarding",
  ) => {
    try {
      setLoading(true);
      const token = await getToken();
      if (!token) throw new Error("Auth token not found");

      const apiType = pdfType === "super_form" ? "superannuation" : pdfType;

      const formRes = await axios.get(`${BASE_URL}/api/form-data`, {
        params: { user_id: userId, type: apiType },
        headers: { Authorization: `Bearer ${token}` },
      });
      const formData = formRes.data?.data || formRes.data || {};

      let pdfFilePath = "";
      let downloadFileName = "";
      if (pdfType === "tfn") {
        pdfFilePath = await generateTfnPdf(formData);
        downloadFileName = "TFN_Declaration.pdf";
      } else if (pdfType === "super_form") {
        pdfFilePath = await generateSuperPdf(formData);
        downloadFileName = "Superannuation_Form.pdf";
      } else {
        pdfFilePath = await generateOnboardingPdf(formData);
        downloadFileName = "Onboarding_Form.pdf";
      }

      const form = new FormData();
      form.append("user_id", String(userId));
      form.append("type", pdfType);
      form.append("folder", "onboarding_forms");
      form.append("file", {
        uri: Platform.OS === "ios" ? pdfFilePath : `file://${pdfFilePath}`,
        type: "application/pdf",
        name: `${pdfType}_${Date.now()}.pdf`,
      } as any);

      await axios.post(`${BASE_URL}/api/upload-staff-file`, form, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
      });

      try {
        await downloadFileToDevice(pdfFilePath, downloadFileName);
        Toast.show({
          type: "success",
          text1: "✓ Document saved to your device",
          text2:
            Platform.OS === "android"
              ? "Check your Downloads folder"
              : "Check the Files app",
        });
      } catch (downloadErr: any) {
        // The form itself was saved & uploaded successfully — only the
        // local "save a copy to Downloads" step failed. Don't block the
        // save flow or show a scary error for this secondary step.
        console.error("Local download step failed:", downloadErr);
        Toast.show({
          type: "success",
          text1: "✓ Form saved",
          text2: "Couldn't save a local copy, but your data is safe.",
        });
      }
    } catch (error: any) {
      console.error("❌ PDF generate/upload/download error:", error);
      Toast.show({
        type: "error",
        text1: "Document Save Failed",
        text2: error?.response?.data?.message || error?.message || "Try again",
      });
    } finally {
      setLoading(false);
    }
  };

  const openPdf = async (url?: string) => {
    if (!url) return;
    try {
      if (/^https?:\/\//.test(url)) {
        await Linking.openURL(url);
      } else {
        const localUrl =
          Platform.OS === "android" && !url.startsWith("file://")
            ? `file://${url}`
            : url;
        await FileViewer.open(localUrl);
      }
    } catch (e) {
      Toast.show({ type: "error", text1: "Cannot open PDF" });
    }
  };

  const convertToYesNo = (val: any): string | null => {
    if (val === 1 || val === "1" || val === true || val === "yes") return "yes";
    if (val === 0 || val === "0" || val === false || val === "no") return "no";
    return null;
  };

  const yesNoToBinary = (val: string | null): number | null => {
    if (val === "yes") return 1;
    if (val === "no") return 0;
    return null;
  };

  const formatDateToDDMMYYYY = (dateStr?: string): string => {
    if (!dateStr) return "";
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      const dd = String(date.getDate()).padStart(2, "0");
      const mm = String(date.getMonth() + 1).padStart(2, "0");
      const yyyy = date.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    } catch {
      return dateStr;
    }
  };

  const fetchFormData = async (id: number | string) => {
    try {
      setTabLoading(true);

      const token = await getToken();
      if (!token) {
        setTabLoading(false);
        return;
      }

      const apiType =
        activeStaffTab === "super" ? "superannuation" : activeStaffTab;

      const res = await axios.get(`${BASE_URL}/api/form-data`, {
        params: { user_id: id, type: apiType },
        headers: { Authorization: `Bearer ${token}` },
      });

      const formData = res.data?.data;

      if (!formData) {
        console.log(`[Form Info]: No data for ${activeStaffTab}`);
        if (activeStaffTab === "tfn") setTfnSaved(false);
        else if (activeStaffTab === "super") setSuperSaved(false);
        else if (activeStaffTab === "onboarding") setOnboardingSaved(false);
        return;
      }

      if (activeStaffTab === "tfn") {
        setTfnNumber(formData.tfn || "");
        setTfnTitle(formData.title || "");
        if (formData.full_name) setTfnFullName(formData.full_name);
        setTfnPrevName(formData.previous_name || "");
        if (formData.address) setTfnAddress(formData.address);
        setBasisOfPayment(formData.basis_of_payment || "");
        setAustralianResident(convertToYesNo(formData.australian_resident));
        setClaimTaxFree(convertToYesNo(formData.claim_threshold));
        setHasDebt(convertToYesNo(formData.help_debt));
        setSignatureTfn(formData.signature || "");

        if (formData.dob) {
          setTfnDobBackend(formData.dob);
          setTfnDob(formatDateToDDMMYYYY(formData.dob));
        }
        if (formData.signed_date) {
          setDateTfnBackend(formData.signed_date);
          setDateTfn(formatDateToDDMMYYYY(formData.signed_date));
        }

        setTfnSaved(!!formData.signature);
      } else if (activeStaffTab === "super") {
        if (formData.full_name) setSuperFullName(formData.full_name);
        setSuperEmployeeNumber(formData.employee_number || "");
        setFundChoice(formData.fund_choice || "employer");
        setSuperFundName(formData.fund_name || "");
        setSuperFundAbn(formData.fund_abn || "");
        setSuperFundUsi(formData.fund_usi || "");
        setSuperMemberNumber(formData.member_account || "");
        setSignatureSuper(formData.signature || "");
        setSuperConfirmation(
          formData.super_confirm === 1 || formData.super_confirm === true,
        );
        if (formData.signed_date) {
          setDateSuperBackend(formData.signed_date);
          setDateSuper(formatDateToDDMMYYYY(formData.signed_date));
        }

        setSuperSaved(!!formData.signature);
      } else if (activeStaffTab === "onboarding") {
        setOnboardTfn(formData.tfn || "");
        setOnboardSuperFundName(formData.super_fund || "");
        setOnboardSuperUsi(formData.super_usi || "");
        setOnboardMemberNumber(formData.super_member || "");
        if (formData.full_name) setOnboardFullName(formData.full_name);
        setOnboardMobile(formData.mobile || "");
        setOnboardEmail(formData.email || "");
        if (formData.address) setOnboardAddress(formData.address);
        setPassportNumber(formData.passport_number || "");
        setPassportCountry(formData.passport_country || "Australia");

        if (formData.dob) {
          setOnboardDobBackend(formData.dob);
          setOnboardDob(formatDateToDDMMYYYY(formData.dob));
        }

        if (formData.work_rights) {
          const standard = ["citizen", "student", "temporary"];
          if (standard.includes(formData.work_rights)) {
            setWorkRights(formData.work_rights);
          } else {
            setWorkRights("other");
            setOtherVisaType(formData.work_rights);
          }
        }

        if (formData.id_checks) {
          let checks = formData.id_checks;
          if (typeof checks === "string") {
            try {
              checks = JSON.parse(checks);
            } catch {
              checks = {};
            }
          }

          setIdChecks({
            primary_id: !!checks?.primary_id,
            drivers_license: !!checks?.drivers_license,
            security_license: !!checks?.security_license,
            medicare_or_utility: !!checks?.medicare_or_utility,
          });
        }
        setResidentialStatus(formData.residential_status || "");
        setBankName(formData.bank_name || "");
        setBsb(formData.bsb || "");
        setAccountNumber(formData.account_number || "");
        const savedLicence = formData.security_license || "";
        const savedSecurityExpiry = formData.security_license_expiry || "";
        setSecurityLicence(savedLicence);
        if (savedSecurityExpiry) {
          setSecurityExpiryBackend(savedSecurityExpiry);
          setSecurityExpiry(formatDateToDDMMYYYY(savedSecurityExpiry));
          if (savedLicence) {
            setIsSecurityVerified(true);
          }
        } else {
          setSecurityExpiry("");
          setSecurityExpiryBackend("");
          setIsSecurityVerified(false);
        }

        setFirstAidNumber(formData.first_aid_cert || "");
        setSignatureOnboard(formData.signature || "");

        if (formData.signed_date) {
          setDateOnboardBackend(formData.signed_date);
          setDateOnboard(formatDateToDDMMYYYY(formData.signed_date));
        }
        if (formData.passport_expiry) {
          setPassportExpiryBackend(formData.passport_expiry);
          setPassportExpiry(formatDateToDDMMYYYY(formData.passport_expiry));
        }
        if (formData.first_aid_expiry) {
          setFirstAidExpiryBackend(formData.first_aid_expiry);
          setFirstAidExpiry(formatDateToDDMMYYYY(formData.first_aid_expiry));
        }

        setPassportDoc(formData.passport_doc || "");
        setSecurityLicenseDoc(formData.security_license_doc || "");
        setFirstAidDoc(formData.first_aid_doc || "");

        setOnboardingSaved(!!formData.signature);
      }
    } catch (error) {
      console.log(`Failed to fetch form data for ${activeStaffTab}:`, error);
    } finally {
      setTabLoading(false);
    }
  };

  const resetAllFields = () => {
    const currentTfnDob = tfnDob;
    const currentTfnDobBackend = tfnDobBackend;
    const currentOnboardDob = onboardDob;
    const currentOnboardDobBackend = onboardDobBackend;

    setTfnNumber("");
    setSignatureTfn("");
    setSuperFundName("");
    setSuperFundAbn("");
    setSuperFundUsi("");
    setSuperMemberNumber("");
    setSignatureSuper("");
    setPassportNumber("");
    setBankName("");
    setBsb("");
    setAccountNumber("");
    setSecurityLicence("");
    setFirstAidNumber("");
    setSignatureOnboard("");
    setPassportDoc("");
    setSecurityLicenseDoc("");
    setFirstAidDoc("");

    setIsSecurityVerified(false);
    setSecurityExpiry("");
    setSecurityExpiryBackend("");
    setIdChecks({
      primary_id: false,
      drivers_license: false,
      security_license: false,
      medicare_or_utility: false,
    });

    setDateTfn("");
    setDateTfnBackend("");
    setDateSuper("");
    setDateSuperBackend("");
    setDateOnboard("");
    setDateOnboardBackend("");
    setPassportExpiry("");
    setPassportExpiryBackend("");
    setFirstAidExpiry("");
    setFirstAidExpiryBackend("");

    // NOTE: intentionally NOT resetting tfnSaved / superSaved / onboardingSaved
    // here. Those three are the source of truth for tab locking and must
    // persist across tab switches. fetchFormData() re-derives the correct
    // value for whichever tab is being (re)loaded straight from the server
    // immediately after this runs, and the other two tabs' flags are left
    // untouched so their state doesn't get lost just because the user
    // looked at a different tab.

    if (currentTfnDob) {
      setTfnDob(currentTfnDob);
      setTfnDobBackend(currentTfnDobBackend);
    }
    if (currentOnboardDob) {
      setOnboardDob(currentOnboardDob);
      setOnboardDobBackend(currentOnboardDobBackend);
    }
  };

  const formatDateSafe = (date: any, fieldName: string) => {
    if (!date) return null;
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0",
    )}-${String(d.getDate()).padStart(2, "0")}`;
  };

  /** Real dates → "yyyy-mm-dd"; text such as "current, pending renewal" is kept as-is */
  const formatSecurityExpiry = (value: any) => {
    if (!value) return null;
    return (
      formatDateSafe(value, "security_license_expiry") ?? String(value).trim()
    );
  };

  const handleSave = async () => {
    if (!userId || !activeStaffTab) return;

    if (!isFormComplete(activeStaffTab)) {
      Toast.show({
        type: "error",
        text1: "Incomplete Form",
        text2: "Please complete all required (*) fields.",
        position: "top",
      });
      return;
    }

    setLoading(true);

    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const savedTab = activeStaffTab;

      if (savedTab === "tfn") {
        const tfnPayload = {
          user_id: userId,
          tfn: tfnNumber,
          title: tfnTitle,
          full_name: tfnFullName,
          previous_name: tfnPrevName,
          dob: tfnDobBackend,
          address: tfnAddress,
          basis_of_payment: basisOfPayment,
          australian_resident: australianResident,
          claim_threshold: claimTaxFree,
          help_debt: hasDebt,
          signature: signatureTfn,
          date: dateTfnBackend,
        };

        console.log("📤 TFN Payload:");
        console.log(JSON.stringify(tfnPayload, null, 2));
        await axios.post(`${BASE_URL}/api/tfn-declaration`, tfnPayload, {
          headers,
        });
      } else if (savedTab === "super") {
        const superPayload = {
          user_id: userId,
          full_name: superFullName || autoFullName,
          employee_number: superEmployeeNumber,
          fund_choice: fundChoice,
          fund_name: fundChoice === "own" ? superFundName : "",
          fund_abn: fundChoice === "own" ? superFundAbn : "",
          fund_usi: fundChoice === "own" ? superFundUsi : "",
          member_account: fundChoice === "own" ? superMemberNumber : "",
          signature: signatureSuper,
          date: dateSuperBackend,
          super_confirm: superConfirmation ? 1 : 0,
        };
        console.log("📤 Super Payload:");
        console.log(JSON.stringify(superPayload, null, 2));
        await axios.post(`${BASE_URL}/api/superannuation`, superPayload, {
          headers,
        });
      } else if (savedTab === "onboarding") {
        // Attached documents must contain the typed number / expiry date
        const docError = await verifyOnboardingDocuments();
        if (docError) {
          Toast.show({
            type: "error",
            text1: "Document does not match",
            text2: docError,
            position: "top",
            visibilityTime: 7000,
          });
          return;
        }

        const onboardingPayload = {
          user_id: userId,
          full_name: onboardFullName || autoFullName,
          dob: formatDateSafe(onboardDobBackend, "dob"),
          residential_status: residentialStatus,
          address: onboardAddress,
          mobile: onboardMobile,
          email: onboardEmail,
          passport_number: passportNumber,
          passport_country: passportCountry,
          passport_expiry: formatDateSafe(
            passportExpiryBackend,
            "passport_expiry",
          ),
          work_rights: workRights === "other" ? otherVisaType : workRights,
          tfn: onboardTfn,
          super_fund: onboardSuperFundName,
          super_usi: onboardSuperUsi,
          super_member: onboardMemberNumber,
          id_checks: {
            primary_id: idChecks.primary_id,
            drivers_license: idChecks.drivers_license,
            security_license: idChecks.security_license,
            medicare_or_utility: idChecks.medicare_or_utility,
          },
          bank_name: bankName,
          bsb: bsb,
          account_number: accountNumber,
          security_license: securityLicence,
          security_license_expiry: formatSecurityExpiry(securityExpiryBackend),
          first_aid_cert: firstAidNumber,
          first_aid_expiry: formatDateSafe(
            firstAidExpiryBackend,
            "first_aid_expiry",
          ),
          passport_doc: passportDoc,
          security_license_doc: securityLicenseDoc,
          first_aid_doc: firstAidDoc,
          signature: signatureOnboard,
          date: formatDateSafe(dateOnboardBackend, "date"),
        };
        console.log("📤 Onboarding Payload:");
        console.log(JSON.stringify(onboardingPayload, null, 2));
        await axios.post(`${BASE_URL}/api/onboarding`, onboardingPayload, {
          headers,
        });
      }

      Toast.show({ type: "success", text1: "✓ Form saved successfully!" });

      // Mark this tab as saved AND capture a fresh dirty-tracking baseline
      // so further edits (and only further edits) flip it back to unsaved.
      if (savedTab === "tfn") {
        setTfnSaved(true);
        tfnSnapshotRef.current = buildTfnSnapshot();
      } else if (savedTab === "super") {
        setSuperSaved(true);
        superSnapshotRef.current = buildSuperSnapshot();
      } else if (savedTab === "onboarding") {
        setOnboardingSaved(true);
        onboardSnapshotRef.current = buildOnboardSnapshot();
      }

      const pdfType = savedTab === "super" ? "super_form" : savedTab;
      await generateUploadAndDownloadPdf(
        pdfType as "tfn" | "super_form" | "onboarding",
      );

      await fetchFormData(userId);

      // Move to the next step in the Onboarding → TFN → Superannuation flow.
      if (savedTab === "onboarding") {
        goToTabDirect("tfn");
      } else if (savedTab === "tfn") {
        goToTabDirect("super");
      } else if (savedTab === "super") {
        // Superannuation is the final step. At this point onboarding and
        // TFN were already required (and thus already saved) to unlock
        // this tab, and this save just succeeded for super itself — so
        // all three forms are now complete. Show the one-time completion
        // alert, unless the profile has already been activated before
        // (e.g. the user came back and re-saved this tab after editing).
        if (!profileActivated) {
          showCompletionAlert();
        }
      }
    } catch (err: any) {
      console.error("❌ Save/Upload Flow Error:", err);
      Toast.show({
        type: "error",
        text1: "Save or Upload Failed",
        text2:
          err?.response?.data?.message ||
          "Please check your connection and try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const isFormComplete = (tab: StaffTab): boolean => {
    if (tab === "tfn") {
      return !!(
        tfnNumber &&
        tfnTitle &&
        tfnFullName &&
        tfnDobBackend &&
        tfnAddress &&
        basisOfPayment &&
        australianResident !== null &&
        claimTaxFree !== null &&
        hasDebt !== null &&
        signatureTfn
      );
    }

    if (tab === "super") {
      return !!(
        (superFullName || autoFullName) &&
        signatureSuper &&
        (fundChoice === "employer" ||
          (fundChoice === "own" &&
            superFundName &&
            superFundAbn &&
            superFundUsi &&
            superMemberNumber)) &&
        superConfirmation
      );
    }

    if (tab === "onboarding") {
      const isOtherVisaComplete =
        workRights === "other" ? !!otherVisaType.trim() : true;

      return !!(
        // Existing fields
        (
          (onboardFullName || autoFullName) &&
          onboardDobBackend &&
          onboardAddress &&
          onboardMobile &&
          onboardEmail &&
          passportNumber &&
          passportCountry &&
          passportExpiryBackend &&
          workRights &&
          isOtherVisaComplete &&
          signatureOnboard &&
          bankName &&
          bsb &&
          accountNumber &&
          onboardTfn &&
          onboardSuperFundName &&
          onboardSuperUsi &&
          onboardMemberNumber &&
          securityLicence &&
          securityExpiryBackend &&
          firstAidNumber &&
          firstAidExpiryBackend &&
          // NEW: Make attachments mandatory
          passportDoc?.trim() &&
          securityLicenseDoc?.trim() &&
          firstAidDoc?.trim()
        )
      );
    }

    return false;
  };

  if (fetching) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={BRAND} />
          <Text style={s.loadingText}>Loading your profile…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      {!embedded && (
        <StatusBar barStyle="dark-content" backgroundColor="#f8faff" />
      )}

      {/* Header (the admin modal has its own header) */}
      {!embedded && (
        <View style={s.header}>
          <TouchableOpacity onPress={handleBackPress} style={s.backBtn}>
            <ArrowLeft size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={s.headerTitle}>Staff Verification Forms</Text>
          <View style={{ width: 40 }} />
        </View>
      )}

      {/* ── Tab Bar ── */}
      <View style={s.tabBar}>
        {[
          { key: "onboarding", label: "Onboarding", Icon: BadgeCheck },
          { key: "tfn", label: "TFN Declaration", Icon: FileText },
          { key: "super", label: "Superannuation", Icon: Building2 },
        ].map((tab) => {
          const active = activeStaffTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.tabBtn, active && s.tabBtnActive]}
              onPress={() => goToTab(tab.key as StaffTab)}
              activeOpacity={0.7}
            >
              <tab.Icon size={18} color={active ? "#fff" : "#9AA9A6"} />
              <Text style={[s.tabLabel, active && s.tabLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={true} // ← THIS FIXES THE ERROR
        showsVerticalScrollIndicator={true}
      >
        {activeStaffTab === "tfn" && (
          <View style={s.card}>
            <SectionLabel>Tax File Number</SectionLabel>
            <Field label="TFN">
              <StyledInput
                value={tfnNumber}
                onChangeText={setTfnNumber}
                placeholder="000 000 000"
                keyboardType="numeric"
                maxLength={11}
              />
            </Field>

            <SectionLabel>Personal Details</SectionLabel>
            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="Title">
                  <TouchableOpacity
                    style={s.selectBtn}
                    onPress={() => setShowTitleModal(true)}
                  >
                    <Text
                      style={[s.selectText, !tfnTitle && { color: "#9AA9A6" }]}
                    >
                      {tfnTitle || "Mr/Ms"}
                    </Text>
                    <ChevronDown size={14} color="#9AA9A6" />
                  </TouchableOpacity>
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Full Name">
                  <StyledInput
                    value={tfnFullName}
                    onChangeText={setTfnFullName}
                    placeholder="Jane Smith"
                  />
                </Field>
              </View>
            </View>

            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="Previous name (if any)">
                  <StyledInput
                    value={tfnPrevName}
                    onChangeText={setTfnPrevName}
                    placeholder="—"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Date of Birth">
                  <DateButton
                    disabled
                    value={tfnDob}
                    placeholder="dd/mm/yyyy"
                    // onPress={() => openDatePicker("tfnDob")}
                  />
                </Field>
              </View>
            </View>

            <SectionLabel>Residential Address</SectionLabel>
            <Field label="Residential Address">
              <StyledInput
                value={tfnAddress}
                onChangeText={handleTfnAddressChange}
                placeholder="Start typing your address..."
                multiline={true}
                numberOfLines={3}
                textAlignVertical="top"
              />
            </Field>
            {showTfnSuggestions && tfnAddressSuggestions.length > 0 && (
              <View style={s.suggestionsContainer}>
                {tfnAddressSuggestions.map((item) => (
                  <TouchableOpacity
                    key={item.place_id}
                    style={s.suggestionItem}
                    onPress={() => {
                      setTfnAddress(item.description);
                      setTfnAddressSuggestions([]);
                      setShowTfnSuggestions(false);
                    }}
                  >
                    <Text style={s.suggestionText}>{item.description}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <SectionLabel>Employment</SectionLabel>
            <Field label="Employment Type">
              <RadioGroup
                options={[
                  { label: "Full-time", value: "full-time" },
                  { label: "Part-time", value: "part-time" },
                  { label: "Casual", value: "casual" },
                ]}
                value={basisOfPayment}
                onChange={setBasisOfPayment}
              />
            </Field>

            <SectionLabel>Declarations</SectionLabel>
            <Field label="Australian resident for tax?">
              <YesNoGroup
                value={australianResident}
                onChange={setAustralianResident}
              />
            </Field>
            <Field label="Claim tax-free threshold?">
              <YesNoGroup value={claimTaxFree} onChange={setClaimTaxFree} />
            </Field>
            <Field label="Have HELP / VSL / trade debt?">
              <YesNoGroup value={hasDebt} onChange={setHasDebt} />
            </Field>

            <SectionLabel>Signature & Date</SectionLabel>
            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="Signature">
                  <SignatureButton
                    value={signatureTfn}
                    onPress={() => openSignature("tfn")}
                    onClear={() => setSignatureTfn("")}
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Date">
                  <DateButton
                    value={dateTfn}
                    placeholder="dd/mm/yyyy"
                    disabled
                    // onPress={() => openDatePicker("dateTfn")}
                  />
                </Field>
              </View>
            </View>

            <SaveButton
              label="Save TFN & Next"
              loading={loading}
              disabled={!isFormComplete(activeStaffTab)}
              onPress={handleSave}
            />
          </View>
        )}

        {/* ── SUPER TAB ── */}
        {activeStaffTab === "super" && (
          <View style={s.card}>
            <SectionLabel>Employee Details</SectionLabel>
            {/* Full Name — editable, autofilled from staff info */}
            <Field label="Full Name">
              <StyledInput
                value={superFullName}
                onChangeText={setSuperFullName}
                placeholder="Full Name"
              />
            </Field>
            <Field label="Employee number (if known)">
              <StyledInput
                value={superEmployeeNumber}
                onChangeText={setSuperEmployeeNumber}
                placeholder="Optional"
              />
            </Field>

            <SectionLabel>Fund Choice</SectionLabel>
            <RadioGroup
              options={[
                { label: "I nominate my own super fund", value: "own" },
                {
                  label: "Use the employer's default super fund",
                  value: "employer",
                },
              ]}
              value={fundChoice}
              onChange={(v: any) => setFundChoice(v)}
            />

            {fundChoice === "own" && (
              <View style={s.ownFundBox}>
                <View style={s.row2}>
                  <View style={{ flex: 1 }}>
                    <Field label="Fund name">
                      <StyledInput
                        value={superFundName}
                        onChangeText={setSuperFundName}
                        placeholder="e.g. AustralianSuper"
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Fund ABN">
                      <StyledInput
                        value={superFundAbn}
                        onChangeText={setSuperFundAbn}
                        placeholder="12 345 678 901"
                        keyboardType="numeric"
                      />
                    </Field>
                  </View>
                </View>
                <View style={s.row2}>
                  <View style={{ flex: 1 }}>
                    <Field label="Fund USI">
                      <StyledInput
                        value={superFundUsi}
                        onChangeText={setSuperFundUsi}
                        placeholder="e.g. 12345678901001"
                      />
                    </Field>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Field label="Member account No.">
                      <StyledInput
                        value={superMemberNumber}
                        onChangeText={setSuperMemberNumber}
                        placeholder="Account Number"
                      />
                    </Field>
                  </View>
                </View>
              </View>
            )}

            <SectionLabel>Signature & Date</SectionLabel>
            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="Signature">
                  <SignatureButton
                    value={signatureSuper}
                    onPress={() => openSignature("super")}
                    onClear={() => setSignatureSuper("")}
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Date">
                  <DateButton
                    value={dateSuper}
                    placeholder="dd/mm/yyyy"
                    disabled
                    // onPress={() => openDatePicker("dateSuper")}
                  />
                </Field>
              </View>
            </View>

            <Field label="Declaration">
              <TouchableOpacity
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginVertical: 10,
                }}
                onPress={() => setSuperConfirmation(!superConfirmation)}
              >
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderWidth: 1,
                    borderColor: "#9AA9A6",
                    marginRight: 10,
                    justifyContent: "center",
                    alignItems: "center",
                    backgroundColor: superConfirmation
                      ? "#087F72"
                      : "transparent",
                  }}
                >
                  {superConfirmation && (
                    <Text
                      style={{
                        color: "#fff",
                        fontSize: 14,
                        fontWeight: "bold",
                      }}
                    >
                      ✓
                    </Text>
                  )}
                </View>
                <Text style={{ fontSize: 12, flex: 1, color: "#989696" }}>
                  I confirm that the superannuation fund details provided are
                  correct. I understand my super contributions will be paid into
                  the fund I have selected above.
                </Text>
              </TouchableOpacity>
            </Field>

            <SaveButton
              label="Save Superannuation"
              loading={loading}
              disabled={!isFormComplete(activeStaffTab)}
              onPress={handleSave}
            />
          </View>
        )}

        {/* ── ONBOARDING TAB ── */}
        {activeStaffTab === "onboarding" && (
          <View style={s.card}>
            <SectionLabel>1. Contact Info</SectionLabel>

            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                {/* Full Name — editable, autofilled */}
                <Field label="Full Name (As per ID)">
                  <StyledInput
                    value={onboardFullName}
                    onChangeText={setOnboardFullName}
                    placeholder="Full Name"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                {/* Mobile — editable, autofilled */}
                <Field label="Mobile Number">
                  <StyledInput
                    value={onboardMobile}
                    onChangeText={setOnboardMobile}
                    placeholder="0400 000 000"
                    keyboardType="phone-pad"
                  />
                </Field>
              </View>
            </View>

            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                {/* Email — DISABLED (read-only) */}
                <Field label="Email Address">
                  <View style={[s.input, s.disabledInput]}>
                    <Text style={s.disabledText} numberOfLines={1}>
                      {onboardEmail || "name@domain.com"}
                    </Text>
                  </View>
                </Field>
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <Field label="Date of Birth">
                <DateButton
                  disabled
                  value={onboardDob}
                  placeholder="dd/mm/yyyy"
                  // onPress={() => openDatePicker("onboardDob")}
                />
              </Field>
            </View>

            <SectionLabel>Residential Details</SectionLabel>
            <Field label="Residential Address">
              <StyledInput
                value={onboardAddress}
                onChangeText={handleOnboardAddressChange}
                placeholder="Start typing your address..."
                multiline={true}
                numberOfLines={3}
                textAlignVertical="top"
              />
            </Field>
            {showOnboardSuggestions && onboardAddressSuggestions.length > 0 && (
              <View style={s.suggestionsContainer}>
                {onboardAddressSuggestions.map((item) => (
                  <TouchableOpacity
                    key={item.place_id}
                    style={s.suggestionItem}
                    onPress={() => {
                      setOnboardAddress(item.description);
                      setOnboardAddressSuggestions([]);
                      setShowOnboardSuggestions(false);
                    }}
                  >
                    <Text style={s.suggestionText}>{item.description}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <SectionLabel>2. Passport & Work Rights</SectionLabel>
            <View style={s.row3}>
              <View style={{ flex: 1 }}>
                <Field label="Passport Number">
                  <StyledInput
                    value={passportNumber}
                    onChangeText={setPassportNumber}
                    placeholder="N1234567"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Country">
                  <StyledInput
                    value={passportCountry}
                    onChangeText={setPassportCountry}
                    placeholder="Australia"
                  />
                </Field>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Passport Expiry">
                <DateButton
                  value={passportExpiry}
                  placeholder="dd/mm/yyyy"
                  onPress={() => openDatePicker("passportExp")}
                />
              </Field>
            </View>

            <DocUploadField
              label="Upload Passport Document"
              required
              fileName={passportDocName}
              uploading={passportDocUploading}
              storedName={passportDoc}
              onPick={() =>
                uploadDocumentFile(
                  setPassportDocUploading,
                  setPassportDocName,
                  setPassportDoc,
                  "passport",
                )
              }
              onView={() => openDocument(passportDoc)}
              onClear={() => {
                setPassportDoc("");
                setPassportDocName("");
                clearDocCheck("passport");
              }}
            />

            <Field label="Work Rights In Australia">
              <RadioGroup
                options={[
                  {
                    label: "Australian Citizen / Permanent Resident",
                    value: "citizen",
                  },
                  { label: "Student Visa", value: "student" },
                  { label: "Temporary Visa Holder", value: "temporary" },
                  { label: "Other Visa (please specify)", value: "other" },
                ]}
                value={workRights}
                onChange={setWorkRights}
              />
            </Field>

            {workRights === "other" && (
              <Field label="Visa Type">
                <StyledInput
                  value={otherVisaType}
                  onChangeText={setOtherVisaType}
                  placeholder="Specify your visa type"
                />
              </Field>
            )}
            <View style={{ opacity: 0.5 }} pointerEvents="none">
              <SectionLabel>3. 100-Point Identification Check</SectionLabel>
              <View style={s.idTable}>
                <IdCheckRow
                  label="Birth Certificate, Passport, or Citizenship Certificate - 70 Points"
                  checked={idChecks.primary_id}
                  onPress={() =>
                    setIdChecks((p) => ({ ...p, primary_id: !p.primary_id }))
                  }
                />
                <IdCheckRow
                  label="Driver Licence or Government Issued Photo ID - 40 Points"
                  checked={idChecks.drivers_license}
                  onPress={() =>
                    setIdChecks((p) => ({
                      ...p,
                      drivers_license: !p.drivers_license,
                    }))
                  }
                />
                <IdCheckRow
                  label="Security Licence (Mandatory) - 40 Points"
                  checked={idChecks.security_license}
                  onPress={() =>
                    setIdChecks((p) => ({
                      ...p,
                      security_license: !p.security_license,
                    }))
                  }
                />
                <IdCheckRow
                  label="Medicare Card, Utility Bill, or Bank Statement - 25 Points"
                  checked={idChecks.medicare_or_utility}
                  onPress={() =>
                    setIdChecks((p) => ({
                      ...p,
                      medicare_or_utility: !p.medicare_or_utility,
                    }))
                  }
                />
              </View>
            </View>

            <SectionLabel>4. Bank Details</SectionLabel>
            <Field label="Bank Name">
              <StyledInput
                value={bankName}
                onChangeText={setBankName}
                placeholder="e.g. CommBank"
              />
            </Field>
            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="BSB">
                  <StyledInput
                    value={bsb}
                    onChangeText={setBsb}
                    placeholder="000-000"
                    keyboardType="numeric"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Account Number">
                  <StyledInput
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                    placeholder="1234 5678"
                    keyboardType="numeric"
                  />
                </Field>
              </View>
            </View>

            <SectionLabel>5. Tax & Superannuation Details</SectionLabel>
            <Field label="Tax File Number (TFN)">
              <StyledInput
                value={onboardTfn}
                onChangeText={setOnboardTfn}
                placeholder="000 000 000"
                keyboardType="numeric"
                maxLength={11}
              />
            </Field>
            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="Super Fund Name">
                  <StyledInput
                    value={onboardSuperFundName}
                    onChangeText={setOnboardSuperFundName}
                    placeholder="e.g. AustralianSuper"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Super USI">
                  <StyledInput
                    value={onboardSuperUsi}
                    onChangeText={setOnboardSuperUsi}
                    placeholder="123456789012345"
                  />
                </Field>
              </View>
            </View>
            <Field label="Member Number">
              <StyledInput
                value={onboardMemberNumber}
                onChangeText={setOnboardMemberNumber}
                placeholder="Member Account Number"
              />
            </Field>

            <SectionLabel>6. Licence & Certification</SectionLabel>

            <View style={{ flex: 1 }}>
              <Field label="Security licence No.">
                <View
                  style={[
                    s.secVerifyRow,
                    isSecurityVerified && s.secVerifyRowVerified,
                  ]}
                >
                  <TextInput
                    style={s.secVerifyInput}
                    value={securityLicence}
                    onChangeText={(text: string) => {
                      setSecurityLicence(text.toUpperCase());
                      if (isSecurityVerified) {
                        setIsSecurityVerified(false);
                        setSecurityExpiry("");
                        setSecurityExpiryBackend("");
                      }
                    }}
                    placeholder="VIC 123456"
                    placeholderTextColor="rgba(255,255,255,0.4)"
                    autoCorrect={false}
                    autoCapitalize="characters"
                  />
                  <TouchableOpacity
                    style={[
                      s.secVerifyBtn,
                      verifyingSecurity && { opacity: 0.7 },
                    ]}
                    disabled={verifyingSecurity}
                    onPress={handleVerifySecurityLicence}
                  >
                    {verifyingSecurity ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={s.secVerifyBtnText}>
                        {isSecurityVerified ? "Re-verify" : "Verify"}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </Field>
            </View>

            <View style={{ flex: 1 }}>
              <Field label="Security Licence Expiry">
                <TouchableOpacity
                  style={[s.dateBtn, isSecurityVerified && s.dateBtnLocked]}
                  disabled={isSecurityVerified}
                  onPress={() => {
                    if (!isSecurityVerified) openDatePicker("secExp");
                  }}
                  activeOpacity={isSecurityVerified ? 1 : 0.7}
                >
                  <Text
                    style={[
                      s.dateBtnText,
                      !securityExpiry && { color: "rgba(255,255,255,0.4)" },
                      isSecurityVerified && { color: BRAND },
                    ]}
                  >
                    {securityExpiry || "dd/mm/yyyy"}
                  </Text>
                  {isSecurityVerified && (
                    <Lock size={16} color={BRAND} style={{ marginLeft: 8 }} />
                  )}
                </TouchableOpacity>
              </Field>
            </View>

            <DocUploadField
              label="Upload Security Licence Document"
              required
              fileName={securityLicenseDocName}
              uploading={securityLicenseDocUploading}
              storedName={securityLicenseDoc}
              onPick={() =>
                uploadDocumentFile(
                  setSecurityLicenseDocUploading,
                  setSecurityLicenseDocName,
                  setSecurityLicenseDoc,
                  "security",
                )
              }
              onView={() => openDocument(securityLicenseDoc)}
              onClear={() => {
                setSecurityLicenseDoc("");
                setSecurityLicenseDocName("");
                clearDocCheck("security");
              }}
            />

            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="First Aid Certificate No.">
                  <StyledInput
                    value={firstAidNumber}
                    onChangeText={setFirstAidNumber}
                    placeholder="FA-001234"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="First Aid Expiry">
                  <DateButton
                    value={firstAidExpiry}
                    placeholder="dd/mm/yyyy"
                    onPress={() => openDatePicker("faExp")}
                  />
                </Field>
              </View>
            </View>

            <DocUploadField
              label="Upload First Aid Document"
              required
              fileName={firstAidDocName}
              uploading={firstAidDocUploading}
              storedName={firstAidDoc}
              onPick={() =>
                uploadDocumentFile(
                  setFirstAidDocUploading,
                  setFirstAidDocName,
                  setFirstAidDoc,
                  "firstAid",
                )
              }
              onView={() => openDocument(firstAidDoc)}
              onClear={() => {
                setFirstAidDoc("");
                setFirstAidDocName("");
                clearDocCheck("firstAid");
              }}
            />

            <SectionLabel>Declaration & Signature</SectionLabel>
            <View style={s.row2}>
              <View style={{ flex: 1 }}>
                <Field label="Employee signature">
                  <SignatureButton
                    value={signatureOnboard}
                    onPress={() => openSignature("onboard")}
                    onClear={() => setSignatureOnboard("")}
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Date">
                  <DateButton
                    disabled
                    value={dateOnboard}
                    placeholder="dd/mm/yyyy"
                    // onPress={() => openDatePicker("dateOnboard")}
                  />
                </Field>
              </View>
            </View>

            <SaveButton
              label="Save Onboarding Form & Next"
              loading={loading}
              disabled={!isFormComplete(activeStaffTab)}
              onPress={handleSave}
            />
          </View>
        )}
      </ScrollView>

      {/* Date Picker Overlay */}
      {showDatePicker && (
        <DateTimePicker
          value={new Date()}
          mode="date"
          textColor="#fff"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleDateChange}
        />
      )}

      <Modal
        visible={showSignatureModal}
        animationType="slide"
        statusBarTranslucent
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "#0B1220" }}>
          {/* ── Header ── */}
          <View style={s.sigModalHeader}>
            <TouchableOpacity
              onPress={() => setShowSignatureModal(false)}
              style={s.sigCancelBtn}
              activeOpacity={0.7}
            >
              <X size={18} color="#F87171" />
              <Text style={s.sigCancelText}>Cancel</Text>
            </TouchableOpacity>

            <Text style={s.sigModalTitle}>Draw Signature</Text>
            <View style={{ width: 80 }} />
          </View>

          {/* ── Hint ── */}
          <View style={s.sigHint}>
            <Text style={s.sigHintText}>
              Use your finger to draw your signature in the area below
            </Text>
          </View>

          {/* ── Canvas ── */}
          <View style={{ flex: 1, marginHorizontal: 16, marginTop: 12 }}>
            <View style={s.sigCanvasCard}>
              <SignatureScreen
                ref={signatureRef}
                onOK={(sig) => handleSaveSignature(sig)}
                onEmpty={() =>
                  Toast.show({
                    type: "error",
                    text1: "Please draw a signature",
                  })
                }
                autoClear={false}
                descriptionText=""
                clearText=" "
                confirmText=" "
                webStyle={`
            * { box-sizing: border-box; }
            html, body {
              width: 100%; height: 100%;
              margin: 0; padding: 0;
              overflow: hidden;
              background: transparent;
            }
            .m-signature-pad {
              position: absolute; inset: 0;
              box-shadow: none; border: none;
              background: transparent;
            }
            .m-signature-pad--body {
              position: absolute;
              top: 0; left: 0; right: 0; bottom: 0;
              border: none;
              background: #ffffff;
              border-radius: 16px;
            }
            canvas {
              width: 100% !important;
              height: 100% !important;
              border-radius: 16px;
            }
            /* Hide default footer completely */
            .m-signature-pad--footer { display: none !important; }
          `}
              />
            </View>
          </View>

          {/* ── Beautiful Action Card ── */}
          <View style={s.sigActionCard}>
            {/* Clear */}
            <TouchableOpacity
              style={s.sigBtnClear}
              activeOpacity={0.8}
              onPress={() => signatureRef.current?.clearSignature()}
            >
              <Trash2 size={18} color="#F87171" />
              <Text style={s.sigBtnClearText}>Clear</Text>
            </TouchableOpacity>

            {/* Undo */}
            <TouchableOpacity
              style={s.sigBtnUndo}
              activeOpacity={0.8}
              onPress={() => signatureRef.current?.undo()}
            >
              <RotateCcw size={18} color="#9AA9A6" />
              <Text style={s.sigBtnUndoText}>Undo</Text>
            </TouchableOpacity>

            {/* Save */}
            <TouchableOpacity
              style={s.sigBtnSave}
              activeOpacity={0.85}
              onPress={() => signatureRef.current?.readSignature()}
            >
              <Check size={18} color="#03211E" />
              <Text style={s.sigBtnSaveText}>Save Signature</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Title Options Modal */}
      <Modal visible={showTitleModal} transparent animationType="fade">
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowTitleModal(false)}
        >
          <View style={s.modalSheet}>
            <View style={s.modalHandle} />
            <Text style={s.modalSheetTitle}>Select Title</Text>
            {titleOptions.map((t) => (
              <TouchableOpacity
                key={t}
                style={[s.modalOption, tfnTitle === t && s.modalOptionActive]}
                onPress={() => {
                  setTfnTitle(t);
                  setShowTitleModal(false);
                }}
              >
                <Text
                  style={[
                    s.modalOptionText,
                    tfnTitle === t && s.modalOptionTextActive,
                  ]}
                >
                  {t}
                </Text>
                {tfnTitle === t && <Check size={16} color={BRAND_DARK} />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── Custom Completion Alert Modal ── */}
      <Modal
        visible={showCustomAlert}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={s.modalOverlay1}>
          <View style={s.alertContainer}>
            <View style={s.alertIconContainer}>
              <BadgeCheck size={36} color={BRAND} />
            </View>
            <Text style={s.alertTitle}>Forms Complete</Text>
            <Text style={s.alertMessage}>
              Great! All required documents and forms are complete. Click Finish
              & Activate to activate your profile.
            </Text>
            <TouchableOpacity
              style={s.alertButton}
              onPress={() => {
                setShowCustomAlert(false);
                handleActivateProfile();
              }}
              activeOpacity={0.8}
            >
              <Text style={s.alertButtonText}>Finish & Activate</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// ══════════════════ Reusable Form Components ══════════════════
const SectionLabel = ({ children }: { children: string }) => (
  <View style={s.sectionLabelWrap}>
    <Text style={s.sectionLabelText}>{children}</Text>
  </View>
);

const Field = ({ label, children }: { label: string; children: any }) => (
  <View style={s.fieldWrapper}>
    <Text style={s.label}>
      {label} <Text style={{ color: "red" }}>*</Text>
    </Text>
    {children}
  </View>
);

const StyledInput = (props: any) => (
  <TextInput
    style={s.input}
    placeholderTextColor="rgba(255,255,255,0.4)"
    autoCorrect={false}
    {...props}
  />
);

const DateButton = ({ value, placeholder, onPress, disabled }: any) => (
  <TouchableOpacity
    style={[s.dateBtn, disabled && s.dateBtnLocked]}
    onPress={disabled ? undefined : onPress}
    disabled={disabled}
    activeOpacity={disabled ? 1 : 0.7}
  >
    <Text
      style={[
        s.dateBtnText,
        !value && { color: "rgba(255,255,255,0.4)" },
        disabled && value && { color: BRAND },
      ]}
    >
      {value || placeholder}
    </Text>
    {disabled && value ? (
      <Lock size={16} color={BRAND} style={{ marginLeft: 8 }} />
    ) : null}
  </TouchableOpacity>
);

const SignatureButton = ({ value, onPress, onClear }: any) => (
  <View style={s.sigContainer}>
    {value ? (
      <View style={s.sigUploadedBox}>
        <Text style={s.sigUploadedText}>✓ Signature Added</Text>
        <TouchableOpacity onPress={onClear} style={s.sigClearBtn}>
          <X size={14} color="#EF4444" />
        </TouchableOpacity>
      </View>
    ) : (
      <TouchableOpacity style={s.sigPlaceholderBtn} onPress={onPress}>
        <Text style={s.sigPlaceholderText}>Tap to add signature</Text>
      </TouchableOpacity>
    )}
  </View>
);

const SaveButton = ({ label, loading, onPress, disabled }: any) => (
  <TouchableOpacity
    style={[s.saveBtn, disabled && { opacity: 0.5 }]}
    onPress={onPress}
    disabled={loading || disabled}
  >
    {loading ? (
      <ActivityIndicator size="small" color={BRAND_DARK} />
    ) : (
      <Text style={s.saveBtnText}>{label}</Text>
    )}
  </TouchableOpacity>
);

// Replace your current IdCheckRow component with this improved version:
const IdCheckRow = ({ label, checked, onPress }: any) => (
  <TouchableOpacity style={s.idRow} onPress={onPress} activeOpacity={0.7}>
    <Text style={s.idRowText} numberOfLines={2} ellipsizeMode="tail">
      {label}
    </Text>

    <View style={[s.idCheckCircle, checked && s.idCheckCircleOn]}>
      {checked && <Check size={14} color={BRAND_DARK} />}
    </View>
  </TouchableOpacity>
);

const RadioGroup = ({ options, value, onChange }: any) => (
  <View style={s.radioGroup}>
    {options.map((opt: any) => (
      <TouchableOpacity
        key={opt.value}
        style={s.radioOpt}
        onPress={() => onChange(opt.value)}
      >
        <View style={[s.radioCircle, value === opt.value && s.radioCircleOn]}>
          {value === opt.value && <View style={s.radioDot} />}
        </View>
        <Text style={[s.radioLabel, value === opt.value && s.radioLabelOn]}>
          {opt.label}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);

const YesNoGroup = ({ value, onChange }: any) => (
  <View style={s.yesNoRow}>
    {["yes", "no"].map((opt) => (
      <TouchableOpacity
        key={opt}
        style={[s.yesNoBtn, value === opt && s.yesNoBtnOn]}
        onPress={() => onChange(opt)}
      >
        <Text style={[s.yesNoText, value === opt && s.yesNoTextOn]}>
          {opt.toUpperCase()}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);

const DocUploadField = ({
  label,
  required,
  fileName,
  uploading,
  storedName,
  onPick,
  onView,
  onClear,
}: {
  label: string;
  required?: boolean;
  fileName: string;
  uploading: boolean;
  storedName: string;
  onPick: () => void;
  onView: () => void;
  onClear: () => void;
}) => (
  <View style={s.fieldWrap}>
    <Text style={s.fieldLabel}>
      {label}
      {required && <Text style={{ color: ERROR }}> *</Text>}
    </Text>
    <View style={s.docUploadRow}>
      <TouchableOpacity
        style={s.docPickBtn}
        onPress={onPick}
        disabled={uploading}
      >
        {uploading ? (
          <ActivityIndicator size="small" color={BRAND_DARK} />
        ) : (
          <Text style={s.docPickBtnText}>Choose File</Text>
        )}
      </TouchableOpacity>
      <Text style={s.docFileName} numberOfLines={1} ellipsizeMode="middle">
        {fileName || "No file chosen"}
      </Text>
      {storedName ? (
        <TouchableOpacity onPress={onClear} style={s.docClearBtn}>
          <X size={14} color={ERROR} />
        </TouchableOpacity>
      ) : null}
    </View>
    {storedName ? (
      <TouchableOpacity style={s.docViewBtn} onPress={onView}>
        <FileText size={14} color={BRAND} />
        <Text style={s.docViewBtnText}>View Already Attached Document</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050807", paddingTop: 25 },
  fieldWrapper: { marginBottom: 12 },
  label: { fontSize: 10, fontWeight: "600", color: "#929294", marginBottom: 4 },
  asterisk: { color: "#EF4444", fontWeight: "bold" },
  loadingWrap: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 12, color: "#fff", fontSize: 14 },
  header: {
    height: 56,
    backgroundColor: BRAND_DARK,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: BRAND_LIGHT,
    padding: 4,
    borderRadius: 8,
    marginHorizontal: 10,
    marginTop: 5,
  },
  tabItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 6,
    gap: 6,
  },
  suggestionsContainer: {
    backgroundColor: "#141C1B",
    borderWidth: 1,
    borderColor: "#5E6F6C",
    borderRadius: 10,
    marginTop: 4,
    marginBottom: 12,
    maxHeight: 220,
    overflow: "hidden",
    zIndex: 10,
  },
  suggestionItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#2A3836",
  },
  suggestionText: { color: "#fff", fontSize: 13, lineHeight: 20 },
  tabItemActive: { backgroundColor: BRAND },
  tabText: { fontSize: 11, fontWeight: "600", color: "#9AA9A6" },
  tabTextActive: { color: BRAND_DARK },
  scrollContent: { padding: 12, paddingBottom: 40 },
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "darkgray",
  },
  sectionLabelWrap: {
    marginTop: 5,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: BRAND,
    paddingLeft: 8,
  },
  sectionLabelText: {
    color: BRAND,
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  fieldWrap: { marginBottom: 12 },
  fieldLabel: {
    color: "#9AA9A6",
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: "#5E6F6C",
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12,
    color: "#fff",
  },
  // ── Disabled field style (email) ──────────────────────────────────────────
  disabledInput: {
    backgroundColor: "rgba(71,85,105,0.3)",
    borderColor: "#2A3836",
    justifyContent: "center",
    minHeight: 40,
  },
  disabledText: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 12,
  },
  row2: { flexDirection: "row", gap: 10 },
  row3: { flexDirection: "row", gap: 8 },
  selectBtn: {
    borderWidth: 1,
    borderColor: "#5E6F6C",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectText: { color: "#fff", fontSize: 14 },
  dateBtn: {
    borderWidth: 1,
    borderColor: "#5E6F6C",
    borderRadius: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dateBtnLocked: {
    borderColor: BRAND,
    backgroundColor: "rgba(137,231,208,0.08)",
  },
  dateBtnText: { color: "#fff", fontSize: 12 },
  sigContainer: { height: 44, justifyContent: "center" },
  sigPlaceholderBtn: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: BRAND,
    borderRadius: 10,
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  sigPlaceholderText: { color: BRAND, fontSize: 13, fontWeight: "600" },
  sigUploadedBox: {
    borderWidth: 1,
    borderColor: BRAND,
    borderRadius: 10,
    height: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  sigUploadedText: { color: BRAND, fontSize: 13, fontWeight: "600" },
  sigClearBtn: { padding: 4 },
  saveBtn: {
    backgroundColor: BRAND,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 20,
  },
  saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  downloadBtn: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    gap: 8,
  },
  downloadBtnText: { fontSize: 14, fontWeight: "700" },
  ownFundBox: {
    backgroundColor: "rgba(0,0,0,0.15)",
    padding: 10,
    borderRadius: 12,
    marginTop: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#5E6F6C",
  },
  radioGroup: { gap: 8, marginVertical: 4 },
  radioOpt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  radioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#5E6F6C",
    justifyContent: "center",
    alignItems: "center",
  },
  radioCircleOn: { borderColor: BRAND },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: BRAND },
  radioLabel: { color: "#9AA9A6", fontSize: 13 },
  radioLabelOn: { color: "#fff" },
  yesNoRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  yesNoBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#5E6F6C",
    alignItems: "center",
    justifyContent: "center",
  },
  yesNoBtnOn: {
    backgroundColor: "rgba(137, 231, 208, 0.15)",
    borderColor: BRAND,
  },
  yesNoText: { fontSize: 13, color: "#9AA9A6", fontWeight: "600" },
  yesNoTextOn: { color: BRAND },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: CARD_BG,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    padding: 12,
    borderWidth: 2,
    borderColor: "#748397",
    paddingBottom: 30,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: "#5E6F6C",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  modalSheetTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 10,
    textAlign: "center",
  },
  modalOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    backgroundColor: "transparent",
  },
  modalOptionActive: { opacity: 0.8 },
  modalOptionText: { color: "#fff", fontSize: 15 },
  modalOptionTextActive: { color: BRAND, fontWeight: "600" },

  tabBtn: {
    flex: 1,
    alignItems: "center",
    padding: 7,
    borderRadius: 8,
    backgroundColor: BRAND_LIGHT,
  },
  tabBtnActive: {
    backgroundColor: BRAND,
    shadowColor: BRAND,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  tabBtnLocked: { opacity: 0.5 },
  tabLabel: { fontSize: 10, fontWeight: "700", color: "#9AA9A6", marginTop: 4 },
  tabLabelActive: { color: "#fff", fontWeight: "700" },
  tabLabelLocked: { color: "#5B6472" },
  docUploadRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#5E6F6C",
    borderRadius: 7,
    overflow: "hidden",
  },
  docPickBtn: {
    backgroundColor: BRAND,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minWidth: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  docPickBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  docFileName: { flex: 1, color: "#fff", fontSize: 12, paddingHorizontal: 10 },
  docClearBtn: { padding: 10 },
  docViewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
    paddingVertical: 4,
  },
  docViewBtnText: {
    color: BRAND,
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  secVerifyRow: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: "#5E6F6C",
    borderRadius: 7,
    overflow: "hidden",
  },
  secVerifyRowVerified: {
    borderColor: BRAND,
  },
  secVerifyInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: "#fff",
  },
  secVerifyBtn: {
    backgroundColor: "#087F72",
    paddingHorizontal: 18,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 80,
    minHeight: 40,
  },
  secVerifyBtnText: { color: "#fff", fontWeight: "700", fontSize: 10 },
  secVerifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BRAND,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 6,
    marginBottom: 4,
    alignSelf: "flex-start",
    gap: 6,
  },
  secVerifiedBadgeText: {
    color: BRAND_DARK,
    fontSize: 12,
    fontWeight: "700",
  },

  idTable: {
    borderWidth: 1,
    borderColor: "#525252",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 10,
    backgroundColor: BRAND_LIGHT,
  },

  idRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(137, 231, 208, 0.1)",
    minHeight: 58, // ← Ensures consistent height
  },

  idRowText: {
    flex: 1,
    color: "#9AA9A6",
    fontSize: 12.5, // Slightly smaller for better fit
    lineHeight: 18,
    paddingRight: 12,
  },

  idCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#5E6F6C",
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0, // ← Prevents shrinking
    marginLeft: 8,
  },

  idCheckCircleOn: {
    backgroundColor: BRAND,
    borderColor: BRAND,
  },

  // Signature Modal
  sigModalHeader: {
    height: 56,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    backgroundColor: "#0B1220",
  },
  sigCancelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  sigCancelText: {
    color: "#F87171",
    fontSize: 15,
    fontWeight: "600",
  },
  sigModalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#F8FAFC",
  },
  sigHint: {
    backgroundColor: "rgba(46, 177, 226, 0.08)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(46, 177, 226, 0.15)",
  },
  sigHintText: {
    fontSize: 13,
    color: "#9AA9A6",
    textAlign: "center",
    lineHeight: 18,
  },

  // Canvas card
  sigCanvasCard: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: "rgba(46, 177, 226, 0.25)",
    // soft shadow
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },

  // Action card at the bottom
  sigActionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 20,
    padding: 12,
    borderRadius: 18,
    backgroundColor: "#0F1514",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.15)",
  },

  // Clear button
  sigBtnClear: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(248, 113, 113, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.35)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  sigBtnClearText: {
    color: "#F87171",
    fontSize: 14,
    fontWeight: "700",
  },

  // Undo button
  sigBtnUndo: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(148, 163, 184, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  sigBtnUndoText: {
    color: "#9AA9A6",
    fontSize: 14,
    fontWeight: "700",
  },

  // Save button (primary)
  sigBtnSave: {
    flex: 1.6,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#2EB1E2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    // glow
    shadowColor: "#2EB1E2",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 8,
  },
  sigBtnSaveText: {
    color: "#03211E",
    fontSize: 14,
    fontWeight: "800",
  },

  modalOverlay1: {
    flex: 1,
    backgroundColor: "rgba(3, 5, 8, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  alertContainer: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: CARD_BG,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#1F2937",
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  alertIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(10, 124, 110, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  alertTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 8,
  },
  alertMessage: {
    fontSize: 14,
    color: "#9AA9A6",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  alertButton: {
    width: "100%",
    height: 48,
    backgroundColor: BRAND,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  alertButtonText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});

export default StaffFormsScreen;
