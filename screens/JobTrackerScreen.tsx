import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
  ActivityIndicator,
  Share,
  TextInput,
} from "react-native";

import LinearGradient from "react-native-linear-gradient";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  Calendar,
  CalendarDays,
  Search,
  Briefcase,
  MapPin,
  Info,
  ArrowLeft,
  ChevronDown,
  Check,
  X,
} from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";

type Props = { navigation: any };

const GET_CUSTOMERS_URL = `${BASE_URL}/admin/get-customers`;
const JOB_TRACKER_URL = `${BASE_URL}/generateJobTrackerReport`;

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.10)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.25)",
  primaryBorder: "rgba(18,144,130,0.25)",
  text: "#FFFFFF",
  textSecondary: "#9AA9A6",
  textMuted: "#6B7C79",
  success: "#34C88A",
  danger: "#F87171",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.08)",
  info: "#5AA9E6",
  infoBg: "rgba(90,169,230,0.12)",
  heroBg1: "#0F1514",
  heroBg2: "#050807",
};

type ClientOption = { id: number; name: string };

type JobRow = {
  key: string;
  jobId: string;
  title: string;
  site: string;
  customer: string;
  staff: string;
  start: string;
  end: string;
  duration: string;
  totalHours: string;
  chargeable: string;
  payable: string;
  status: string;
};

// ── helpers ──
const formatAU = (date: Date) =>
  `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1)
    .toString()
    .padStart(2, "0")}/${date.getFullYear()}`;

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);

const getCurrentWeekRange = () => {
  const now = new Date();
  const day = now.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { from: startOfDay(monday), to: startOfDay(sunday) };
};

const { from: DEFAULT_FROM, to: DEFAULT_TO } = getCurrentWeekRange();

const statusBadgeStyle = (status: string) => {
  switch ((status || "").toLowerCase()) {
    case "completed":
      return { bg: "rgba(52,200,138,0.12)", color: COLORS.success };
    case "confirmed":
      return { bg: COLORS.infoBg, color: COLORS.info };
    case "pending":
      return { bg: COLORS.warningBg, color: COLORS.warning };
    default:
      return { bg: "rgba(148,163,184,0.12)", color: COLORS.textSecondary };
  }
};

// ── response normalising (the report API shape isn't fixed, so be tolerant) ──
const pick = (obj: any, keys: string[]) => {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
};

const toText = (v: any): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") {
    return String(v.name ?? v.site_name ?? v.title ?? "—");
  }
  return String(v);
};

const extractRows = (json: any): any[] => {
  const d = json?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.records)) return d.records;
  if (Array.isArray(d?.rows)) return d.rows;
  if (Array.isArray(json?.records)) return json.records;
  return [];
};

const normaliseRow = (r: any, idx: number): JobRow => {
  const jobId = toText(pick(r, ["job_id", "jobId", "id", "roster_id"]));
  return {
    key: `${jobId}-${idx}`,
    jobId,
    title: toText(pick(r, ["job_title", "title", "job_name", "job_type"])),
    site: toText(pick(r, ["site_name", "site"])),
    customer: toText(pick(r, ["customer_name", "customer", "client"])),
    staff: toText(
      pick(r, ["staff_name", "guard_name", "staff", "guard", "guards"]),
    ),
    start: toText(pick(r, ["start", "start_time", "start_date"])),
    end: toText(pick(r, ["end", "end_time", "end_date"])),
    duration: toText(pick(r, ["duration"])),
    totalHours: toText(pick(r, ["total_hours", "hours"])),
    chargeable: toText(pick(r, ["chargeable", "chargeable_amount"])),
    payable: toText(pick(r, ["payable", "payable_amount"])),
    status: toText(pick(r, ["job_status", "status"])),
  };
};

export default function JobTrackerScreen({ navigation }: Props) {
  const [tempFrom, setTempFrom] = useState<Date>(DEFAULT_FROM);
  const [tempTo, setTempTo] = useState<Date>(DEFAULT_TO);
  const [appliedFrom, setAppliedFrom] = useState<Date | null>(null);
  const [appliedTo, setAppliedTo] = useState<Date | null>(null);
  const [showFromPicker, setShowFromPicker] = useState(false);
  const [showToPicker, setShowToPicker] = useState(false);

  const [clients, setClients] = useState<ClientOption[]>([]);
  const [clientsLoading, setClientsLoading] = useState(false);
  const [selectedClientIds, setSelectedClientIds] = useState<number[]>([]);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState("");

  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<JobRow[]>([]);

  const isRangeInvalid = tempTo.getTime() < tempFrom.getTime();

  // ── Clients dropdown: same admin/get-customers call ──
  const loadClients = useCallback(async () => {
    setClientsLoading(true);
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch(GET_CUSTOMERS_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const json = await res.json();
      const list: any[] = Array.isArray(json?.data?.data)
        ? json.data.data
        : Array.isArray(json?.data)
        ? json.data
        : [];
      setClients(
        list
          .filter((c) => c?.id != null)
          .map((c) => ({ id: Number(c.id), name: c.name || `Client ${c.id}` })),
      );
    } catch (e) {
      console.warn("Failed to load clients", e);
      setClients([]);
    } finally {
      setClientsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const toggleClient = (id: number) =>
    setSelectedClientIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const visibleClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return q
      ? clients.filter((c) => c.name.toLowerCase().includes(q))
      : clients;
  }, [clients, clientSearch]);

  const clientLabel = useMemo(() => {
    if (selectedClientIds.length === 0) return "Select Clients";
    const names = selectedClientIds
      .map((id) => clients.find((c) => c.id === id)?.name)
      .filter(Boolean) as string[];
    if (names.length === 1) return names[0];
    return `${names.length} clients selected`;
  }, [selectedClientIds, clients]);

  // ── Date pickers ──
  const onChangeFrom = (event: any, date?: Date) => {
    if (Platform.OS === "android") setShowFromPicker(false);
    if (event?.type === "dismissed") return;
    if (date) {
      setTempFrom(date);
      if (tempTo.getTime() < date.getTime()) setTempTo(date);
    }
  };

  const onChangeTo = (event: any, date?: Date) => {
    if (Platform.OS === "android") setShowToPicker(false);
    if (event?.type === "dismissed") return;
    if (date) setTempTo(date);
  };

  // ── Search → generateJobTrackerReport (type: "preview") ──
  const handleSearch = async () => {
    if (isRangeInvalid) return;

    setAppliedFrom(tempFrom);
    setAppliedTo(tempTo);
    setHasSearched(true);
    setClientDropdownOpen(false);
    setError(null);
    setLoading(true);
    setRows([]);

    try {
      const token = await getAuthToken();
      if (!token) throw new Error("No authentication token");

      const payload = {
        from_to: `${formatAU(tempFrom)} - ${formatAU(tempTo)}`,
        job_status: "",
        type: "preview",
        user_id: selectedClientIds,
      };

      const res = await fetch(JOB_TRACKER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (res.ok && json?.success !== false) {
        setRows(extractRows(json).map(normaliseRow));
      } else {
        setError(json?.message || "Failed to load job tracker.");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load job tracker.");
    } finally {
      setLoading(false);
    }
  };

  // ── Export (CSV through the share sheet, built from the loaded rows) ──
  const handleExport = async () => {
    if (!hasSearched || rows.length === 0) return;
    try {
      const fromStr = formatAU(appliedFrom || tempFrom);
      const toStr = formatAU(appliedTo || tempTo);
      const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;

      let csv =
        "Job ID,Job Title,Site,Customer,Staff,Start,End,Duration,Total Hours,Chargeable,Payable,Status\n";
      rows.forEach((r) => {
        csv +=
          [
            r.jobId,
            r.title,
            r.site,
            r.customer,
            r.staff,
            r.start,
            r.end,
            r.duration,
            r.totalHours,
            r.chargeable,
            r.payable,
            r.status,
          ]
            .map(esc)
            .join(",") + "\n";
      });

      await Share.share({
        title: `job-tracker-${Date.now()}`,
        message: `Job Tracker ${fromStr} - ${toStr}\n\n${csv}`,
      });
    } catch (err) {
      console.error("Export error:", err);
    }
  };

  const headerRangeLabel = `${formatAU(tempFrom)} - ${formatAU(tempTo)}`;

  return (
    <SafeAreaView style={styles.root}>
      {/* ───────── FIXED HEADER ───────── */}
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
            <Text style={styles.heroTitle}>Job Tracker</Text>
            <View style={{ width: 40 }} />
          </View>

          <Text style={styles.heroSubtitle}>
            Review jobs, filter records, and export a clean tracker summary
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={styles.statLabelRow}>
                <CalendarDays size={12} color={COLORS.textSecondary} />
                <Text style={styles.statLabel}>DATE RANGE</Text>
              </View>
              <Text style={styles.statValue} numberOfLines={1}>
                {headerRangeLabel}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <View style={styles.statLabelRow}>
                <Briefcase size={12} color={COLORS.textSecondary} />
                <Text style={styles.statLabel}>TOTAL JOBS</Text>
              </View>
              <Text style={styles.statValue} numberOfLines={1}>
                {hasSearched ? rows.length : "—"}
              </Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* ───────── SCROLLABLE BODY ───────── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* FILTER CARD */}
        <View style={styles.filterCard}>
          {/* Clients multi-select */}
          <View style={styles.clientWrap}>
            <Text style={styles.filterLabel}>CLIENTS</Text>
            <TouchableOpacity
              style={[
                styles.dateInput,
                clientDropdownOpen && { borderColor: COLORS.primary },
              ]}
              activeOpacity={0.8}
              onPress={() => setClientDropdownOpen((o) => !o)}
            >
              <Text
                style={[
                  styles.dateInputText,
                  selectedClientIds.length === 0 && {
                    color: COLORS.textSecondary,
                  },
                ]}
                numberOfLines={1}
              >
                {clientLabel}
              </Text>
              {selectedClientIds.length > 0 && (
                <TouchableOpacity
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={() => setSelectedClientIds([])}
                  style={{ marginRight: 8 }}
                >
                  <X size={16} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
              <ChevronDown size={16} color={COLORS.primary} />
            </TouchableOpacity>

            {clientDropdownOpen && (
              <View style={styles.clientDropdown}>
                <View style={styles.clientSearchRow}>
                  <Search size={14} color={COLORS.textMuted} />
                  <TextInput
                    value={clientSearch}
                    onChangeText={setClientSearch}
                    placeholder="Search client..."
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.clientSearchInput}
                  />
                </View>
                {clientsLoading ? (
                  <ActivityIndicator
                    color={COLORS.primary}
                    style={{ paddingVertical: 18 }}
                  />
                ) : (
                  <ScrollView
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                    style={{ maxHeight: 220 }}
                  >
                    <TouchableOpacity
                      style={styles.clientOption}
                      onPress={() => setSelectedClientIds([])}
                    >
                      <Text style={styles.clientOptionText}>All Clients</Text>
                      {selectedClientIds.length === 0 && (
                        <Check size={15} color={COLORS.primary} />
                      )}
                    </TouchableOpacity>
                    {visibleClients.map((c) => {
                      const checked = selectedClientIds.includes(c.id);
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={styles.clientOption}
                          onPress={() => toggleClient(c.id)}
                        >
                          <View
                            style={[
                              styles.checkbox,
                              checked && styles.checkboxChecked,
                            ]}
                          >
                            {checked && <Check size={12} color="#fff" />}
                          </View>
                          <Text
                            style={[
                              styles.clientOptionText,
                              checked && {
                                color: COLORS.primary,
                                fontWeight: "700",
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {c.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    {visibleClients.length === 0 && (
                      <Text style={styles.clientEmpty}>No clients found.</Text>
                    )}
                  </ScrollView>
                )}
              </View>
            )}
          </View>

          <View style={styles.filterRow}>
            <View style={styles.filterField}>
              <Text style={styles.filterLabel}>FROM</Text>
              <TouchableOpacity
                style={styles.dateInput}
                activeOpacity={0.8}
                onPress={() => setShowFromPicker(true)}
              >
                <Text style={styles.dateInputText}>{formatAU(tempFrom)}</Text>
                <Calendar size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
            <View style={styles.filterField}>
              <Text style={styles.filterLabel}>TO</Text>
              <TouchableOpacity
                style={styles.dateInput}
                activeOpacity={0.8}
                onPress={() => setShowToPicker(true)}
              >
                <Text style={styles.dateInputText}>{formatAU(tempTo)}</Text>
                <Calendar size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {showFromPicker && (
            <View style={styles.pickerWrap}>
              <DateTimePicker
                value={tempFrom}
                textColor="#FFFFFF"
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onChangeFrom}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={styles.pickerDoneBtn}
                  onPress={() => setShowFromPicker(false)}
                >
                  <Text style={styles.pickerDoneText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {showToPicker && (
            <View style={styles.pickerWrap}>
              <DateTimePicker
                value={tempTo}
                mode="date"
                textColor="#FFFFFF"
                minimumDate={tempFrom}
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onChangeTo}
              />
              {Platform.OS === "ios" && (
                <TouchableOpacity
                  style={styles.pickerDoneBtn}
                  onPress={() => setShowToPicker(false)}
                >
                  <Text style={styles.pickerDoneText}>Done</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {isRangeInvalid && (
            <Text style={styles.errorText}>
              "To" date must be the same as or after "From" date.
            </Text>
          )}

          <View style={styles.filterActionsRow}>
            <TouchableOpacity
              style={[styles.searchBtn, isRangeInvalid && styles.btnDisabled]}
              activeOpacity={0.85}
              onPress={handleSearch}
              disabled={isRangeInvalid}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Search size={15} color="#fff" />
                  <Text style={styles.searchBtnText}>Search</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.exportBtn,
                (!hasSearched || rows.length === 0) && styles.btnDisabled,
              ]}
              activeOpacity={0.85}
              disabled={!hasSearched || rows.length === 0}
              onPress={handleExport}
            >
              <Text style={styles.exportBtnText}>Export</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── RESULTS ── */}
        {!hasSearched ? (
          <View style={styles.emptyCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No results yet</Text>
            <Text style={styles.emptyText}>
              Select client(s) and a date range above, then tap Search to view
              the job tracker.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.emptyTitle}>Loading job tracker…</Text>
          </View>
        ) : error ? (
          <View style={styles.emptyCard}>
            <Info size={22} color={COLORS.danger} />
            <Text style={styles.emptyText}>{error}</Text>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No job tracker records found</Text>
            <Text style={styles.emptyText}>
              Nothing within {formatAU(appliedFrom as Date)} -{" "}
              {formatAU(appliedTo as Date)}. Try a different date range or
              client.
            </Text>
          </View>
        ) : (
          rows.map((r) => {
            const badge = statusBadgeStyle(r.status);
            return (
              <View key={r.key} style={styles.jobCard}>
                <View style={styles.jobCardHeader}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.jobId}>JOB-{r.jobId}</Text>
                    <Text style={styles.jobTitle} numberOfLines={1}>
                      {r.title}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.color }]}>
                      {r.status === "—"
                        ? "—"
                        : r.status.charAt(0).toUpperCase() +
                          r.status.slice(1).toLowerCase()}
                    </Text>
                  </View>
                </View>

                <View style={styles.siteRow}>
                  <MapPin size={12} color={COLORS.textSecondary} />
                  <Text style={styles.siteText} numberOfLines={1}>
                    {r.site}
                  </Text>
                </View>

                <View style={styles.peopleRow}>
                  <View style={styles.personBlock}>
                    <Text style={styles.fieldLabel}>STAFF</Text>
                    <Text style={styles.personValue} numberOfLines={1}>
                      {r.staff}
                    </Text>
                  </View>
                  <View style={styles.personDivider} />
                  <View style={styles.personBlock}>
                    <Text style={styles.fieldLabel}>CUSTOMER</Text>
                    <Text style={styles.personValue} numberOfLines={1}>
                      {r.customer}
                    </Text>
                  </View>
                </View>

                <View style={styles.dateBox}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>START</Text>
                    <Text style={styles.fieldValue}>{r.start}</Text>
                  </View>
                  <Text style={styles.dateArrow}>→</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>END</Text>
                    <Text style={styles.fieldValue}>{r.end}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.fieldsGrid}>
                  <View style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>DURATION</Text>
                    <Text style={styles.fieldValue}>{r.duration}</Text>
                  </View>
                  <View style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>TOTAL HOURS</Text>
                    <Text style={[styles.fieldValue, styles.fieldAccent]}>
                      {r.totalHours}
                    </Text>
                  </View>
                </View>

                <View style={[styles.fieldsGrid, { marginTop: 12 }]}>
                  <View style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>CHARGEABLE</Text>
                    <Text style={styles.fieldValue}>{r.chargeable}</Text>
                  </View>
                  <View style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>PAYABLE</Text>
                    <Text style={styles.fieldValue}>{r.payable}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 15 },

  // Hero
  hero: {
    paddingBottom: 15,
    alignItems: "center",
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderColor: COLORS.cardBorder,
    zIndex: 10,
    paddingTop: Platform.OS === "ios" ? 5 : 26,
    paddingHorizontal: Platform.OS === "ios" ? 5 : 10,
    height: Platform.OS === "ios" ? 180 : undefined,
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
    marginBottom: 16,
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
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    width: "100%",
  },
  statBox: { flex: 1, gap: 4 },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  statValue: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 10,
  },

  // Filter card
  filterCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
  },
  clientWrap: { marginBottom: 12 },
  filterRow: { flexDirection: "row", gap: 12, marginBottom: 6 },
  filterField: { flex: 1 },
  filterLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  dateInput: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dateInputText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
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
  pickerDoneText: {
    color: COLORS.background,
    fontWeight: "800",
    fontSize: 13,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 8,
  },
  filterActionsRow: { flexDirection: "row", gap: 10, marginTop: 7 },
  searchBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  exportBtn: {
    flex: 1,
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  exportBtnText: { color: COLORS.primary, fontWeight: "800", fontSize: 14 },
  btnDisabled: { opacity: 0.4 },

  // Client dropdown
  clientDropdown: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    marginTop: 6,
    overflow: "hidden",
  },
  clientSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  clientSearchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 10,
  },
  clientOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(98,97,97,0.2)",
  },
  clientOptionText: { flex: 1, color: COLORS.textSecondary, fontSize: 13 },
  clientEmpty: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 16,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  // Empty state
  emptyCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 4,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 4,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },

  // Job cards
  jobCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
  },
  jobCardHeader: { flexDirection: "row", alignItems: "flex-start" },
  jobId: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  jobTitle: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  badgeText: { fontSize: 10, fontWeight: "800" },
  siteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  siteText: { color: COLORS.textSecondary, fontSize: 12, flexShrink: 1 },
  peopleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 6,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  personBlock: { flex: 1 },
  personValue: { fontSize: 13, fontWeight: "600", color: COLORS.primary },
  personDivider: { width: 1, height: 28, marginHorizontal: 12 },
  dateBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 14,
    marginTop: 5,
  },
  dateArrow: { color: COLORS.textMuted, fontSize: 14, marginHorizontal: 10 },
  divider: {
    height: 1,
    backgroundColor: "rgba(98,97,97,0.3)",
    marginBottom: 14,
  },
  fieldsGrid: { flexDirection: "row" },
  fieldItem: { flex: 1 },
  fieldLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  fieldValue: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  fieldAccent: { color: COLORS.primary, fontWeight: "800" },
});
