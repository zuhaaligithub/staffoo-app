import React, { useCallback, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from "react-native";
import {
  ArrowLeft,
  FileCheck,
  FileText,
  CheckCircle2,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { BASE_URL, getAuthToken } from "../services/authApi";

const FILE_BASE_URL = `${String(BASE_URL).replace(/\/api\/?$/, "")}/storage`;
const FWIS_URL = `${FILE_BASE_URL}/statutory/fwis.pdf`;
const CEIS_URL = `${FILE_BASE_URL}/statutory/ceis.pdf`;

const COLORS = {
  background: "#050807",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryBorder: "rgba(8,127,114,0.40)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  danger: "#F87171",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type Agreement = {
  id: number;
  user_id: number;
  agreement_number: string;
  status: string;
  employment_type?: string | null;
  classification_level?: number | string | null;
  commencement_date?: string | null;
  pdf_path?: string | null;
  signed_pdf_path?: string | null;
  fwis_attached?: boolean;
  ceis_attached?: boolean;
  employee_signed_at?: string | null;
  employer_signed_at?: string | null;
  created_at: string;
};

const MONTHS = [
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
];
const fmtDate = (iso?: string | null) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
const humanize = (s?: string | null) =>
  String(s || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const statusKey = (a: Agreement): string => {
  const st = String(a.status || "").toLowerCase();
  if (st === "fully_executed" || a.employer_signed_at) return "fully_executed";
  if (st.includes("counter") || (a.employee_signed_at && !a.employer_signed_at))
    return "awaiting_countersignature";
  if (st === "pending_signature" || st === "" || st === "pending")
    return "pending_signature";
  return st;
};

const STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  pending_signature: {
    label: "Pending Your Signature",
    bg: "rgba(251,191,36,0.16)",
    fg: "#FBBF24",
  },
  awaiting_countersignature: {
    label: "Awaiting Countersignature",
    bg: "rgba(101,144,217,0.20)",
    fg: "#7FA6F0",
  },
  fully_executed: {
    label: "Fully Executed",
    bg: "rgba(74,222,128,0.15)",
    fg: "#4ADE80",
  },
};

const storageUrl = (path?: string | null) => {
  if (!path) return null;
  return /^https?:\/\//i.test(path)
    ? path
    : `${FILE_BASE_URL}/${String(path).replace(/^\/+/, "")}`;
};

const openUrl = (url: string | null) => {
  if (!url) {
    Alert.alert("PDF", "No PDF available.");
    return;
  }
  Linking.openURL(url).catch(() =>
    Alert.alert("Error", "Could not open this file."),
  );
};

export default function MyEmploymentAgreementScreen({
  navigation,
}: {
  navigation: any;
}) {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAgreements = useCallback(async () => {
    try {
      setError(null);
      const uid = await AsyncStorage.getItem("@user_id");
      if (!uid)
        throw new Error("Could not find your account. Please log in again.");
      const token = await getAuthToken();
      const init = {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      };
      const qs = `employment-agreements?user_id=${encodeURIComponent(uid)}`;
      let res = await fetch(`${BASE_URL}/admin/${qs}`, init);
      if (res.status === 404) res = await fetch(`${BASE_URL}/${qs}`, init);
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.message || "Failed to load employment agreement.",
        );
      }
      // Paginated response: { success, data: { data: [...] } }
      const list = Array.isArray(json?.data?.data)
        ? json.data.data
        : Array.isArray(json?.data)
        ? json.data
        : [];
      setAgreements(
        list
          .filter((a: Agreement) => Number(a.user_id) === Number(uid))
          .sort(
            (a: Agreement, b: Agreement) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime(),
          ),
      );
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchAgreements();
    }, [fetchAgreements]),
  );

  const renderAgreement = (a: Agreement) => {
    const key = statusKey(a);
    const meta = STATUS_META[key] || {
      label: humanize(key),
      bg: "rgba(255,255,255,0.10)",
      fg: COLORS.textSecondary,
    };
    const pdf = storageUrl(a.signed_pdf_path || a.pdf_path);
    const sub = [
      humanize(a.employment_type),
      a.classification_level != null ? `Level ${a.classification_level}` : null,
      a.commencement_date ? `Commencing ${fmtDate(a.commencement_date)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <View key={a.id} style={{ marginBottom: 22 }}>
        <View style={styles.card}>
          <View style={styles.cardIcon}>
            <FileCheck size={24} color={COLORS.primaryLight} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.agrNo} numberOfLines={1}>
              {a.agreement_number}
            </Text>
            {!!sub && <Text style={styles.sub}>{sub}</Text>}
          </View>
          <View style={[styles.badge, { backgroundColor: meta.bg }]}>
            <Text style={[styles.badgeText, { color: meta.fg }]}>
              {meta.label}
            </Text>
          </View>
        </View>

        {!!pdf && (
          <TouchableOpacity
            style={styles.pdfBtn}
            onPress={() => openUrl(pdf)}
            activeOpacity={0.85}
          >
            <FileText size={18} color={COLORS.text} />
            <Text style={styles.pdfBtnText}>View Agreement PDF</Text>
          </TouchableOpacity>
        )}

        {(a.fwis_attached || a.ceis_attached) && (
          <>
            <Text style={styles.sectionLabel}>STATUTORY ATTACHMENTS</Text>
            <View style={styles.attachRow}>
              {a.fwis_attached && (
                <TouchableOpacity
                  style={styles.attachBtn}
                  onPress={() => openUrl(FWIS_URL)}
                  activeOpacity={0.85}
                >
                  <FileText size={16} color={COLORS.danger} />
                  <Text style={styles.attachText}>
                    Fair Work Information Statement
                  </Text>
                </TouchableOpacity>
              )}
              {a.ceis_attached && (
                <TouchableOpacity
                  style={styles.attachBtn}
                  onPress={() => openUrl(CEIS_URL)}
                  activeOpacity={0.85}
                >
                  <FileText size={16} color={COLORS.danger} />
                  <Text style={styles.attachText}>
                    Casual Employment Information Statement
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}

        {key === "fully_executed" && (
          <View style={styles.signedRow}>
            <CheckCircle2 size={18} color="#4ADE80" />
            <Text style={styles.signedText}>
              Signed by both parties — emailed to employee and admin.
            </Text>
          </View>
        )}
        {key === "pending_signature" && (
          <Text style={styles.hint}>
            Check your email for the link to review and sign this agreement.
          </Text>
        )}
        {key === "awaiting_countersignature" && (
          <Text style={styles.hint}>
            You've signed. Staffoo will countersign shortly and you'll get the
            final copy by email.
          </Text>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAgreements();
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <LinearGradient
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.heroTitle} numberOfLines={1}>
              Employment Agreement
            </Text>
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: 12, marginTop: 20 }}>
          {loading ? (
            <ActivityIndicator
              size="large"
              color={COLORS.primaryLight}
              style={{ marginTop: 60 }}
            />
          ) : error ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Couldn't load agreement</Text>
              <Text style={styles.emptyText}>{error}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  setLoading(true);
                  fetchAgreements();
                }}
              >
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : agreements.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.cardIcon}>
                <FileCheck size={26} color={COLORS.primaryLight} />
              </View>
              <Text style={styles.emptyTitle}>
                No Employment Agreement Sent Yet
              </Text>
              <Text style={styles.emptyText}>
                You don't have an employment agreement on file yet — once
                Staffoo sends it, you'll get an email with a link to review and
                sign it, and it'll also show up here.
              </Text>
            </View>
          ) : (
            agreements.map(renderAgreement)
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  hero: {
    marginHorizontal: 12,
    marginTop: 25,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTop: { flexDirection: "row", alignItems: "center" },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  heroTitle: { flex: 1, color: COLORS.text, fontSize: 20, fontWeight: "800" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 20,
    padding: 16,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(8,127,114,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  agrNo: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  sub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 3 },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    backgroundColor: "#151A1F",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 14,
  },
  pdfBtnText: { color: COLORS.text, fontWeight: "700", fontSize: 14 },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 8,
  },
  attachRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  attachText: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  signedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
  },
  signedText: { color: "#4ADE80", fontSize: 13.5, fontWeight: "700", flex: 1 },
  hint: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 14,
    lineHeight: 19,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 20,
    padding: 24,
    gap: 10,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  retryBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  retryText: { color: COLORS.primaryLight, fontWeight: "700" },
});
