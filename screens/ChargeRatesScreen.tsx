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
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  ChevronDown,
  Eye,
  Pencil,
  X,
  Check,
  Info,
  Layers,
  Clock,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BASE_URL, getAuthToken } from "../services/authApi";
import BottomTab from "./BottomTab";

type Props = { navigation: any };

const GET_URL = `${BASE_URL}/get-all-chargerates`;
const UPDATE_URL = `${BASE_URL}/charge_rate/update`;

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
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
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

const STATES: { code: string; name: string }[] = [
  { code: "NSW", name: "New South Wales" },
  { code: "VIC", name: "Victoria" },
  { code: "QLD", name: "Queensland" },
  { code: "SA", name: "South Australia" },
  { code: "WA", name: "Western Australia" },
  { code: "TAS", name: "Tasmania" },
  { code: "ACT", name: "Australian Capital Territory" },
  { code: "NT", name: "Northern Territory" },
];
const stateName = (code: string) =>
  STATES.find((s) => s.code === code.toUpperCase())?.name || code;

const POSITIONS = [
  { value: "full_time", label: "Full Time" },
  { value: "casual", label: "Casual" },
];
const LEVELS = ["1", "2", "3", "4", "5"];

// Roles shown under each level (selected during Job Post to calculate level)
const LEVEL_ROLES: Record<string, string[]> = {
  "1": ["Crowd Controller", "Static Security Officer", "Patrol Staff"],
  "2": ["Security Officer - Monitoring/Control Room"],
  "3": ["Control Room Operator", "Event/Venue Supervisor"],
  "4": ["Senior Security Supervisor / Shift Supervisor"],
  "5": [
    "Security Operations Manager",
    "Regional Contract Manager",
    "Compliance Auditor",
  ],
};

// One row on screen → the API fields it drives (day/night variants share a value)
const SLOTS: { label: string; keys: string[] }[] = [
  { label: "Mon–Fri Day", keys: ["mon_to_fri_day"] },
  { label: "Mon–Fri Night", keys: ["mon_to_fri_night"] },
  { label: "Saturday", keys: ["sat_day", "sat_night"] },
  { label: "Sunday", keys: ["sun_day", "sun_night"] },
  { label: "Public Holiday", keys: ["pub_holi_day", "pub_holi_night"] },
];

type RateInputs = { metro: string; reg: string }[];

const parseStates = (s: any): string[] =>
  String(s ?? "")
    .split(",")
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean);

const toInputStr = (v: any) => {
  const n = Number(v);
  return v === null || v === undefined || v === "" || isNaN(n) ? "" : String(n);
};

const ratesFromRow = (row: any): RateInputs =>
  SLOTS.map((s) => ({
    metro: toInputStr(row?.[`def_metro_${s.keys[0]}_rate`]),
    reg: toInputStr(row?.[`def_reg_${s.keys[0]}_rate`]),
  }));

export default function ChargeRatesScreen({ navigation }: Props) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<number | null>(null);

  // modal
  const [selected, setSelected] = useState<any | null>(null);
  const [editable, setEditable] = useState(false);
  const [title, setTitle] = useState("");
  const [position, setPosition] = useState("full_time");
  const [level, setLevel] = useState("1");
  const [states, setStates] = useState<string[]>([]);
  const [rates, setRates] = useState<RateInputs>([]);
  const [openDropdown, setOpenDropdown] = useState<
    "position" | "level" | "state" | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    isRefresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error("No authentication token");
      const res = await fetch(GET_URL, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const json = await res.json();
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Failed to load charge rates.");
      }
      const list = Array.isArray(json?.data) ? json.data : [];
      // keep level order (Level 1 → 5)
      list.sort((a: any, b: any) => Number(a.level) - Number(b.level));
      setRows(list);
    } catch (e: any) {
      setError(e?.message || "Failed to load charge rates.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    (async () => {
      try {
        const u = await AsyncStorage.getItem("user");
        if (u) setUserId(Number(JSON.parse(u)?.id) || null);
      } catch {}
    })();
  }, [load]);

  const openModal = (row: any, canEdit: boolean) => {
    setSelected(row);
    setEditable(canEdit);
    setTitle(row.title || "");
    setPosition(row.position || "full_time");
    setLevel(String(row.level || "1"));
    setStates(parseStates(row.state));
    setRates(ratesFromRow(row));
    setOpenDropdown(null);
    setFormError(null);
  };

  const closeModal = () => {
    if (saving) return;
    setSelected(null);
    setOpenDropdown(null);
  };

  const toggleState = (code: string) =>
    setStates((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );

  const setRate = (idx: number, col: "metro" | "reg", text: string) => {
    // digits + one dot only
    const clean = text.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1");
    setRates((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [col]: clean } : r)),
    );
  };

  const handleSave = async () => {
    if (!selected) return;
    if (!title.trim()) return setFormError("Title / Role Name is required.");
    if (!level) return setFormError("Job Level is required.");
    if (states.length === 0)
      return setFormError("Select at least one Location State.");
    for (let i = 0; i < SLOTS.length; i++) {
      for (const col of ["metro", "reg"] as const) {
        const n = parseFloat(rates[i]?.[col]);
        if (isNaN(n) || n < 0) {
          return setFormError(
            `Enter a valid ${col === "metro" ? "Metro" : "Regional"} rate for ${
              SLOTS[i].label
            }.`,
          );
        }
      }
    }

    setFormError(null);
    setSaving(true);
    try {
      const token = await getAuthToken();
      if (!token) throw new Error("No authentication token");

      // start from the full row (as the web does), then apply edits
      const payload: any = {
        ...selected,
        title: title.trim(),
        position,
        level,
        state: states.join(", "),
        customer_id: userId ?? Number(selected.user_id) ?? undefined,
      };
      SLOTS.forEach((slot, i) => {
        const metro = parseFloat(rates[i].metro);
        const reg = parseFloat(rates[i].reg);
        slot.keys.forEach((k) => {
          payload[`def_metro_${k}_rate`] = metro;
          payload[`eba_metro_${k}_rate`] = metro;
          payload[`def_reg_${k}_rate`] = reg;
          payload[`eba_reg_${k}_rate`] = reg;
        });
      });
      // numeric fields as numbers, like the web payload
      Object.keys(payload).forEach((k) => {
        if (/_rate$/.test(k) && payload[k] !== null && payload[k] !== "") {
          payload[k] = Number(payload[k]);
        }
      });

      const res = await fetch(UPDATE_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Failed to update charge rate.");
      }

      Toast.show({
        type: "success",
        text1: "Charge rate updated",
        position: "bottom",
      });
      setSelected(null);
      load(true);
    } catch (e: any) {
      setFormError(e?.message || "Failed to update charge rate.");
    } finally {
      setSaving(false);
    }
  };

  const roles = LEVEL_ROLES[level] || [];
  const dim = !editable;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => load(true)}
            tintColor={COLORS.primaryLight}
          />
        }
      >
        <LinearGradient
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
          <Text style={styles.heroTitle}>Charge Rates</Text>
          <Text style={styles.heroSub}>
            View and edit charge rates by job level and state.
          </Text>
        </LinearGradient>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color={COLORS.primaryLight} />
            <Text style={styles.stateTitle}>Loading charge rates…</Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.danger} />
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.stateCard}>
            <Info size={22} color={COLORS.textMuted} />
            <Text style={styles.stateTitle}>No charge rates found</Text>
          </View>
        ) : (
          rows.map((row) => {
            const lvl = String(row.level);
            const rowStates = parseStates(row.state);
            return (
              <View key={row.id} style={styles.rateCard}>
                <View style={styles.rateTop}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.rateTitle}>{row.title}</Text>
                    <Text style={styles.rateSub}>Client charge</Text>
                  </View>
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => openModal(row, false)}
                    >
                      <Eye size={17} color={COLORS.text} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => openModal(row, true)}
                    >
                      <Pencil size={17} color={COLORS.text} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.levelRow}>
                  <View style={styles.levelPill}>
                    <Text style={styles.levelPillText}>Level {lvl}</Text>
                  </View>
                </View>
                <Text style={styles.rolesText}>
                  {(LEVEL_ROLES[lvl] || []).join("  •  ")}
                </Text>

                <View style={styles.pillWrap}>
                  {rowStates.map((c) => (
                    <View key={c} style={styles.statePill}>
                      <Text style={styles.statePillText}>{stateName(c)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
   

      {/* ───────── VIEW / EDIT MODAL ───────── */}
      <Modal
        visible={!!selected}
        animationType="slide"
        transparent
        onRequestClose={closeModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalSheet}>
            <LinearGradient
              colors={[COLORS.heroBg1, COLORS.heroBg2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.modalHeader}
            >
             
              <Text style={styles.modalTitle}>
                {editable ? "Edit Charge Rate Details" : "Charge Rate Details"}
              </Text>
              <TouchableOpacity style={styles.modalClose} onPress={closeModal}>
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </LinearGradient>

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 14, paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* General information */}
              <View style={styles.section}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionIcon}>
                    <Info size={13} color="#fff" />
                  </View>
                  <Text style={styles.sectionTitle}>General Information</Text>
                </View>

                <Text style={styles.label}>TITLE / ROLE NAME *</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  editable={editable}
                  placeholder="Level 1 Charge Rate"
                  placeholderTextColor={COLORS.textMuted}
                  style={[styles.input, dim && styles.inputDim]}
                />

                {/* Position */}
                <Text style={styles.label}>POSITION / CATEGORY</Text>
                <TouchableOpacity
                  style={[
                    styles.input,
                    styles.selectRow,
                    dim && styles.inputDim,
                    openDropdown === "position" && styles.inputActive,
                  ]}
                  disabled={!editable}
                  activeOpacity={0.8}
                  onPress={() =>
                    setOpenDropdown(
                      openDropdown === "position" ? null : "position",
                    )
                  }
                >
                  <Text style={styles.selectText}>
                    {POSITIONS.find((p) => p.value === position)?.label ||
                      position}
                  </Text>
                  {editable && (
                    <ChevronDown size={16} color={COLORS.primaryLight} />
                  )}
                </TouchableOpacity>
                {openDropdown === "position" && (
                  <View style={styles.dropdown}>
                    {POSITIONS.map((p) => (
                      <TouchableOpacity
                        key={p.value}
                        style={styles.option}
                        onPress={() => {
                          setPosition(p.value);
                          setOpenDropdown(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            position === p.value && styles.optionTextActive,
                          ]}
                        >
                          {p.label}
                        </Text>
                        {position === p.value && (
                          <Check size={15} color={COLORS.primaryLight} />
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Job level */}
                <Text style={styles.label}>JOB LEVEL *</Text>
                <TouchableOpacity
                  style={[
                    styles.input,
                    styles.selectRow,
                    dim && styles.inputDim,
                    openDropdown === "level" && styles.inputActive,
                  ]}
                  disabled={!editable}
                  activeOpacity={0.8}
                  onPress={() =>
                    setOpenDropdown(openDropdown === "level" ? null : "level")
                  }
                >
                  <Text style={styles.selectText}>Level {level}</Text>
                  {editable && (
                    <ChevronDown size={16} color={COLORS.primaryLight} />
                  )}
                </TouchableOpacity>
                {openDropdown === "level" && (
                  <View style={styles.dropdown}>
                    {LEVELS.map((l) => (
                      <TouchableOpacity
                        key={l}
                        style={styles.option}
                        onPress={() => {
                          setLevel(l);
                          setOpenDropdown(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            level === l && styles.optionTextActive,
                          ]}
                        >
                          Level {l}
                        </Text>
                        {level === l && (
                          <Check size={15} color={COLORS.primaryLight} />
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* States (multi) */}
                <Text style={styles.label}>
                  LOCATION STATE * (MULTI-SELECT)
                </Text>
                <TouchableOpacity
                  style={[
                    styles.input,
                    styles.selectRow,
                    dim && styles.inputDim,
                    openDropdown === "state" && styles.inputActive,
                  ]}
                  disabled={!editable}
                  activeOpacity={0.8}
                  onPress={() =>
                    setOpenDropdown(openDropdown === "state" ? null : "state")
                  }
                >
                  <View style={styles.chipWrap}>
                    {states.length === 0 ? (
                      <Text style={{ color: COLORS.textMuted, fontSize: 14 }}>
                        Select states...
                      </Text>
                    ) : (
                      states.map((c) => (
                        <View key={c} style={styles.chip}>
                          <Text style={styles.chipText}>
                            {stateName(c)} ({c})
                          </Text>
                          {editable && (
                            <TouchableOpacity
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              onPress={() => toggleState(c)}
                            >
                              <X size={12} color={COLORS.textSecondary} />
                            </TouchableOpacity>
                          )}
                        </View>
                      ))
                    )}
                  </View>
                  {editable && (
                    <ChevronDown size={16} color={COLORS.primaryLight} />
                  )}
                </TouchableOpacity>
                {openDropdown === "state" && (
                  <View style={styles.dropdown}>
                    {STATES.map((s) => {
                      const on = states.includes(s.code);
                      return (
                        <TouchableOpacity
                          key={s.code}
                          style={styles.option}
                          onPress={() => toggleState(s.code)}
                        >
                          <View
                            style={[styles.checkbox, on && styles.checkboxOn]}
                          >
                            {on && <Check size={12} color="#fff" />}
                          </View>
                          <Text
                            style={[
                              styles.optionText,
                              on && styles.optionTextActive,
                            ]}
                          >
                            {s.name} ({s.code})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {/* Roles for the chosen level */}
                <View style={styles.rolesBox}>
                  <View style={styles.rolesHeader}>
                    <Layers size={15} color={COLORS.primaryLight} />
                    <Text style={styles.rolesHeading}>
                      Roles included in Level {level} (selected during Job Post
                      to calculate level):
                    </Text>
                  </View>
                  <View style={styles.levelPill}>
                    <Text style={styles.levelPillText}>Level {level}</Text>
                  </View>
                  <View style={styles.roleChipWrap}>
                    {roles.map((r) => (
                      <View key={r} style={styles.roleChip}>
                        <Check size={13} color={COLORS.success} />
                        <Text style={styles.roleChipText}>{r}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              {/* Charge rates */}
              <View style={styles.section}>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.sectionIcon}>
                    <Clock size={13} color="#fff" />
                  </View>
                  <Text style={styles.sectionTitle}>Charge Rates</Text>
                </View>

                <View style={styles.rateHeadRow}>
                  <Text style={[styles.rateHead, { flex: 1 }]}>TIME SLOT</Text>
                  <Text style={[styles.rateHead, styles.rateCol]}>
                    METRO ($)
                  </Text>
                  <Text style={[styles.rateHead, styles.rateCol]}>
                    REGIONAL ($)
                  </Text>
                </View>

                {SLOTS.map((slot, i) => (
                  <View key={slot.label} style={styles.rateRow}>
                    <Text style={styles.slotLabel}>{slot.label}</Text>
                    {(["metro", "reg"] as const).map((col) => (
                      <View
                        key={col}
                        style={[
                          styles.moneyInput,
                          styles.rateCol,
                          dim && styles.inputDim,
                        ]}
                      >
                        <Text style={styles.dollar}>$</Text>
                        <TextInput
                          value={rates[i]?.[col] ?? ""}
                          onChangeText={(t) => setRate(i, col, t)}
                          editable={editable}
                          keyboardType="decimal-pad"
                          placeholder="0.00"
                          placeholderTextColor={COLORS.textMuted}
                          style={styles.moneyText}
                        />
                      </View>
                    ))}
                  </View>
                ))}
              </View>

              {formError && (
                <View style={styles.errorBox}>
                  <Info size={15} color={COLORS.danger} />
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={closeModal}
                disabled={saving}
              >
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
              {editable && (
                <TouchableOpacity
                  style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Changes</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 12, paddingBottom: 90, paddingTop: 20 },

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
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },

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

  rateCard: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  rateTop: { flexDirection: "row", alignItems: "flex-start" },
  rateTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  rateSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: "row", gap: 8 },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  levelRow: { flexDirection: "row", marginTop: 12 },
  levelPill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  levelPillText: {
    color: COLORS.primaryLight,
    fontSize: 12,
    fontWeight: "700",
  },
  rolesText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  statePill: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statePillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },

  // modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    height: "92%",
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
  modalTitle: { flex: 1, color: COLORS.text, fontSize: 16, fontWeight: "800" },
  modalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingBottom: 10,
    marginBottom: 4,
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
  inputDim: { opacity: 0.75 },
  inputActive: { borderColor: COLORS.primaryLight },
  selectRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  selectText: { flex: 1, color: COLORS.text, fontSize: 14 },
  dropdown: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    marginTop: 6,
    overflow: "hidden",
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
  optionTextActive: { color: COLORS.primaryLight, fontWeight: "700" },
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
  chipWrap: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { color: COLORS.text, fontSize: 12 },

  rolesBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    gap: 10,
  },
  rolesHeader: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  rolesHeading: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "700",
    lineHeight: 18,
  },
  roleChipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  roleChipText: { color: COLORS.textSecondary, fontSize: 12 },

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
  rateCol: { width: 96, marginLeft: 8 },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(98,97,97,0.25)",
  },
  slotLabel: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: "600" },
  moneyInput: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingLeft: 10,
  },
  dollar: { color: COLORS.textMuted, fontSize: 13, fontWeight: "700" },
  moneyText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(248,113,113,0.12)",
    borderRadius: 10,
    padding: 12,
  },
  errorText: { flex: 1, color: COLORS.danger, fontSize: 12, fontWeight: "600" },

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
    flex: 1.3,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
});
