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
  Clock,
  PenLine,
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

const STATUS_META: Record<
  string,
  { label: string; bg: string; fg: string; icon: React.ReactNode }
> = {
  pending_signature: {
    label: "Pending Your Signature",
    bg: "rgba(251,191,36,0.16)",
    fg: "#FBBF24",
    icon: <PenLine size={14} color="#FBBF24" />,
  },
  awaiting_countersignature: {
    label: "Awaiting Countersignature",
    bg: "rgba(101,144,217,0.20)",
    fg: "#7FA6F0",
    icon: <Clock size={14} color="#7FA6F0" />,
  },
  fully_executed: {
    label: "Fully Executed",
    bg: "rgba(74,222,128,0.15)",
    fg: "#4ADE80",
    icon: <CheckCircle2 size={14} color="#4ADE80" />,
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
      if (res.status === 404) {
        res = await fetch(`${BASE_URL}/${qs}`, init);
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.message || "Failed to load employment agreement.",
        );
      }

      const list = Array.isArray(json?.data?.data)
        ? json.data.data
        : Array.isArray(json?.data)
        ? json.data
        : [];

      // Same user_id → keep only the latest agreement
      const latestOnly = list
        .filter((a: Agreement) => Number(a.user_id) === Number(uid))
        .sort(
          (a: Agreement, b: Agreement) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        )
        .slice(0, 1);

      setAgreements(latestOnly);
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
      icon: null,
    };

    const pdf = storageUrl(a.signed_pdf_path || a.pdf_path);

    const details = [
      humanize(a.employment_type),
      a.classification_level != null ? `Level ${a.classification_level}` : null,
      a.commencement_date ? `Starts ${fmtDate(a.commencement_date)}` : null,
    ].filter(Boolean);

    return (
      <View key={a.id} style={styles.agreementCard}>
        {/* Header */}

        {/* Header: Agreement details + Status */}
        <View style={styles.cardHeader}>
          <View style={styles.cardIcon}>
            <FileCheck size={16} color={COLORS.primaryLight} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.agrNo} numberOfLines={1}>
              {a.agreement_number}
            </Text>
            <Text style={styles.createdAt}>Issued {fmtDate(a.created_at)}</Text>
          </View>

          <View
            style={[
              styles.badge,
              { backgroundColor: meta.bg, marginBottom: 0, marginLeft: 2 },
            ]}
          >
            {/* {meta.icon} */}
            <Text style={[styles.badgeText, { color: meta.fg }]}>
              {meta.label}
            </Text>
          </View>
        </View>

        {/* Meta chips */}
        {details.length > 0 && (
          <View style={styles.metaRow}>
            {details.map((d) => (
              <View key={d} style={styles.metaChip}>
                <Text style={styles.metaChipText}>{d}</Text>
              </View>
            ))}
          </View>
        )}

        {/* PDF button */}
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

        {/* Statutory attachments */}
        {(a.fwis_attached || a.ceis_attached) && (
          <View style={styles.attachmentsSection}>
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
          </View>
        )}

        {/* Status helper text */}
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
        {/* Hero */}
        <View style={styles.hero}>
          <LinearGradient
            colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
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
        </View>

        <View style={styles.content}>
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
              <Text style={styles.emptyTitle}>No Employment Agreement Yet</Text>
              <Text style={styles.emptyText}>
                Once Staffoo sends your agreement you'll receive an email with a
                link to review and sign it. It will also appear here.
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
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  hero: {
    marginHorizontal: 12,
    marginTop: 25,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
  },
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
  heroTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
  },
  content: {
    paddingHorizontal: 12,
    marginTop: 20,
  },

  // Agreement card
  agreementCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 22,
    padding: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 7,
  },
  cardIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(8,127,114,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  agrNo: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
  },
  createdAt: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },

  // Status
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 6,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: "700",
  },

  // Meta chips
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  metaChip: {
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  metaChipText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: "600",
  },

  // PDF button
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0B4A43",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 7,
    alignSelf: "flex-start",
  },
  pdfBtnText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
  },

  // Attachments
  attachmentsSection: {
    marginTop: 20,
  },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: 5,
  },
  attachRow: {
    flexDirection: "column",
    gap: 10,
  },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  attachText: {
    color: COLORS.text,
    fontSize: 10.5,
    fontWeight: "400",
    flex: 1,
  },

  // Helper texts
  signedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
  },
  signedText: {
    color: "#4ADE80",
    fontSize: 12.5,
    fontWeight: "700",
    flex: 1,
  },
  hint: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    marginTop: 7,
    lineHeight: 15,
  },

  // Empty / error
  emptyCard: {
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 22,
    padding: 28,
    gap: 12,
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
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  retryText: {
    color: COLORS.primaryLight,
    fontWeight: "700",
  },
});
