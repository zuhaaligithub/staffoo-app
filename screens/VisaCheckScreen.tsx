import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
} from "react-native";

import LinearGradient from "react-native-linear-gradient";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Check,
  Search,
  UserPlus,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  CreditCard,
} from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";

type Props = { navigation: any };

const VISA_CHECK_URL = `${BASE_URL}/admin/visa-check`;

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.10)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.18)",
  primaryBorder: "rgba(18,144,130,0.25)",
  text: "#FFFFFF",
  textSecondary: "#9AA9A6",
  textMuted: "#6B7C79",
  success: "#34C88A",
  successBg: "rgba(52,200,138,0.12)",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.12)",
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

// Issuing country → ISO alpha-3 (what the API expects, e.g. "IND")
const COUNTRIES: { name: string; code: string }[] = [
  ["Afghanistan", "AFG"],
  ["Argentina", "ARG"],
  ["Australia", "AUS"],
  ["Bangladesh", "BGD"],
  ["Belgium", "BEL"],
  ["Brazil", "BRA"],
  ["Cambodia", "KHM"],
  ["Canada", "CAN"],
  ["Chile", "CHL"],
  ["China", "CHN"],
  ["Colombia", "COL"],
  ["Czech Republic", "CZE"],
  ["Denmark", "DNK"],
  ["Egypt", "EGY"],
  ["Fiji", "FJI"],
  ["Finland", "FIN"],
  ["France", "FRA"],
  ["Germany", "DEU"],
  ["Ghana", "GHA"],
  ["Greece", "GRC"],
  ["Hong Kong", "HKG"],
  ["India", "IND"],
  ["Indonesia", "IDN"],
  ["Iran", "IRN"],
  ["Iraq", "IRQ"],
  ["Ireland", "IRL"],
  ["Israel", "ISR"],
  ["Italy", "ITA"],
  ["Japan", "JPN"],
  ["Jordan", "JOR"],
  ["Kenya", "KEN"],
  ["Korea, South", "KOR"],
  ["Lebanon", "LBN"],
  ["Malaysia", "MYS"],
  ["Mexico", "MEX"],
  ["Myanmar", "MMR"],
  ["Nepal", "NPL"],
  ["Netherlands", "NLD"],
  ["New Zealand", "NZL"],
  ["Nigeria", "NGA"],
  ["Norway", "NOR"],
  ["Pakistan", "PAK"],
  ["Papua New Guinea", "PNG"],
  ["Peru", "PER"],
  ["Philippines", "PHL"],
  ["Poland", "POL"],
  ["Portugal", "PRT"],
  ["Russia", "RUS"],
  ["Samoa", "WSM"],
  ["Saudi Arabia", "SAU"],
  ["Singapore", "SGP"],
  ["South Africa", "ZAF"],
  ["Spain", "ESP"],
  ["Sri Lanka", "LKA"],
  ["Sweden", "SWE"],
  ["Switzerland", "CHE"],
  ["Taiwan", "TWN"],
  ["Thailand", "THA"],
  ["Tonga", "TON"],
  ["Turkey", "TUR"],
  ["Ukraine", "UKR"],
  ["United Arab Emirates", "ARE"],
  ["United Kingdom", "GBR"],
  ["United States", "USA"],
  ["Vietnam", "VNM"],
  ["Zimbabwe", "ZWE"],
].map(([name, code]) => ({ name, code }));

type Report = {
  ref: string;
  ok: boolean;
  message: string;
  fullName: string;
  dob: string;
  passport: string;
  country: string;
  visaType: string;
  expiry: string;
  expiryRaw: string;
  entitlement: string;
  location: string;
  grantDate: string;
  applicant: string;
  description: string;
  conditions: string[];
};

type RecentCheck = {
  key: string;
  name: string;
  passport: string;
  country: string;
  dob: string;
  requestedOn: string;
  report: Report;
};

// ── helpers ──
const pad = (n: number) => n.toString().padStart(2, "0");
const formatAU = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const formatAPI = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// "2027-12-16" or "2027-12-16T..." → "16/12/2027"
const isoToAU = (v?: string | null) => {
  const m = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
};
const val = (v: any) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

const safeParse = (s: any) => {
  try {
    return typeof s === "string" ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};

// The API wraps the vSure response: data.json (parsed) or data.body (string)
const buildReport = (json: any): Report | null => {
  const wrapped = json?.data?.json ?? safeParse(json?.data?.body) ?? json?.data;
  const d = wrapped?.data;
  if (!d) return null;

  const au = d?.visa?.australia || {};
  const doc = d?.document || {};
  const ok = d?.status === "completed" && d?.result?.code === "SUCCESS";
  const typeName = au.type_name
    ? `${au.type_name}${au.class ? ` (${au.class})` : ""}`
    : au.class;

  return {
    ref: val(d.id),
    ok,
    message: val(d?.result?.message),
    fullName: `${doc.given_name ?? ""} ${doc.family_name ?? ""}`.trim() || "—",
    dob: isoToAU(doc.date_of_birth),
    passport: val(doc.identifier),
    country: val(doc.country),
    visaType: val(typeName),
    expiry: isoToAU(au.expiry_date),
    expiryRaw: au.expiry_date || "",
    entitlement: val(au.work_entitlement),
    location: val(au.location),
    grantDate: isoToAU(au.grant_date),
    applicant: val(au.applicant),
    description: val(au.entitlement_description),
    conditions: Array.isArray(au.conditions)
      ? au.conditions
          .map((c: any) =>
            typeof c === "string" ? c : String(c?.description ?? c?.code ?? ""),
          )
          .filter(Boolean)
      : [],
  };
};

export default function VisaCheckScreen({ navigation }: Props) {
  const [givenName, setGivenName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [dob, setDob] = useState<Date | null>(null);
  const [passport, setPassport] = useState("");
  const [country, setCountry] = useState<{ name: string; code: string } | null>(
    null,
  );

  const [showDobPicker, setShowDobPicker] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [recent, setRecent] = useState<RecentCheck[]>([]);

  const visibleCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return q
      ? COUNTRIES.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q),
        )
      : COUNTRIES;
  }, [countrySearch]);

  const missing = {
    given: !givenName.trim(),
    family: !familyName.trim(),
    dob: !dob,
    passport: !passport.trim(),
    country: !country,
  };
  const hasMissing = Object.values(missing).some(Boolean);

  const onChangeDob = (event: any, date?: Date) => {
    if (Platform.OS === "android") setShowDobPicker(false);
    if (event?.type === "dismissed") return;
    if (date) setDob(date);
  };

  const handleVerify = async () => {
    setSubmitted(true);
    if (hasMissing || !dob || !country) return;

    setLoading(true);
    setError(null);
    setReport(null);
    setCountryOpen(false);

    try {
      const token = await getAuthToken();
      if (!token) throw new Error("No authentication token");

      const payload = {
        country: country.code,
        dob: formatAPI(dob),
        family_name: familyName.trim().toUpperCase(),
        given_name: givenName.trim().toUpperCase(),
        passport: passport.trim().toUpperCase(),
      };

      const res = await fetch(VISA_CHECK_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Visa check failed.");
      }

      const r = buildReport(json);
      if (!r) throw new Error("Unexpected response from visa check.");

      setReport(r);
      setRecent((prev) => [
        {
          key: `${r.ref}-${Date.now()}`,
          name: r.fullName,
          passport: r.passport,
          country: r.country,
          dob: r.dob,
          requestedOn: formatAU(new Date()),
          report: r,
        },
        ...prev,
      ]);
    } catch (err: any) {
      setError(err?.message || "Visa check failed.");
    } finally {
      setLoading(false);
    }
  };

  const isExpired =
    !!report?.expiryRaw &&
    new Date(report.expiryRaw).getTime() < new Date().setHours(0, 0, 0, 0);

  const Field = ({
    label,
    value,
    wide,
  }: {
    label: string;
    value: string;
    wide?: boolean;
  }) => (
    <View
      style={[styles.reportField, wide ? { width: "100%" } : { width: "48%" }]}
    >
      <Text style={styles.reportLabel}>{label}</Text>
      <View style={styles.reportValueBox}>
        <Text style={styles.reportValue}>{value}</Text>
      </View>
    </View>
  );

  const err = (flag: boolean) => submitted && flag;

  return (
    <SafeAreaView style={styles.root}>
      <LinearGradient
        colors={[COLORS.heroBg1, COLORS.heroBg2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroInner}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <ArrowLeft size={18} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.heroTitle}>Visa Verification</Text>
            <View style={{ width: 40 }} />
          </View>
          <Text style={styles.heroSubtitle}>
            Submit passport details to verify applicant work rights and visa
            status
          </Text>
        </View>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 15 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* NEW VERIFICATION REQUEST */}
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <UserPlus size={16} color={COLORS.primary} />
              <Text style={styles.cardTitle}>New Verification Request</Text>
            </View>

            <Text style={styles.label}>FIRST / GIVEN NAME</Text>
            <TextInput
              value={givenName}
              onChangeText={setGivenName}
              placeholder="e.g. John"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              style={[styles.input, err(missing.given) && styles.inputError]}
            />
            {err(missing.given) && (
              <Text style={styles.fieldError}>Please fill in this field.</Text>
            )}

            <Text style={styles.label}>LAST / FAMILY NAME</Text>
            <TextInput
              value={familyName}
              onChangeText={setFamilyName}
              placeholder="e.g. Smith"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              style={[styles.input, err(missing.family) && styles.inputError]}
            />
            {err(missing.family) && (
              <Text style={styles.fieldError}>Please fill in this field.</Text>
            )}

            <Text style={styles.label}>DATE OF BIRTH</Text>
            <TouchableOpacity
              style={[
                styles.input,
                styles.rowInput,
                err(missing.dob) && styles.inputError,
              ]}
              activeOpacity={0.8}
              onPress={() => setShowDobPicker(true)}
            >
              <Calendar size={16} color={COLORS.primary} />
              <Text
                style={[styles.inputText, !dob && { color: COLORS.textMuted }]}
              >
                {dob ? formatAU(dob) : "DD/MM/YYYY"}
              </Text>
            </TouchableOpacity>
            {err(missing.dob) && (
              <Text style={styles.fieldError}>Please fill in this field.</Text>
            )}
            {showDobPicker && (
              <View style={styles.pickerWrap}>
                <DateTimePicker
                  value={dob || new Date(1990, 0, 1)}
                  mode="date"
                  textColor="#FFFFFF"
                  maximumDate={new Date()}
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={onChangeDob}
                />
                {Platform.OS === "ios" && (
                  <TouchableOpacity
                    style={styles.pickerDoneBtn}
                    onPress={() => {
                      if (!dob) setDob(new Date(1990, 0, 1));
                      setShowDobPicker(false);
                    }}
                  >
                    <Text style={styles.pickerDoneText}>Done</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <Text style={styles.label}>PASSPORT NUMBER</Text>
            <TextInput
              value={passport}
              onChangeText={setPassport}
              placeholder="e.g. N1234567"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
              style={[styles.input, err(missing.passport) && styles.inputError]}
            />
            {err(missing.passport) && (
              <Text style={styles.fieldError}>Please fill in this field.</Text>
            )}

            <Text style={styles.label}>ISSUING COUNTRY</Text>
            <TouchableOpacity
              style={[
                styles.input,
                styles.rowInput,
                (countryOpen && { borderColor: COLORS.primary }) || undefined,
                err(missing.country) && styles.inputError,
              ]}
              activeOpacity={0.8}
              onPress={() => setCountryOpen((o) => !o)}
            >
              <Text
                style={[
                  styles.inputText,
                  !country && { color: COLORS.textMuted },
                ]}
                numberOfLines={1}
              >
                {country
                  ? `${country.name} (${country.code})`
                  : "Select country..."}
              </Text>
              <ChevronDown size={16} color={COLORS.primary} />
            </TouchableOpacity>
            {err(missing.country) && (
              <Text style={styles.fieldError}>Please fill in this field.</Text>
            )}
            {countryOpen && (
              <View style={styles.dropdown}>
                <View style={styles.dropdownSearch}>
                  <Search size={14} color={COLORS.textMuted} />
                  <TextInput
                    value={countrySearch}
                    onChangeText={setCountrySearch}
                    placeholder="Search country..."
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.dropdownSearchInput}
                  />
                </View>
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 220 }}
                >
                  {visibleCountries.map((c) => {
                    const selected = country?.code === c.code;
                    return (
                      <TouchableOpacity
                        key={c.code}
                        style={styles.option}
                        onPress={() => {
                          setCountry(c);
                          setCountryOpen(false);
                          setCountrySearch("");
                        }}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            selected && {
                              color: COLORS.primary,
                              fontWeight: "700",
                            },
                          ]}
                        >
                          {c.name}
                        </Text>
                        <Text style={styles.optionCode}>{c.code}</Text>
                        {selected && <Check size={15} color={COLORS.primary} />}
                      </TouchableOpacity>
                    );
                  })}
                  {visibleCountries.length === 0 && (
                    <Text style={styles.emptyOption}>No countries found.</Text>
                  )}
                </ScrollView>
              </View>
            )}

            <TouchableOpacity
              style={[styles.verifyBtn, loading && { opacity: 0.7 }]}
              activeOpacity={0.85}
              onPress={handleVerify}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Search size={15} color="#fff" />
                  <Text style={styles.verifyBtnText}>Verify Visa</Text>
                </>
              )}
            </TouchableOpacity>

            {error && (
              <View style={styles.errorBox}>
                <XCircle size={16} color={COLORS.danger} />
                <Text style={styles.errorBoxText}>{error}</Text>
              </View>
            )}
          </View>

          {/* VERIFICATION REPORT */}
          {report && (
            <View style={styles.card}>
              <View style={styles.reportHeader}>
                <View style={styles.cardTitleRow}>
                  <FileText size={16} color={COLORS.primary} />
                  <Text style={styles.cardTitle}>Verification Report</Text>
                </View>
                <View style={styles.refPill}>
                  <Text style={styles.refText} numberOfLines={1}>
                    Ref: {report.ref}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.banner,
                  {
                    backgroundColor: !report.ok
                      ? COLORS.dangerBg
                      : isExpired
                      ? COLORS.warningBg
                      : COLORS.successBg,
                    borderLeftColor: !report.ok
                      ? COLORS.danger
                      : isExpired
                      ? COLORS.warning
                      : COLORS.success,
                  },
                ]}
              >
                {!report.ok ? (
                  <XCircle size={26} color={COLORS.danger} />
                ) : isExpired ? (
                  <AlertTriangle size={26} color={COLORS.warning} />
                ) : (
                  <CheckCircle2 size={26} color={COLORS.success} />
                )}
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.bannerTitle,
                      {
                        color: !report.ok
                          ? COLORS.danger
                          : isExpired
                          ? COLORS.warning
                          : COLORS.success,
                      },
                    ]}
                  >
                    {!report.ok
                      ? "Visa Check Unsuccessful"
                      : isExpired
                      ? "Visa Expired"
                      : report.expiry !== "—"
                      ? "Visa Verified – Expiry Date Available"
                      : "Visa Verified"}
                  </Text>
                  <Text style={styles.bannerSub}>
                    {!report.ok
                      ? report.message
                      : report.expiry !== "—"
                      ? `${isExpired ? "Visa expired on" : "Visa expires on"} ${
                          report.expiry
                        }`
                      : report.message}
                  </Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>APPLICANT DETAILS</Text>
              <View style={styles.reportGrid}>
                <Field label="FULL NAME" value={report.fullName} wide />
                <Field label="DATE OF BIRTH" value={report.dob} />
                <Field label="PASSPORT NUMBER" value={report.passport} />
                <Field label="ISSUING COUNTRY" value={report.country} />
              </View>

              <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
                VISA INFORMATION
              </Text>
              <View style={styles.reportGrid}>
                <Field label="VISA TYPE / CLASS" value={report.visaType} wide />
                <Field label="EXPIRY DATE" value={report.expiry} />
                <Field label="WORK ENTITLEMENT" value={report.entitlement} />
                <Field label="LOCATION" value={report.location} />
                <Field label="GRANT DATE" value={report.grantDate} />
                <Field label="APPLICANT" value={report.applicant} />
                {report.conditions.length > 0 && (
                  <Field
                    label="CONDITIONS"
                    value={report.conditions.join(", ")}
                    wide
                  />
                )}
                <Field
                  label="ENTITLEMENT DESCRIPTION"
                  value={report.description}
                  wide
                />
              </View>
            </View>
          )}

          {/* RECENT VISA CHECKS (this session) */}
          <View style={styles.card}>
            <View style={styles.reportHeader}>
              <Text style={styles.cardTitle}>Recent Visa Checks</Text>
              <View style={styles.refPill}>
                <Text style={styles.refText}>
                  {recent.length} {recent.length === 1 ? "record" : "records"}
                </Text>
              </View>
            </View>

            {recent.length === 0 ? (
              <Text style={styles.recentEmpty}>No visa checks yet.</Text>
            ) : (
              recent.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  style={styles.recentRow}
                  activeOpacity={0.8}
                  onPress={() => setReport(r.report)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recentName} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <View style={styles.recentMetaRow}>
                      <CreditCard size={11} color={COLORS.textMuted} />
                      <Text style={styles.recentMeta}>
                        {r.passport} ({r.country}) · DOB {r.dob}
                      </Text>
                    </View>
                    <Text style={styles.recentMeta}>
                      Requested {r.requestedOn}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: r.report.ok
                          ? COLORS.successBg
                          : COLORS.dangerBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: r.report.ok ? COLORS.success : COLORS.danger },
                      ]}
                    >
                      {r.report.ok ? "Verified" : "Failed"}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },

  hero: {
    paddingBottom: 15,
    alignItems: "center",
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderColor: COLORS.cardBorder,
    zIndex: 10,
    paddingTop: Platform.OS === "ios" ? 5 : 26,
    paddingHorizontal: Platform.OS === "ios" ? 5 : 10,
  },
  heroInner: { width: "100%", paddingHorizontal: 10 },
  heroTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 6,
    textAlign: "center",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingTop: 25,
  },
  backButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },

  label: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  rowInput: { flexDirection: "row", alignItems: "center", gap: 10 },
  inputText: { flex: 1, color: COLORS.text, fontSize: 14 },
  inputError: { borderColor: COLORS.danger },
  fieldError: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 5,
  },

  pickerWrap: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginTop: 10,
    alignItems: "center",
    paddingBottom: Platform.OS === "ios" ? 10 : 0,
  },
  pickerDoneBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginTop: 4,
  },
  pickerDoneText: { color: COLORS.background, fontWeight: "800", fontSize: 13 },

  dropdown: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    marginTop: 6,
    overflow: "hidden",
  },
  dropdownSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  dropdownSearchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 10,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(98,97,97,0.2)",
  },
  optionText: { flex: 1, color: COLORS.textSecondary, fontSize: 13 },
  optionCode: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },
  emptyOption: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 16,
  },

  verifyBtn: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  verifyBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  errorBoxText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: "600",
  },

  // report
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 12,
  },
  refPill: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: "55%",
  },
  refText: { color: COLORS.textSecondary, fontSize: 10.5, fontWeight: "600" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderLeftWidth: 4,
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
  },
  bannerTitle: { fontSize: 14, fontWeight: "800" },
  bannerSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 3 },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    paddingBottom: 8,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  reportGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  reportField: { marginBottom: 12 },
  reportLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  reportValueBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  reportValue: { color: COLORS.text, fontSize: 13, fontWeight: "600" },

  // recent
  recentEmpty: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 18,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  recentName: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  recentMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  recentMeta: { color: COLORS.textMuted, fontSize: 11.5, marginTop: 1 },
  statusPill: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  statusText: { fontSize: 11, fontWeight: "800" },
});
