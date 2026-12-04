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
  Modal,
  TextInput,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  ChevronDown,
  Calendar,
  Check,
  X,
  Search,
  RefreshCw,
  FileUp,
  FileText,
  Users,
  CalendarDays,
  Info,
} from "lucide-react-native";
import GradientBox from "./GradientBox";
import DateTimePicker from "@react-native-community/datetimepicker";
import Toast from "react-native-toast-message";
import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
import { BASE_URL, getAuthToken } from "../services/authApi";
import BottomTab from "./BottomTab";
import PdfViewerModal from "./PdfViewerModal";

type Props = { navigation: any };

const GET_STAFF_URL = `${BASE_URL}/admin/get-staff`;
const GET_PAYSLIPS_URL = `${BASE_URL}/get-guard-payslips`;
const UPLOAD_PATH = "upload-file";
const SAVE_PAYSLIP_URL = `${BASE_URL}/upload-payslips`;
const AUTO_SYNC_URL = `${BASE_URL}/auto-update-payslips`;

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
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type StaffOption = { id: number; name: string; staffoId: string };
type PayslipRow = {
  key: string;
  name: string;
  start: string;
  end: string;
  url: string | null;
};

// ── helpers ──
const pad = (n: number) => n.toString().padStart(2, "0");
const formatAU = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const formatAPI = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

// "2026-11-18" / "2026-11-18T00:00:00Z" → "18/11/2026"
const isoToAU = (v: any) => {
  const m = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v ?? "—");
};

const pick1 = (obj: any, keys: string[]) => {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
};

const extractRows = (json: any): any[] => {
  const d = json?.data;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.payslips)) return d.payslips;
  if (Array.isArray(json?.payslips)) return json.payslips;
  return [];
};

const toPayslipRow = (r: any, idx: number): PayslipRow => {
  const file = pick1(r, ["file_url", "pdf_url", "url", "pdf", "file"]);
  const fileStr = file ? String(file) : "";
  return {
    key: `${r.id ?? idx}-${idx}`,
    name: String(
      pick1(r, ["guard_name", "staff_name", "name"]) ??
        r?.guard?.name ??
        r?.user?.name ??
        "Staff",
    ),
    start: isoToAU(pick1(r, ["start_date", "from_date"])),
    end: isoToAU(pick1(r, ["end_date", "to_date"])),
    url: /^https?:\/\//i.test(fileStr) ? fileStr : null,
  };
};

/** Small date field with its own inline picker (works on iOS + Android) */
function DateField({
  label,
  value,
  onChange,
  minimumDate,
}: {
  label: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
}) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={[
          styles.input,
          styles.rowInput,
          show && { borderColor: COLORS.primaryLight },
        ]}
        activeOpacity={0.8}
        onPress={() => setShow((s) => !s)}
      >
        <Calendar size={16} color={COLORS.primaryLight} />
        <Text style={styles.inputText}>{formatAU(value)}</Text>
      </TouchableOpacity>
      {show && (
        <View style={styles.pickerWrap}>
          <DateTimePicker
            value={value}
            mode="date"
            textColor="#FFFFFF"
            minimumDate={minimumDate}
            display={Platform.OS === "ios" ? "spinner" : "default"}
            onChange={(e: any, d?: Date) => {
              if (Platform.OS === "android") setShow(false);
              if (e?.type === "dismissed") return;
              if (d) onChange(startOfDay(d));
            }}
          />
          {Platform.OS === "ios" && (
            <TouchableOpacity
              style={styles.pickerDoneBtn}
              onPress={() => setShow(false)}
            >
              <Text style={styles.pickerDoneText}>Done</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

export default function AdminPaySlipScreen({ navigation }: Props) {
  const today = startOfDay(new Date());

  // staff
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [staffOpen, setStaffOpen] = useState(false);
  const [staffSearch, setStaffSearch] = useState("");

  // filters + results
  const [from, setFrom] = useState<Date>(today);
  const [to, setTo] = useState<Date>(today);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<PayslipRow[]>([]);
  const [pdfUri, setPdfUri] = useState<string | null>(null);

  // upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [upFrom, setUpFrom] = useState<Date>(today);
  const [upTo, setUpTo] = useState<Date>(today);
  const [pickedName, setPickedName] = useState<string>("");
  const [uploadedFile, setUploadedFile] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [upError, setUpError] = useState<string | null>(null);

  const authHeaders = async () => {
    const token = await getAuthToken();
    if (!token) throw new Error("No authentication token");
    return { Authorization: `Bearer ${token}`, Accept: "application/json" };
  };

  // ── staff list: admin/get-staff is paginated (15/page) → load every page ──
  const loadStaff = useCallback(async () => {
    setStaffLoading(true);
    try {
      const headers = await authHeaders();
      const getPage = async (n: number) => {
        const res = await fetch(`${GET_STAFF_URL}?page=${n}`, { headers });
        return res.json();
      };
      const first = await getPage(1);
      let list: any[] = Array.isArray(first?.data?.data) ? first.data.data : [];
      const last = Number(first?.data?.last_page) || 1;
      if (last > 1) {
        const rest = await Promise.all(
          Array.from({ length: last - 1 }, (_, i) => getPage(i + 2)),
        );
        rest.forEach((p) => {
          if (Array.isArray(p?.data?.data)) list = list.concat(p.data.data);
        });
      }
      const seen = new Set<number>();
      const opts: StaffOption[] = [];
      list.forEach((u) => {
        if (u?.id == null || seen.has(u.id)) return;
        seen.add(u.id);
        opts.push({
          id: Number(u.id),
          name: String(u.name || `Staff ${u.id}`),
          staffoId: String(u.staffo_id || ""),
        });
      });
      opts.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
      setStaff(opts);
    } catch (e) {
      console.warn("Failed to load staff", e);
      setStaff([]);
    } finally {
      setStaffLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const visibleStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return q
      ? staff.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.staffoId.toLowerCase().includes(q),
        )
      : staff;
  }, [staff, staffSearch]);

  const toggleStaff = (id: number) =>
    setSelectedIds((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : [...p, id],
    );

  const staffLabel = useMemo(() => {
    if (selectedIds.length === 0) return "Select Staff";
    if (selectedIds.length === 1)
      return (
        staff.find((s) => s.id === selectedIds[0])?.name || "1 staff selected"
      );
    return `${selectedIds.length} staff selected`;
  }, [selectedIds, staff]);

  const rangeInvalid = to.getTime() < from.getTime();

  // ── Fetch → get-guard-payslips ──
  const handleFetch = async () => {
    if (selectedIds.length === 0) {
      setError("Select at least one staff member.");
      setHasFetched(false);
      return;
    }
    if (rangeInvalid) return;

    setStaffOpen(false);
    setError(null);
    setLoading(true);
    setHasFetched(true);
    setRows([]);
    try {
      const headers = await authHeaders();
      const res = await fetch(GET_PAYSLIPS_URL, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          start_date: formatAPI(from),
          end_date: formatAPI(to),
          guard_id: selectedIds,
        }),
      });
      const json = await res.json();
      if (!res.ok || json?.success === false || json?.status === false) {
        throw new Error(json?.message || "Failed to fetch payslips.");
      }
      setRows(extractRows(json).map(toPayslipRow));
    } catch (e: any) {
      setError(e?.message || "Failed to fetch payslips.");
    } finally {
      setLoading(false);
    }
  };

  // ── Auto Sync → auto-update-payslips { start_date, end_date, guard_id } ──
  const handleAutoSync = async () => {
    if (selectedIds.length === 0) {
      setError("Select at least one staff member.");
      setHasFetched(false);
      return;
    }
    if (rangeInvalid) return;

    setStaffOpen(false);
    setError(null);
    setSyncing(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(AUTO_SYNC_URL, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          start_date: formatAPI(from),
          end_date: formatAPI(to),
          guard_id: selectedIds,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false || json?.status === false) {
        throw new Error(json?.message || "Auto sync failed.");
      }
      Toast.show({
        type: "success",
        text1: json?.message || "Auto sync complete",
        position: "bottom",
      });
      // show the freshly synced payslips
      handleFetch();
    } catch (e: any) {
      setError(e?.message || "Auto sync failed.");
      Toast.show({
        type: "error",
        text1: e?.message || "Auto sync failed.",
        position: "bottom",
      });
    } finally {
      setSyncing(false);
    }
  };

  // ── Upload modal ──
  const openUpload = () => {
    setUpFrom(from);
    setUpTo(to);
    setPickedName("");
    setUploadedFile("");
    setUpError(null);
    setUploadOpen(true);
  };

  const closeUpload = () => {
    if (saving || uploading) return;
    setUploadOpen(false);
  };

  // choose file → upload-file (multipart: file + folder=payslip)
  const handleChooseFile = async () => {
    setUpError(null);
    let file: any;
    try {
      const result = await pick({
        allowMultiSelection: false,
        type: [types.pdf],
      });
      file = result?.[0];
    } catch (e: any) {
      if (
        e?.code === "OPERATION_CANCELED" ||
        /cancel/i.test(String(e?.message))
      )
        return;
      setUpError("Could not open the file picker.");
      return;
    }
    if (!file) return;

    const fileName = file.name ?? `payslip_${Date.now()}.pdf`;
    if (!/\.pdf$/i.test(fileName)) {
      setUpError("Please choose a PDF file.");
      return;
    }

    setUploading(true);
    setPickedName(fileName);
    setUploadedFile("");
    try {
      let localUri = file.uri;
      try {
        const [copy] = await keepLocalCopy({
          files: [{ uri: file.uri, fileName }],
          destination: "cachesDirectory",
        });
        if (copy.status === "success") localUri = copy.localUri;
      } catch {}

      const headers = await authHeaders();
      const form = new FormData();
      form.append("file", {
        uri: localUri,
        type: "application/pdf",
        name: fileName,
      } as any);
      form.append("folder", "payslip");

      let res = await fetch(`${BASE_URL}/${UPLOAD_PATH}`, {
        method: "POST",
        headers, // let fetch set the multipart boundary
        body: form,
      });
      if (res.status === 404) {
        res = await fetch(`${BASE_URL}/api/${UPLOAD_PATH}`, {
          method: "POST",
          headers,
          body: form,
        });
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "File upload failed.");
      }
      const stored: string = String(
        json?.file ??
          json?.filename ??
          json?.name ??
          json?.data?.file ??
          json?.data?.filename ??
          json?.path ??
          json?.url ??
          "",
      );
      if (!stored)
        throw new Error("Upload succeeded but no file name was returned.");
      // payload sends just the stored file name, e.g. "m6w6eYnQ6FJsZk1c_contractor_policy.pdf"
      setUploadedFile(stored.split("/").pop() || stored);
    } catch (e: any) {
      setPickedName("");
      setUpError(e?.message || "File upload failed.");
    } finally {
      setUploading(false);
    }
  };

  // Save Payslip → upload-payslips { start_date, end_date, pdf }
  const handleSavePayslip = async () => {
    if (upTo.getTime() < upFrom.getTime()) {
      setUpError('"End Date" must be the same as or after "Start Date".');
      return;
    }
    if (!uploadedFile) {
      setUpError("Please choose a PDF first.");
      return;
    }
    setUpError(null);
    setSaving(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(SAVE_PAYSLIP_URL, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          start_date: formatAPI(upFrom),
          end_date: formatAPI(upTo),
          pdf: uploadedFile,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false || json?.status === false) {
        throw new Error(json?.message || "Failed to save payslip.");
      }
      Toast.show({
        type: "success",
        text1: json?.message || "Payslip saved",
        position: "bottom",
      });
      setUploadOpen(false);
      if (hasFetched && selectedIds.length > 0) handleFetch();
    } catch (e: any) {
      setUpError(e?.message || "Failed to save payslip.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HERO */}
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
              <Text style={styles.eyebrow}>PAYROLL</Text>
            </View>
          </View>
          <Text style={styles.heroTitle}>Pay Slip</Text>
          <Text style={styles.heroSub}>
            Upload and map payslip PDFs, fetch or auto-sync staff payslips.
          </Text>

          <TouchableOpacity
            style={styles.uploadBtn}
            activeOpacity={0.85}
            onPress={openUpload}
          >
            <FileUp size={16} color="#fff" />
            <Text style={styles.uploadBtnText}>Upload Pay Slip</Text>
          </TouchableOpacity>

          <View style={styles.statsRow}>
            <View style={[styles.statBox, { flex: 1.5 }]}>
              <View style={styles.statLabelRow}>
                <CalendarDays size={11} color={COLORS.textMuted} />
                <Text style={styles.statLabel}>DATE RANGE</Text>
              </View>
              <Text
                style={styles.statValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatAU(from)} – {formatAU(to)}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <View style={styles.statLabelRow}>
                <Users size={11} color={COLORS.textMuted} />
                <Text style={styles.statLabel}>STAFF</Text>
              </View>
              <Text style={styles.statValue}>{selectedIds.length}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <View style={styles.statLabelRow}>
                <FileText size={11} color={COLORS.textMuted} />
                <Text style={styles.statLabel}>RESULTS</Text>
              </View>
              <Text style={styles.statValue}>{rows.length}</Text>
            </View>
          </View>
        </GradientBox>

        {/* FILTER CARD */}
        <View style={styles.card}>
          <Text style={styles.label}>STAFF</Text>
          <TouchableOpacity
            style={[
              styles.input,
              styles.rowInput,
              staffOpen && { borderColor: COLORS.primaryLight },
            ]}
            activeOpacity={0.8}
            onPress={() => setStaffOpen((o) => !o)}
          >
            <Text
              style={[
                styles.inputText,
                selectedIds.length === 0 && { color: COLORS.textMuted },
              ]}
              numberOfLines={1}
            >
              {staffLabel}
            </Text>
            {selectedIds.length > 0 && (
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => setSelectedIds([])}
              >
                <X size={16} color={COLORS.textSecondary} />
              </TouchableOpacity>
            )}
            <ChevronDown size={16} color={COLORS.primaryLight} />
          </TouchableOpacity>

          {staffOpen && (
            <View style={styles.dropdown}>
              <View style={styles.dropdownSearch}>
                <Search size={14} color={COLORS.textMuted} />
                <TextInput
                  value={staffSearch}
                  onChangeText={setStaffSearch}
                  placeholder="Search staff..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.dropdownSearchInput}
                />
              </View>
              {staffLoading ? (
                <ActivityIndicator
                  color={COLORS.primaryLight}
                  style={{ paddingVertical: 18 }}
                />
              ) : (
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 240 }}
                >
                  <View style={styles.bulkRow}>
                    <TouchableOpacity
                      onPress={() =>
                        setSelectedIds((p) =>
                          Array.from(
                            new Set([...p, ...visibleStaff.map((s) => s.id)]),
                          ),
                        )
                      }
                    >
                      <Text style={styles.bulkText}>
                        Select all{staffSearch ? " shown" : ""}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setSelectedIds([])}>
                      <Text
                        style={[styles.bulkText, { color: COLORS.textMuted }]}
                      >
                        Clear
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {visibleStaff.map((s) => {
                    const on = selectedIds.includes(s.id);
                    return (
                      <TouchableOpacity
                        key={s.id}
                        style={styles.option}
                        onPress={() => toggleStaff(s.id)}
                      >
                        <View
                          style={[styles.checkbox, on && styles.checkboxOn]}
                        >
                          {on && <Check size={12} color="#fff" />}
                        </View>
                        <Text
                          style={[styles.optionText, on && styles.optionTextOn]}
                          numberOfLines={1}
                        >
                          {s.name}
                        </Text>
                        {!!s.staffoId && (
                          <Text style={styles.optionCode}>{s.staffoId}</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                  {visibleStaff.length === 0 && (
                    <Text style={styles.emptyOption}>No staff found.</Text>
                  )}
                </ScrollView>
              )}
            </View>
          )}

          <View style={styles.dateRow}>
            <DateField
              label="START DATE"
              value={from}
              onChange={(d) => {
                setFrom(d);
                if (to < d) setTo(d);
              }}
            />
            <DateField
              label="END DATE"
              value={to}
              onChange={setTo}
              minimumDate={from}
            />
          </View>
          {rangeInvalid && (
            <Text style={styles.errorInline}>
              "End Date" must be the same as or after "Start Date".
            </Text>
          )}

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[
                styles.fetchBtn,
                (loading || rangeInvalid) && { opacity: 0.6 },
              ]}
              activeOpacity={0.85}
              onPress={handleFetch}
              disabled={loading || rangeInvalid}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Search size={15} color="#fff" />
                  <Text style={styles.fetchBtnText}>Fetch</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.syncBtn,
                (syncing || rangeInvalid) && { opacity: 0.6 },
              ]}
              activeOpacity={0.85}
              onPress={handleAutoSync}
              disabled={syncing || loading || rangeInvalid}
            >
              {syncing ? (
                <ActivityIndicator size="small" color={COLORS.primaryLight} />
              ) : (
                <>
                  <RefreshCw size={15} color={COLORS.primaryLight} />
                  <Text style={styles.syncBtnText}>Auto Sync</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* RESULTS */}
        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color={COLORS.primaryLight} />
            <Text style={styles.stateTitle}>Fetching payslips…</Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.danger} />
            <Text style={styles.stateText}>{error}</Text>
          </View>
        ) : !hasFetched ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.stateText}>
              No staff payslip data loaded yet.
            </Text>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.stateTitle}>No payslips found</Text>
            <Text style={styles.stateText}>
              Try a different date range or staff.
            </Text>
          </View>
        ) : (
          rows.map((r) => (
            <View key={r.key} style={styles.slipCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {r.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.slipName} numberOfLines={1}>
                  {r.name}
                </Text>
                <Text style={styles.slipDates}>
                  {r.start} → {r.end}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.pdfBtn, !r.url && { opacity: 0.4 }]}
                disabled={!r.url}
                onPress={() => r.url && setPdfUri(r.url)}
              >
                <FileText size={15} color="#fff" />
                <Text style={styles.pdfBtnText}>PDF</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* ───────── UPLOAD PAY SLIP MODAL ───────── */}
      <Modal
        visible={uploadOpen}
        animationType="slide"
        transparent
        onRequestClose={closeUpload}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalHeader}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.modalTitleRow}>
                  <FileUp size={18} color={COLORS.text} />
                  <Text style={styles.modalTitle}>Upload Pay Slip</Text>
                </View>
                <Text style={styles.modalSub}>
                  Attach a PDF payslip for a specific date range.
                </Text>
              </View>
              <TouchableOpacity style={styles.modalClose} onPress={closeUpload}>
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>

            <ScrollView
              contentContainerStyle={{ padding: 16 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.dateRow}>
                <DateField
                  label="START DATE"
                  value={upFrom}
                  onChange={(d) => {
                    setUpFrom(d);
                    if (upTo < d) setUpTo(d);
                  }}
                />
                <DateField
                  label="END DATE"
                  value={upTo}
                  onChange={setUpTo}
                  minimumDate={upFrom}
                />
              </View>

              <Text style={[styles.label, { marginTop: 16 }]}>SELECT PDF</Text>
              <TouchableOpacity
                style={[
                  styles.fileRow,
                  !!upError && !uploadedFile && { borderColor: COLORS.danger },
                ]}
                activeOpacity={0.8}
                onPress={handleChooseFile}
                disabled={uploading || saving}
              >
                <View style={styles.chooseBtn}>
                  {uploading ? (
                    <ActivityIndicator size="small" color={COLORS.text} />
                  ) : (
                    <Text style={styles.chooseBtnText}>Choose file</Text>
                  )}
                </View>
                <Text
                  style={[
                    styles.fileName,
                    !pickedName && { color: COLORS.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {pickedName || "No file chosen"}
                </Text>
                {!!uploadedFile && <Check size={16} color={COLORS.success} />}
              </TouchableOpacity>
              <Text style={styles.folderHint}>Folder: payslip</Text>

              {upError && (
                <View style={styles.errorBox}>
                  <Info size={15} color={COLORS.danger} />
                  <Text style={styles.errorBoxText}>{upError}</Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={closeUpload}
                disabled={saving || uploading}
              >
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  (saving || uploading) && { opacity: 0.7 },
                ]}
                onPress={handleSavePayslip}
                disabled={saving || uploading}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save Payslip</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <PdfViewerModal
        visible={!!pdfUri}
        uri={pdfUri || ""}
        onClose={() => setPdfUri(null)}
      />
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
  heroTitle: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 14,
  },
  uploadBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginTop: 14,
  },
  statBox: { flex: 1, gap: 4 },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  statValue: { color: COLORS.text, fontSize: 13, fontWeight: "800" },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.cardBorder,
    marginHorizontal: 8,
  },

  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowInput: { flexDirection: "row", alignItems: "center", gap: 10 },
  inputText: { flex: 1, color: COLORS.text, fontSize: 14 },
  pickerWrap: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginTop: 8,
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
  pickerDoneText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  dateRow: { flexDirection: "row", gap: 12, marginTop: 14 },
  errorInline: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 8,
  },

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
  bulkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(98,97,97,0.2)",
  },
  bulkText: { color: COLORS.primaryLight, fontSize: 12, fontWeight: "800" },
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
  optionTextOn: { color: COLORS.primaryLight, fontWeight: "700" },
  optionCode: { color: COLORS.textMuted, fontSize: 10.5, fontWeight: "700" },
  emptyOption: {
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
  checkboxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },

  actionsRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  fetchBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  fetchBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  syncBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  syncBtnText: { color: COLORS.primaryLight, fontWeight: "800", fontSize: 14 },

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
  stateText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    textAlign: "center",
  },

  slipCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: COLORS.primaryLight, fontSize: 16, fontWeight: "800" },
  slipName: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  slipDates: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pdfBtnText: { color: "#fff", fontSize: 12.5, fontWeight: "800" },

  // modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    padding: 14,
  },
  modalSheet: {
    maxHeight: "90%",
    backgroundColor: COLORS.background,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 16,
  },
  modalTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  modalSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  modalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    padding: 6,
    paddingRight: 12,
  },
  chooseBtn: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 104,
    alignItems: "center",
  },
  chooseBtnText: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  fileName: { flex: 1, color: COLORS.text, fontSize: 13 },
  folderHint: { color: COLORS.textMuted, fontSize: 12, marginTop: 6 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
  },
  errorBoxText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: "600",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    backgroundColor: COLORS.card,
  },
  closeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  closeBtnText: { color: COLORS.text, fontWeight: "800", fontSize: 14 },
  saveBtn: {
    flex: 1.4,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
