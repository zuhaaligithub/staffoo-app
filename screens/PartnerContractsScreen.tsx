import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Linking,
  Platform,
} from "react-native";
import {
  ArrowLeft,
  RefreshCw,
  Search,
  FileText,
  FileSignature,
  Hourglass,
  FileCheck,
  X,
} from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";

// ─── Theme: same as the Payment History page ───
const COLORS = {
  primary: "#8CA23C",
  primaryLight: "#A6BE4E",
  background: "#050807",
  surface: "#0F1514",
  surface2: "#1A2438",
  card: "rgba(255,255,255,0.05)",
  cardBorder: "rgba(255,255,255,0.09)",
  text: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.65)",
  textMuted: "rgba(255,255,255,0.38)",
  success: "#22C55E",
  successBg: "rgba(34,197,94,0.12)",
  warning: "#F59E0B",
  warningBg: "rgba(245,158,11,0.12)",
  danger: "#EF4444",
  border: "rgba(255,255,255,0.08)",
};

type Contract = {
  id: number;
  contract_number: string;
  title: string;
  contractor_name?: string | null;
  signature_name?: string | null;
  status: string;
  signed_at?: string | null;
  created_at?: string | null;
  pdf_url?: string | null;
  signed_pdf_url?: string | null;
};

type StatusFilter = "all" | "signed" | "pending";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sept",
  "Oct",
  "Nov",
  "Dec",
];

const formatDate = (s?: string | null) => {
  if (!s) return "-";
  // "2026-10-24 07:10:01" -> make it parseable on every platform
  const d = new Date(String(s).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const isSigned = (c: Contract) => String(c.status).toLowerCase() === "signed";

export default function PartnerContractsScreen({
  navigation,
}: {
  navigation: any;
}) {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const fetchContracts = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const token = await getAuthToken();
      if (!token) {
        setError("Session expired. Please login again.");
        return;
      }
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };

      // plain path first, fall back to /admin on a 404
      let response = await fetch(`${BASE_URL}/contracts`, {
        method: "GET",
        headers,
      });
      if (response.status === 404) {
        response = await fetch(`${BASE_URL}/admin/contracts`, {
          method: "GET",
          headers,
        });
      }
      const json = await response.json();

      const list: Contract[] = Array.isArray(json?.data?.data)
        ? json.data.data
        : Array.isArray(json?.data)
        ? json.data
        : [];

      if (!response.ok || json?.success === false) {
        setContracts([]);
        setError(json?.message || "Failed to load contracts");
        return;
      }
      setContracts(list);
    } catch (err) {
      console.log("CONTRACTS ERROR:", err);
      setContracts([]);
      setError("Failed to load contracts");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchContracts();
  }, [fetchContracts]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchContracts(true);
  };

  const total = contracts.length;
  const signedCount = contracts.filter(isSigned).length;
  const pendingCount = total - signedCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (statusFilter === "signed" && !isSigned(c)) return false;
      if (statusFilter === "pending" && isSigned(c)) return false;
      if (!q) return true;
      return [c.contract_number, c.title, c.contractor_name, c.signature_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [contracts, search, statusFilter]);

  const openPdf = async (c: Contract) => {
    const url = isSigned(c)
      ? c.signed_pdf_url || c.pdf_url
      : c.pdf_url || c.signed_pdf_url;
    if (!url) {
      Alert.alert("No Document", "Contract PDF is not available.");
      return;
    }
    const viewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(
      url,
    )}`;
    try {
      await Linking.openURL(viewUrl);
    } catch {
      Alert.alert("Cannot Open", "Please check your internet connection.");
    }
  };

  const renderContract = (c: Contract) => {
    const signed = isSigned(c);
    const badgeColor = signed ? COLORS.success : COLORS.warning;
    const badgeBg = signed ? COLORS.successBg : COLORS.warningBg;

    return (
      <View key={c.id} style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.contractNo} numberOfLines={1}>
              {c.contract_number}
            </Text>
            <Text style={styles.contractTitle} numberOfLines={2}>
              {c.title}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
            <View style={[styles.statusDot, { backgroundColor: badgeColor }]} />
            <Text style={[styles.statusText, { color: badgeColor }]}>
              {signed ? "Signed" : "Pending Signature"}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailsRow}>
          <View style={{ flex: 1.4 }}>
            <Text style={styles.detailLabel}>Partner</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {c.contractor_name || "-"}
            </Text>
            {signed && !!c.signature_name && (
              <Text style={styles.signedBy} numberOfLines={1}>
                Signed by: {c.signature_name}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>
              {signed ? "Signed" : "Created"}
            </Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {formatDate(signed ? c.signed_at || c.created_at : c.created_at)}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.75}
          style={[
            styles.pdfBtn,
            signed ? styles.pdfBtnSigned : styles.pdfBtnPlain,
          ]}
          onPress={() => openPdf(c)}
        >
          {signed ? (
            <FileCheck size={15} color="#fff" />
          ) : (
            <FileText size={15} color={COLORS.primary} />
          )}
          <Text
            style={signed ? styles.pdfBtnSignedText : styles.pdfBtnPlainText}
          >
            {signed ? "View Signed PDF" : "View Contract PDF"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const FILTERS: { key: StatusFilter; label: string }[] = [
    { key: "all", label: "All Statuses" },
    { key: "signed", label: "Signed" },
    { key: "pending", label: "Pending Signature" },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => navigation.goBack()}
        >
          <ArrowLeft size={20} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Partner Contracts</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            Partner and contractor agreements
          </Text>
        </View>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            setRefreshing(true);
            fetchContracts(true);
          }}
          disabled={refreshing || loading}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.primaryLight} />
          ) : (
            <RefreshCw size={18} color={COLORS.primaryLight} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View
              style={[
                styles.statIcon,
                { backgroundColor: "rgba(166,190,78,0.14)" },
              ]}
            >
              <FileText size={16} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.statValue}>{total}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>
              Total Contracts
            </Text>
          </View>
          <View style={styles.statCard}>
            <View
              style={[styles.statIcon, { backgroundColor: COLORS.successBg }]}
            >
              <FileSignature size={16} color={COLORS.success} />
            </View>
            <Text style={styles.statValue}>{signedCount}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>
              Signed Contracts
            </Text>
          </View>
          <View style={styles.statCard}>
            <View
              style={[styles.statIcon, { backgroundColor: COLORS.warningBg }]}
            >
              <Hourglass size={16} color={COLORS.warning} />
            </View>
            <Text style={styles.statValue}>{pendingCount}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>
              Pending Signatures
            </Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search contract #, title, partner..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {!!search && (
            <TouchableOpacity
              onPress={() => setSearch("")}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {/* Status filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                activeOpacity={0.85}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setStatusFilter(f.key)}
              >
                <Text
                  style={[styles.filterText, active && styles.filterTextActive]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Body */}
        {loading ? (
          <View style={styles.emptyContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={[styles.emptyText, { marginTop: 16 }]}>
              Loading contracts…
            </Text>
          </View>
        ) : error ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: COLORS.danger }]}>
              {error}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => fetchContracts()}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📄</Text>
            <Text style={styles.emptyTitle}>No contracts found</Text>
          </View>
        ) : (
          filtered.map(renderContract)
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "ios" ? 54 : 40,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surface2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    letterSpacing: 0.3,
  },
  headerSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  listContent: { paddingHorizontal: 16, paddingBottom: 32, paddingTop: 4 },

  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  statValue: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  statLabel: { color: COLORS.textMuted, fontSize: 10.5, marginTop: 2 },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 13,
    paddingHorizontal: 10,
  },
  filterRow: { gap: 8, paddingVertical: 12 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  filterTextActive: { color: "#fff" },

  // card (same family as Payment History)
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  contractNo: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.primaryLight,
    letterSpacing: 0.2,
  },
  contractTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: "700" },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 16 },
  detailsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  detailLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  detailValue: { fontSize: 13, color: COLORS.text, fontWeight: "600" },
  signedBy: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  pdfBtnSigned: { backgroundColor: COLORS.primary },
  pdfBtnSignedText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  pdfBtnPlain: { backgroundColor: "transparent" },
  pdfBtnPlainText: { color: COLORS.primary, fontSize: 13, fontWeight: "700" },

  emptyContainer: { alignItems: "center", paddingTop: 70 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: "center" },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 13 },
});
