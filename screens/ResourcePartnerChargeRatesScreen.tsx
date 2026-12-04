import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Image,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  Check,
  Eye,
  Clock,
  PenTool,
  CheckCircle2,
  X,
  FolderOpen,
  FileText,
  ArrowRight,
  Info,
} from "lucide-react-native";
import GradientBox from "./GradientBox";
import { BASE_URL, getAuthToken } from "../services/authApi";
import BottomTab from "./BottomTab";

type Props = { navigation: any };

type Status = "approved" | "rejected";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryBorder: "rgba(8,127,114,0.40)",
  primaryGlow: "rgba(8,127,114,0.16)",
  lime: "#A6BE4E",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  successBg: "rgba(52,200,138,0.12)",
  danger: "#E5534B",
  dangerLight: "#F87171",
  dangerBg: "rgba(229,83,75,0.12)",
  dangerBorder: "rgba(229,83,75,0.40)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

const STATE_NAMES: Record<string, string> = {
  NSW: "New South Wales",
  VIC: "Victoria",
  QLD: "Queensland",
  SA: "South Australia",
  WA: "Western Australia",
  TAS: "Tasmania",
  ACT: "Australian Capital Territory",
  NT: "Northern Territory",
};
const stateName = (s: any) =>
  STATE_NAMES[String(s ?? "").toUpperCase()] || String(s ?? "—");

const SLOTS: { label: string; key: string }[] = [
  { label: "Mon–Fri Day", key: "mon_to_fri_day" },
  { label: "Mon–Fri Night", key: "mon_to_fri_night" },
  { label: "Saturday", key: "sat_day" },
  { label: "Sunday", key: "sun_day" },
  { label: "Public Holiday", key: "pub_holi_day" },
];

const money = (v: any) => {
  const n = Number(v);
  return isNaN(n) ? "—" : `$${n.toFixed(2)}`;
};

// "2026-08-24 16:56:44" → "24/08/2026"
const fmtDate = (v: any) => {
  const m = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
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
  "Sept",
  "Oct",
  "Nov",
  "Dec",
];
// "2026-09-23 10:00:00" → "23 Sept 2026"
const fmtLong = (v: any) => {
  const m = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "—";
};
// "2026-09-21 18:03:00" → "21 Sept 2026, 06:03 pm"
const fmtStamp = (v: any) => {
  const m = String(v ?? "").match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/,
  );
  if (!m) return "—";
  let h = Number(m[4]);
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}, ${String(
    h,
  ).padStart(2, "0")}:${m[5]} ${ap}`;
};
// signature_image may be a data URI, an absolute URL, or raw base64
const signatureUri = (v: any): string | null => {
  const str = String(v ?? "").trim();
  if (!str) return null;
  if (/^(data:|https?:)/i.test(str)) return str;
  if (str.length > 200 && /^[A-Za-z0-9+/=\s]+$/.test(str))
    return `data:image/png;base64,${str.replace(/\s/g, "")}`;
  return null;
};

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
};

type PartnerGroup = {
  key: string;
  name: string;
  email: string;
  requests: any[];
};

export default function ResourcePartnerChargeRatesScreen({
  navigation,
}: Props) {
  const [tab, setTab] = useState<Status>("approved");
  const [data, setData] = useState<Record<Status, any[] | null>>({
    approved: null,
    rejected: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [openGroup, setOpenGroup] = useState<PartnerGroup | null>(null);
  const [reviewReq, setReviewReq] = useState<any | null>(null);
  const [sigFailed, setSigFailed] = useState(false);

  const load = useCallback(async (status: Status, isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error("No authentication token");
      const res = await fetch(
        `${BASE_URL}/charge-rate-requests?status=${status}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        },
      );
      const json = await res.json();
      if (!res.ok || json?.success === false) {
        throw new Error(
          json?.message || "Failed to load charge rate requests.",
        );
      }
      setData((prev) => ({
        ...prev,
        [status]: Array.isArray(json?.data) ? json.data : [],
      }));
    } catch (e: any) {
      setError(e?.message || "Failed to load charge rate requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // fetch when a tab is opened for the first time
  useEffect(() => {
    if (data[tab] === null) load(tab);
    else setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  // group requests by resource partner (first-seen order)
  const groups = useMemo<PartnerGroup[]>(() => {
    const rows = data[tab] || [];
    const map = new Map<string, PartnerGroup>();
    rows.forEach((r) => {
      const key = String(r.user_id ?? r.contractor_email ?? r.contractor_name);
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          name: String(r.contractor_name || "Unknown"),
          email: String(r.contractor_email || ""),
          requests: [],
        };
        map.set(key, g);
      }
      g.requests.push(r);
    });
    return Array.from(map.values());
  }, [data, tab]);

  const isApproved = tab === "approved";
  const accent = isApproved ? COLORS.primary : COLORS.danger;
  const accentLight = isApproved ? COLORS.primaryLight : COLORS.dangerLight;
  const accentBg = isApproved ? COLORS.primaryGlow : COLORS.dangerBg;
  const accentBorder = isApproved ? COLORS.primaryBorder : COLORS.dangerBorder;

  const closeModal = () => {
    setOpenGroup(null);
    setReviewReq(null);
  };

  const current = data[tab];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(tab, true)}
            tintColor={COLORS.primaryLight}
          />
        }
      >
        <GradientBox
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
            >
              <ChevronLeft size={20} color={COLORS.text} strokeWidth={2.5} />
            </TouchableOpacity>
            <View style={styles.eyebrowRow}>
              <View style={styles.dot} />
              <Text style={styles.eyebrow}>CONFIGURATION</Text>
            </View>
          </View>
          <Text style={styles.heroTitle}>Resource Partner Charge Rates</Text>
          <Text style={styles.heroSub}>
            View Resource Partner charge rates. Approve or reject rate
            adjustment requests below.
          </Text>
        </GradientBox>

        {/* Tabs */}
        <View style={styles.tabs}>
          {(["approved", "rejected"] as Status[]).map((t) => {
            const active = tab === t;
            const Icon = t === "approved" ? Check : X;
            return (
              <TouchableOpacity
                key={t}
                activeOpacity={0.85}
                style={[styles.tab, active && styles.tabActive]}
                onPress={() => setTab(t)}
              >
                <Icon
                  size={15}
                  color={
                    active
                      ? t === "approved"
                        ? COLORS.success
                        : COLORS.dangerLight
                      : COLORS.textMuted
                  }
                  strokeWidth={2.6}
                />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t === "approved" ? "Approved" : "Rejected"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading && current === null ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color={COLORS.primaryLight} />
            <Text style={styles.stateTitle}>Loading requests…</Text>
          </View>
        ) : error && current === null ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.dangerLight} />
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => load(tab)}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.stateTitle}>No {tab} requests found</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {groups.map((g) => (
              <TouchableOpacity
                key={g.key}
                activeOpacity={0.85}
                style={styles.folderWrap}
                onPress={() => setOpenGroup(g)}
              >
                <View style={[styles.folderTab, { backgroundColor: accent }]}>
                  <FolderOpen size={11} color="#fff" />
                  <Text style={styles.folderTabText} numberOfLines={1}>
                    {g.name.split(" ")[0]}
                  </Text>
                </View>
                <View
                  style={[
                    styles.folderCard,
                    { borderColor: accentBorder, backgroundColor: accentBg },
                  ]}
                >
                  <View style={styles.partnerRow}>
                    <View style={[styles.avatar, { backgroundColor: accent }]}>
                      <Text style={styles.avatarText}>
                        {initialsOf(g.name)}
                      </Text>
                    </View>
                    <Text style={styles.partnerName} numberOfLines={2}>
                      {g.name}
                    </Text>
                  </View>
                  <View style={styles.divider} />
                  <View style={styles.countRow}>
                    <View
                      style={[styles.countPill, { borderColor: accentBorder }]}
                    >
                      <Text
                        style={[styles.countPillText, { color: accentLight }]}
                      >
                        {g.requests.length}
                      </Text>
                    </View>
                    <View style={styles.docCount}>
                      <FileText size={13} color={accentLight} />
                      <Text
                        style={[styles.countPillText, { color: accentLight }]}
                      >
                        {g.requests.length}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.openRow}>
                    <ArrowRight size={13} color={COLORS.textSecondary} />
                    <Text style={styles.openText}>Click to open</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {/* ───────── PARTNER REQUESTS MODAL ───────── */}
      <Modal
        visible={!!openGroup}
        animationType="slide"
        transparent
        onRequestClose={() => (reviewReq ? setReviewReq(null) : closeModal())}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalHeader}
            >
              <View style={styles.headerAvatar}>
                <Text style={styles.avatarText}>
                  {initialsOf(openGroup?.name || "")}
                </Text>
              </View>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {openGroup?.name}
              </Text>
              <TouchableOpacity style={styles.modalClose} onPress={closeModal}>
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 14, paddingBottom: 20 }}
              showsVerticalScrollIndicator={false}
            >
              {openGroup?.requests.map((r) => {
                const isOk = String(r.status).toLowerCase() === "approved";
                return (
                  <View
                    key={r.id}
                    style={[styles.reqCard, { borderLeftColor: accent }]}
                  >
                    <View style={styles.reqTop}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.reqTitle}>
                          {r.title || `${stateName(r.state)} My Charge Rates`}
                        </Text>
                        <Text style={styles.reqState}>
                          {stateName(r.state)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.eyeBtn}
                        onPress={() => {
                          setSigFailed(false);
                          setReviewReq(r);
                        }}
                      >
                        <Eye size={17} color={COLORS.text} />
                      </TouchableOpacity>
                    </View>

                    <View style={styles.reqBottom}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.reqLabel}>
                          {isOk ? "APPROVED DATE" : "REJECTED DATE"}
                        </Text>
                        <Text style={styles.reqDate}>
                          {fmtLong(r.reviewed_at)}
                        </Text>
                        <Text style={styles.reqSub}>
                          Sub: {fmtLong(r.created_at)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: isOk
                              ? COLORS.successBg
                              : COLORS.dangerBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color: isOk ? COLORS.success : COLORS.dangerLight,
                            },
                          ]}
                        >
                          {isOk ? "Approved" : "Rejected"}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Text style={styles.footerCount}>
                {openGroup?.requests.length} request
                {openGroup?.requests.length === 1 ? "" : "s"} total
              </Text>
              <TouchableOpacity style={styles.closeBtn} onPress={closeModal}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>

            {/* ───────── REVIEW RATE REQUEST (nested so iOS can present it) ───────── */}
            <Modal
              visible={!!reviewReq}
              animationType="slide"
              transparent
              onRequestClose={() => setReviewReq(null)}
            >
              <View style={styles.modalBackdrop}>
                <View style={[styles.modalSheet, { height: "94%" }]}>
                  <GradientBox
                    colors={[COLORS.heroBg1, COLORS.heroBg2]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.modalHeader}
                  >
                    <FileText size={18} color={COLORS.text} />
                    <Text style={styles.modalTitle}>Review Rate Request</Text>
                    <TouchableOpacity
                      style={styles.modalClose}
                      onPress={() => setReviewReq(null)}
                    >
                      <X size={16} color={COLORS.text} />
                    </TouchableOpacity>
                  </GradientBox>

                  {reviewReq && (
                    <ScrollView
                      style={{ flex: 1 }}
                      contentContainerStyle={{ padding: 14, paddingBottom: 24 }}
                      showsVerticalScrollIndicator={false}
                    >
                      {/* Rate title */}
                      <View style={styles.section}>
                        <Text style={styles.fieldLabel}>RATE TITLE</Text>
                        <Text style={styles.fieldValue}>
                          {reviewReq.title ||
                            `${stateName(
                              reviewReq.state,
                            )} My Charge Rates`}{" "}
                          ( {stateName(reviewReq.state)} )
                        </Text>
                      </View>

                      {/* Review note */}
                      {!!reviewReq.review_note && (
                        <View style={styles.section}>
                          <View style={styles.sectionTitleRow}>
                            <FileText size={14} color={COLORS.primaryLight} />
                            <Text style={styles.sectionTitleSm}>
                              REVIEW NOTE
                            </Text>
                          </View>
                          <Text style={styles.noteText}>
                            {reviewReq.review_note}
                          </Text>
                        </View>
                      )}

                      {/* Rates */}
                      <View style={styles.section}>
                        <View
                          style={[
                            styles.sectionTitleRow,
                            styles.sectionTitleBorder,
                          ]}
                        >
                          <View style={styles.sectionIcon}>
                            <Clock size={13} color="#fff" />
                          </View>
                          <Text style={styles.sectionTitle}>
                            Resource Partner Rates
                          </Text>
                        </View>

                        <View style={styles.rateHeadRow}>
                          <Text style={[styles.rateHead, { flex: 1 }]}>
                            TIME SLOT
                          </Text>
                          <Text style={[styles.rateHead, styles.rateCol]}>
                            METRO ($)
                          </Text>
                          <Text style={[styles.rateHead, styles.rateCol]}>
                            REGIONAL ($)
                          </Text>
                        </View>
                        {SLOTS.map((sl) => (
                          <View key={sl.key} style={styles.rateRow}>
                            <Text style={styles.slotLabel}>{sl.label}</Text>
                            <Text style={[styles.rateMetro, styles.rateCol]}>
                              {money(reviewReq[`def_metro_${sl.key}_rate`])}
                            </Text>
                            <Text style={[styles.rateReg, styles.rateCol]}>
                              {money(reviewReq[`def_reg_${sl.key}_rate`])}
                            </Text>
                          </View>
                        ))}
                        {Number(reviewReq.ot_base_rate) > 0 && (
                          <View style={styles.rateRow}>
                            <Text style={styles.slotLabel}>Base Rate</Text>
                            <Text
                              style={[
                                styles.rateMetro,
                                { width: 172, textAlign: "right" },
                              ]}
                            >
                              {money(reviewReq.ot_base_rate)}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Acknowledgement & signature */}
                      <View style={styles.section}>
                        <View
                          style={[
                            styles.sectionTitleRow,
                            styles.sectionTitleBorder,
                          ]}
                        >
                          <PenTool size={16} color={COLORS.primaryLight} />
                          <Text style={[styles.sectionTitle, { flex: 1 }]}>
                            Resource Partner Acknowledgement & Digital Signature
                          </Text>
                        </View>

                        {reviewReq.signature_name ||
                        reviewReq.signature_image ? (
                          <>
                            <View style={styles.signedBadge}>
                              <CheckCircle2 size={14} color={COLORS.success} />
                              <Text style={styles.signedBadgeText}>
                                Pre-Acknowledged & Signed
                              </Text>
                            </View>

                            <Text
                              style={[styles.fieldLabel, { marginTop: 14 }]}
                            >
                              SIGNATORY LEGAL NAME
                            </Text>
                            <Text style={styles.fieldValue}>
                              {reviewReq.signature_name ||
                                reviewReq.contractor_name ||
                                "—"}
                            </Text>

                            <Text
                              style={[styles.fieldLabel, { marginTop: 12 }]}
                            >
                              AGREEMENT & TERMS STATUS
                            </Text>
                            <View style={styles.agreeRow}>
                              <Check size={15} color={COLORS.success} />
                              <Text style={styles.agreeText}>
                                Acknowledged proposed rates and agreed to
                                Resource Partner Terms & Conditions upon request
                                submission.
                              </Text>
                            </View>

                            <Text
                              style={[styles.fieldLabel, { marginTop: 12 }]}
                            >
                              TIMESTAMP
                            </Text>
                            <Text style={styles.agreeText}>
                              {fmtStamp(reviewReq.signed_at)}
                            </Text>

                            <Text
                              style={[styles.fieldLabel, { marginTop: 14 }]}
                            >
                              DIGITAL SIGNATURE
                            </Text>
                            <View style={styles.sigBox}>
                              {signatureUri(reviewReq.signature_image) &&
                              !sigFailed ? (
                                <Image
                                  source={{
                                    uri: signatureUri(
                                      reviewReq.signature_image,
                                    ) as string,
                                  }}
                                  style={styles.sigImage}
                                  resizeMode="contain"
                                  onError={() => setSigFailed(true)}
                                />
                              ) : (
                                <Text style={styles.sigText}>
                                  {reviewReq.signature_name || "—"}
                                </Text>
                              )}
                            </View>
                          </>
                        ) : (
                          <Text style={styles.agreeText}>
                            No acknowledgement or signature was recorded for
                            this request.
                          </Text>
                        )}
                      </View>
                    </ScrollView>
                  )}

                  <View style={styles.modalFooter}>
                    <TouchableOpacity
                      style={styles.closeBtn}
                      onPress={() => setReviewReq(null)}
                    >
                      <Text style={styles.closeBtnText}>Close</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </Modal>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: {
    padding: 12,
    paddingBottom: 90,
    paddingTop: Platform.OS === "android" ? 20 : 8,
  },

  hero: {
    borderRadius: 24,
    padding: 14,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  topRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  eyebrowRow: { flexDirection: "row", alignItems: "center" },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 6,
  },
  eyebrow: {
    color: COLORS.lime,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },

  tabs: {
    flexDirection: "row",
    alignSelf: "flex-start",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabActive: { backgroundColor: "rgba(255,255,255,0.1)" },
  tabText: { color: COLORS.textMuted, fontSize: 13, fontWeight: "700" },
  tabTextActive: { color: COLORS.text },

  stateCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 8,
  },
  stateTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  stateText: { color: COLORS.textSecondary, fontSize: 12, textAlign: "center" },
  retryBtn: {
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
    marginTop: 4,
  },
  retryText: { color: COLORS.primaryLight, fontWeight: "800", fontSize: 13 },

  // folder cards (2 per row)
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  folderWrap: { width: "48.5%", marginBottom: 14 },
  folderTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    maxWidth: "70%",
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  folderTabText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
    flexShrink: 1,
  },
  folderCard: {
    borderWidth: 1,
    borderTopLeftRadius: 0,
    borderRadius: 16,
    padding: 12,
  },
  partnerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  partnerName: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: "800" },
  divider: {
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginVertical: 10,
  },
  countRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  countPill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  countPillText: { fontSize: 12, fontWeight: "800" },
  docCount: { flexDirection: "row", alignItems: "center", gap: 4 },
  openRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  openText: { color: COLORS.textSecondary, fontSize: 11.5, fontWeight: "600" },

  // modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    height: "88%",
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  modalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { flex: 1, color: COLORS.text, fontSize: 17, fontWeight: "800" },

  reqCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  reqTop: { flexDirection: "row", alignItems: "flex-start" },
  reqTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  reqState: { color: COLORS.textMuted, fontSize: 12.5, marginTop: 2 },
  eyeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  reqBottom: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  reqLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  reqDate: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 3,
  },
  reqSub: { color: COLORS.textMuted, fontSize: 11.5, marginTop: 1 },
  statusPill: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  statusText: { fontSize: 11.5, fontWeight: "800" },

  modalFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  footerCount: { color: COLORS.textMuted, fontSize: 13 },
  closeBtn: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 28,
    alignItems: "center",
  },
  closeBtnText: { color: COLORS.text, fontWeight: "800", fontSize: 14 },

  // review modal
  section: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sectionTitleBorder: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  sectionIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  sectionTitleSm: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  fieldValue: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "800",
    lineHeight: 20,
  },
  noteText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },

  rateHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  rateHead: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  rateCol: { width: 86, textAlign: "right" },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: "rgba(98,97,97,0.25)",
  },
  slotLabel: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: "600",
  },
  rateMetro: { color: COLORS.primaryLight, fontSize: 14, fontWeight: "800" },
  rateReg: { color: COLORS.text, fontSize: 14, fontWeight: "800" },

  signedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: "rgba(52,200,138,0.35)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 4,
  },
  signedBadgeText: { color: COLORS.success, fontSize: 12.5, fontWeight: "800" },
  agreeRow: { flexDirection: "row", gap: 6, alignItems: "flex-start" },
  agreeText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  sigBox: {
    backgroundColor: "#F4F7F6",
    borderRadius: 12,
    height: 110,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    marginTop: 4,
  },
  sigImage: { width: "100%", height: "100%" },
  sigText: {
    color: "#0F1514",
    fontSize: 30,
    fontStyle: "italic",
    fontFamily: Platform.select({ ios: "Snell Roundhand", android: "cursive" }),
  },
});
