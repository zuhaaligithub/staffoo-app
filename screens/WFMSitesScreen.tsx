import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Keyboard,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  MapPin,
  Check,
  FileText,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "./axiosInterceptor";
import { BASE_URL } from "../services/authApi";
import BottomTab from "./BottomTab";

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "#312f2f",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166,190,78,0.16)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  danger: "#F87171",
  warning: "#F5A623",
  blue: "#4B9EF5",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

const PER_PAGE = 20;

const STATE_COLORS: Record<string, string> = {
  vic: COLORS.blue,
  nsw: COLORS.lime,
  qld: COLORS.warning,
  tas: COLORS.success,
  wa: "#A78BFA",
  sa: "#D9792B",
  act: COLORS.primaryLight,
  nt: "#8C9BB5",
};

type Site = {
  id: number;
  site_name: string;
  site_description?: string | null;
  state?: string | null;
  signin_radius?: number | string | null;
  [k: string]: any;
};

type Meta = {
  current_page: number;
  last_page: number;
  total: number;
  from: number | null;
  to: number | null;
};

const addressOf = (s: Site) =>
  s.site_address ?? s.address ?? s.location ?? s.site_location ?? "";

/** [1, 2, "…", 4] style page list */
const pageList = (cur: number, last: number): (number | string)[] => {
  if (last <= 5) return Array.from({ length: last }, (_, i) => i + 1);
  const out: (number | string)[] = [1];
  if (cur > 3) out.push("…");
  for (let p = Math.max(2, cur - 1); p <= Math.min(last - 1, cur + 1); p++)
    out.push(p);
  if (cur < last - 2) out.push("…");
  out.push(last);
  return out;
};

const getHeaders = async () => {
  const token = await AsyncStorage.getItem("@auth_token");
  return { Authorization: `Bearer ${token}` };
};

/* ───────────── Site card ───────────── */
function SiteCard({
  site,
  onSaved,
}: {
  site: Site;
  onSaved: (id: number, radius: number) => void;
}) {
  const original = String(site.signin_radius ?? "");
  const [radius, setRadius] = useState(original);
  const [saving, setSaving] = useState(false);

  // keep in sync when the page reloads
  useEffect(
    () => setRadius(String(site.signin_radius ?? "")),
    [site.signin_radius],
  );

  const current = Number(original) || 0;
  const entered = radius.trim() === "" ? NaN : Number(radius);
  // Radius can only be INCREASED, never decreased
  const tooLow = Number.isFinite(entered) && entered < current;
  const changed = Number.isFinite(entered) && entered > current;
  const state = (site.state || "").toLowerCase();
  const stateColor = STATE_COLORS[state] || COLORS.textSecondary;
  const address = addressOf(site);

  /* ----- POST update_site_radius/{id}  { signin_radius } ----- */
  const save = async () => {
    const value = Number(radius);
    if (!Number.isFinite(value) || value <= 0) {
      Toast.show({
        type: "error",
        text1: "Enter a valid radius",
        position: "bottom",
      });
      return;
    }
    if (value <= current) {
      Toast.show({
        type: "error",
        text1: `Sign-in radius can only be increased (current: ${current}m)`,
        position: "bottom",
      });
      return;
    }
    Keyboard.dismiss();
    setSaving(true);
    try {
      const res = await axios.post(
        `${BASE_URL}/update_site_radius/${site.id}`,
        { signin_radius: value },
        { headers: await getHeaders() },
      );
      Toast.show({
        type: res.data?.success === false ? "error" : "success",
        text1: res.data?.message || "Sign-in radius updated",
        position: "bottom",
      });
      if (res.data?.success !== false) onSaved(site.id, value);
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || "Failed to update radius",
        position: "bottom",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.pin}>
          <MapPin size={18} color={COLORS.lime} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.siteName}>{site.site_name}</Text>
          <Text style={styles.siteDesc} numberOfLines={2}>
            {site.site_description || "—"}
          </Text>
        </View>
        {state ? (
          <View style={[styles.stateChip, { borderColor: stateColor }]}>
            <Text style={[styles.stateChipText, { color: stateColor }]}>
              {state.toUpperCase()}
            </Text>
          </View>
        ) : null}
      </View>

      {address ? (
        <View style={styles.addressRow}>
          <FileText size={13} color={COLORS.textMuted} />
          <Text style={styles.addressText}>{address}</Text>
        </View>
      ) : null}

      <View style={styles.radiusRow}>
        <Text style={styles.radiusLabel}>SIGN-IN RADIUS</Text>
        <View style={styles.radiusRight}>
          <TextInput
            style={[
              styles.radiusInput,
              changed && { borderColor: COLORS.lime },
              tooLow && { borderColor: COLORS.danger },
            ]}
            onEndEditing={() => {
              if (tooLow) setRadius(original);
            }}
            value={radius}
            onChangeText={(t) => setRadius(t.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            maxLength={5}
            selectTextOnFocus
          />
          {changed ? (
            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={save}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#050807" />
              ) : (
                <Check size={18} color="#050807" strokeWidth={3} />
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      {tooLow ? (
        <Text style={styles.radiusHint}>
          Radius can only be increased (current: {current}m)
        </Text>
      ) : null}
    </View>
  );
}

/* ───────────── Screen ───────────── */
export default function WFMSitesScreen({ navigation }: { navigation: any }) {
  const [sites, setSites] = useState<Site[]>([]);
  const [meta, setMeta] = useState<Meta>({
    current_page: 1,
    last_page: 1,
    total: 0,
    from: null,
    to: null,
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  /* ----- GET get-sites?page=&per_page=&limit= ----- */
  const fetchSites = useCallback(async (page: number) => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/get-sites`, {
        headers: await getHeaders(),
        params: { page, per_page: PER_PAGE, limit: PER_PAGE },
      });
      const p = res.data?.data;
      setSites(p?.data || []);
      setMeta({
        current_page: p?.current_page ?? page,
        last_page: p?.last_page ?? 1,
        total: p?.total ?? 0,
        from: p?.from ?? null,
        to: p?.to ?? null,
      });
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: e?.response?.data?.message || "Failed to load sites",
        position: "bottom",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSites(1);
  }, [fetchSites]);

  const onSaved = (id: number, radius: number) =>
    setSites((prev) =>
      prev.map((s) => (s.id === id ? { ...s, signin_radius: radius } : s)),
    );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter((s) =>
      [s.site_name, s.site_description, addressOf(s), s.state]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [sites, query]);

  const go = (p: number) => {
    if (p < 1 || p > meta.last_page || p === meta.current_page) return;
    fetchSites(p);
  };

  const header = (
    <>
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
          <View style={styles.dot} />
          <Text style={styles.eyebrow}>SITES</Text>
        </View>
        <Text style={styles.heroTitle}>Sites</Text>
        <Text style={styles.heroSub}>
          View sites and manage their sign-in radius.
        </Text>
        <View style={styles.totalChip}>
          <Text style={styles.chipLabel}>TOTAL SITES</Text>
          <Text style={styles.chipValue}>{meta.total}</Text>
        </View>
      </GradientBox>

      <View style={styles.searchBox}>
        <Search size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search sites on this page..."
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
        />
      </View>
    </>
  );

  const footer = (
    <View style={styles.pager}>
      <Text style={styles.showing}>
        {meta.total
          ? `Showing ${meta.from} to ${meta.to} of ${meta.total} records`
          : ""}
      </Text>
      <View style={styles.pagerRow}>
        <TouchableOpacity
          style={[
            styles.pageBtn,
            meta.current_page === 1 && styles.pageDisabled,
          ]}
          disabled={meta.current_page === 1}
          onPress={() => go(meta.current_page - 1)}
        >
          <ChevronLeft size={14} color={COLORS.text} />
          <Text style={styles.pageText}>Prev</Text>
        </TouchableOpacity>

        {pageList(meta.current_page, meta.last_page).map((p, i) =>
          typeof p === "string" ? (
            <Text key={"e" + i} style={styles.ellipsis}>
              …
            </Text>
          ) : (
            <TouchableOpacity
              key={p}
              style={[
                styles.pageNum,
                p === meta.current_page && styles.pageNumActive,
              ]}
              onPress={() => go(p)}
            >
              <Text
                style={[
                  styles.pageText,
                  p === meta.current_page && { color: "#050807" },
                ]}
              >
                {p}
              </Text>
            </TouchableOpacity>
          ),
        )}

        <TouchableOpacity
          style={[
            styles.pageBtn,
            meta.current_page === meta.last_page && styles.pageDisabled,
          ]}
          disabled={meta.current_page === meta.last_page}
          onPress={() => go(meta.current_page + 1)}
        >
          <Text style={styles.pageText}>Next</Text>
          <ChevronRight size={14} color={COLORS.text} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <FlatList
        data={loading ? [] : shown}
        keyExtractor={(s) => String(s.id)}
        renderItem={({ item }) => <SiteCard site={item} onSaved={onSaved} />}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              color={COLORS.lime}
              size="large"
              style={{ marginTop: 40 }}
            />
          ) : (
            <Text style={styles.empty}>No sites found.</Text>
          )
        }
        ListFooterComponent={loading ? null : footer}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? 20 : 0,
  },
  hero: {
    borderRadius: 28,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  topRow: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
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
  heroTitle: { color: COLORS.text, fontSize: 24, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 0 },
  totalChip: {
    alignSelf: "flex-start",
    marginTop: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  chipLabel: {
    color: COLORS.textSecondary,
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 1,
  },
  chipValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 1,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginVertical: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    paddingVertical: 10,
    marginLeft: 8,
  },

  card: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 22,
    padding: 14,
    marginBottom: 8,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  pin: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.limeGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  siteName: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  siteDesc: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  stateChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: COLORS.surface,
  },
  stateChipText: { fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  addressRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    alignItems: "flex-start",
  },
  addressText: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 10,
    lineHeight: 16,
  },

  radiusInput: {
    minWidth: 74,
    textAlign: "center",
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  radiusHint: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
    textAlign: "right",
    marginTop: 6,
  },
  saveBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.lime,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 40,
    fontSize: 15,
  },

  pager: { marginTop: 8, alignItems: "center" },
  showing: { color: COLORS.textMuted, fontSize: 12, marginBottom: 10 },
  pagerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  pageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pageDisabled: { opacity: 0.4 },
  pageNum: {
    minWidth: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pageNumActive: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  pageText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },
  ellipsis: {
    color: COLORS.textMuted,
    fontWeight: "800",
    paddingHorizontal: 2,
  },
  radiusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end", // ← space-between ki jagah
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  radiusLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  radiusRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
