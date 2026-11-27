import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import axios from "axios";
import Toast from "react-native-toast-message";
import LinearGradient from "react-native-linear-gradient";
import {
  UserCheck,
  UserPlus,
  IdCard,
  Mail,
  Phone,
  MapPin,
  Calendar,
  ChevronDown,
  Radio,
  Users,
  Send,
  Crosshair,
  Info,
} from "lucide-react-native";
import { BASE_URL, getAuthToken, registerUser } from "../services/authApi";

// ─────────────────────────────────────────────────────────────────────────────
// CONFIG - change here if your backend uses different names
// ─────────────────────────────────────────────────────────────────────────────
// List of staff the admin can assign a job to ("Assign to Staff")
export const ADMIN_STAFF_ENDPOINT = "/get-contractor-active-staff/1";

// ─── Theme (same palette as CreateJobScreen) ────────────────────────────────
const COLORS = {
  background: "#070B0A",
  surface: "#0F1614",
  card: "#141E1C",
  cardBorder: "rgba(8, 127, 114, 0.22)",
  teal: "#087F72",
  tealDark: "#055950",
  tealGlow: "rgba(8, 127, 114, 0.25)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166, 190, 78, 0.20)",
  text: "#FFFFFF",
  textSecondary: "#A3B8B4",
  textMuted: "#607571",
  danger: "#FF5252",
  success: "#34C88A",
};
const RAISED_BG = "rgba(255, 255, 255, 0.04)";
const RAISED_BORDER = "rgba(255, 255, 255, 0.10)";

const NO_CLIENT_KEY = "__none__";
const ADD_CLIENT_KEY = "__add__";
const MANUAL_SITE_KEY = "__manual__";

// ─── Small helpers ──────────────────────────────────────────────────────────
const initials = (name: string = ""): string => {
  const p = name.trim().split(" ").filter(Boolean);
  if (p.length === 0) return "U";
  if (p.length === 1) return p[0].charAt(0).toUpperCase();
  return (p[0].charAt(0) + p[p.length - 1].charAt(0)).toUpperCase();
};

const fmtDate = (iso?: string): string => {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "N/A";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
};

const authHeaders = async () => {
  const token = await getAuthToken();
  return { Authorization: `Bearer ${token}` };
};

// ─── Generic dropdown (select box + optional search + option list) ──────────
type Option = {
  key: string;
  label: string;
  sub?: string;
  accent?: boolean; // green action row such as "+ Add New Client"
};

const Dropdown = ({
  valueLabel,
  placeholder,
  open,
  onToggle,
  options,
  selectedKey,
  onPick,
  searchable,
  searchPlaceholder,
  loading,
  emptyText = "No results",
  valueAccent,
  ValueIcon,
}: {
  valueAccent?: boolean;
  ValueIcon?: any;
  valueLabel: string;
  placeholder?: string;
  open: boolean;
  onToggle: () => void;
  options: Option[];
  selectedKey?: string | null;
  onPick: (key: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  loading?: boolean;
  emptyText?: string;
}) => {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.accent ||
        o.label.toLowerCase().includes(q) ||
        (o.sub || "").toLowerCase().includes(q),
    );
  }, [options, query]);

  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onToggle}
        style={[styles.selectBox, open && styles.selectBoxOpen]}
      >
        {open && searchable ? (
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder={searchPlaceholder || "Type to search..."}
            placeholderTextColor={COLORS.textMuted}
            style={styles.selectInput}
          />
        ) : (
          <View style={styles.valueRow}>
            {!!ValueIcon && (
              <ValueIcon
                size={16}
                color={COLORS.lime}
                style={{ marginRight: 8 }}
              />
            )}
            <Text
              style={[
                styles.selectValue,
                !valueLabel && { color: COLORS.textMuted },
                valueAccent && { color: COLORS.lime, fontWeight: "700" },
              ]}
              numberOfLines={1}
            >
              {valueLabel || placeholder || "Select"}
            </Text>
          </View>
        )}
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.teal} />
        ) : (
          <ChevronDown size={18} color={COLORS.textSecondary} />
        )}
      </TouchableOpacity>

      {open && (
        <View style={styles.optionList}>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 260 }}
          >
            {filtered.length === 0 ? (
              <Text style={styles.emptyOption}>{emptyText}</Text>
            ) : (
              filtered.map((o) => {
                const selected = o.key === selectedKey;
                return (
                  <TouchableOpacity
                    key={o.key}
                    activeOpacity={0.8}
                    onPress={() => onPick(o.key)}
                    style={[
                      styles.option,
                      selected && styles.optionSelected,
                      o.accent && styles.optionAccent,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && { color: "#fff" },
                        o.accent && { color: COLORS.lime, fontWeight: "700" },
                      ]}
                      numberOfLines={1}
                    >
                      {o.label}
                    </Text>
                    {!!o.sub && (
                      <Text style={styles.optionSub} numberOfLines={1}>
                        {o.sub}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 1) Client picker + create client + client profile + response site
// ─────────────────────────────────────────────────────────────────────────────
export const AdminClientSection = ({
  client,
  onClientChange,
  onSiteSelect,
  onManualLocation,
  onManualChange,
}: {
  client: any | null;
  onClientChange: (client: any | null) => void;
  onSiteSelect: (site: any) => void;
  onManualLocation?: () => void;
  onManualChange?: (manual: boolean) => void;
}) => {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [detail, setDetail] = useState<any | null>(null);
  const [sites, setSites] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [siteOpen, setSiteOpen] = useState(false);
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [manualSelected, setManualSelected] = useState(false);

  useEffect(() => {
    onManualChange?.(manualSelected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualSelected]);

  // create-client form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchCustomers = useCallback(async (): Promise<any[]> => {
    setLoadingCustomers(true);
    try {
      const res = await axios.get(`${BASE_URL}/admin/get-customers`, {
        headers: await authHeaders(),
      });
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setCustomers(list);
      return list;
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: "Could not load clients",
        text2: e?.response?.data?.message || e?.message,
        position: "bottom",
      });
      return [];
    } finally {
      setLoadingCustomers(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // Load client profile + sites whenever the selected client changes
  useEffect(() => {
    setSelectedSiteId(null);
    setManualSelected(false);
    setSiteOpen(false);
    if (!client?.id) {
      setDetail(null);
      setSites([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingDetail(true);
      try {
        const res = await axios.get(
          `${BASE_URL}/admin/customers-detail/${client.id}`,
          { headers: await authHeaders() },
        );
        if (cancelled) return;
        const d = res.data?.data || {};
        setDetail(d.customer || null);
        setSites(Array.isArray(d.sites) ? d.sites : d.customer?.sites || []);
      } catch (e: any) {
        if (cancelled) return;
        setDetail(null);
        setSites([]);
        Toast.show({
          type: "error",
          text1: "Could not load client details",
          text2: e?.response?.data?.message || e?.message,
          position: "bottom",
        });
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [client?.id]);

  const clientOptions: Option[] = useMemo(
    () => [
      { key: NO_CLIENT_KEY, label: "No Client (Standard Flow)" },
      { key: ADD_CLIENT_KEY, label: "+ Add New Client", accent: true },
      ...customers.map((c) => ({
        key: String(c.id),
        label: `${c.name} (${c.id})`,
      })),
    ],
    [customers],
  );

  const clientValueLabel = creating
    ? "+ Add New Client"
    : client
    ? `${client.name} (${client.id})`
    : "No Client (Standard Flow)";

  const clientSelectedKey = creating
    ? ADD_CLIENT_KEY
    : client
    ? String(client.id)
    : NO_CLIENT_KEY;

  const pickClient = (key: string) => {
    setClientOpen(false);
    if (key === ADD_CLIENT_KEY) {
      setCreating(true);
      onClientChange(null);
      return;
    }
    setCreating(false);
    if (key === NO_CLIENT_KEY) {
      onClientChange(null);
      return;
    }
    const c = customers.find((x) => String(x.id) === key);
    if (c) onClientChange(c);
  };

  const resetCreateForm = () => {
    setNewName("");
    setNewEmail("");
    setNewPhone("");
    setNewPassword("");
  };

  const createClient = async () => {
    if (saving) return;
    const name = newName.trim();
    const email = newEmail.trim().toLowerCase();
    const phone = newPhone.trim();

    if (!name)
      return Toast.show({ type: "error", text1: "Full name is required" });
    if (!email || !email.includes("@"))
      return Toast.show({ type: "error", text1: "Valid email is required" });
    if (!phone)
      return Toast.show({ type: "error", text1: "Phone is required" });
    if (!/^(?=.*[A-Za-z])(?=.*[\W_]).{8,}$/.test(newPassword)) {
      return Toast.show({
        type: "error",
        text1: "Weak Password",
        text2: "At least 8 characters, 1 letter and 1 special character",
      });
    }

    setSaving(true);
    try {
      await registerUser({
        name,
        email,
        password: newPassword,
        password_confirmation: newPassword,
        user_type: "customer",
        phone,
      } as any);

      Toast.show({
        type: "success",
        text1: "Client created",
        position: "bottom",
      });

      const list = await fetchCustomers();
      const created = list.find(
        (c) => String(c.email || "").toLowerCase() === email,
      );
      resetCreateForm();
      setCreating(false);
      if (created) onClientChange(created);
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: "Could not create client",
        text2: e?.response?.data?.message || e?.message || "Please try again",
        position: "bottom",
      });
    } finally {
      setSaving(false);
    }
  };

  const siteKey = (s: any, i: number) => String(s?.id ?? i);

  const siteOptions: Option[] = useMemo(
    () => [
      {
        key: MANUAL_SITE_KEY,
        label: "+ Enter New Location Manually (Use Map)",
        accent: true,
      },
      ...sites.map((s, i) => ({
        key: siteKey(s, i),
        label: s.site_name || s.address || `Site ${i + 1}`,
        sub: s.address || s.site_address || s.location || undefined,
      })),
    ],
    [sites],
  );

  const selectedSite = sites.find((s, i) => siteKey(s, i) === selectedSiteId);

  const pickSite = (key: string) => {
    setSiteOpen(false);
    if (key === MANUAL_SITE_KEY) {
      setSelectedSiteId(null);
      setManualSelected(true);
      onManualLocation?.();
      return;
    }
    setManualSelected(false);
    setSelectedSiteId(key);
    const site = sites.find((s, i) => siteKey(s, i) === key);
    if (site) onSiteSelect(site);
  };

  const profile = detail || client;

  return (
    <View>
      {/* Select Client */}
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <UserCheck size={18} color={COLORS.teal} />
          <Text style={styles.cardTitle}>Select Client</Text>
        </View>
        <Dropdown
          valueLabel={clientValueLabel}
          open={clientOpen}
          onToggle={() => setClientOpen((v) => !v)}
          options={clientOptions}
          selectedKey={clientSelectedKey}
          onPick={pickClient}
          loading={loadingCustomers}
          searchable
          searchPlaceholder="Search clients..."
          emptyText="No clients found"
        />
      </View>

      {/* Create New Client */}
      {creating && (
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <UserPlus size={18} color={COLORS.teal} />
            <Text style={styles.cardTitle}>Create New Client</Text>
          </View>

          <Text style={styles.fieldLabel}>
            Full Name <Text style={styles.req}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            value={newName}
            onChangeText={setNewName}
            placeholder="Client name"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.fieldLabel}>
            Email <Text style={styles.req}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder="email@example.com"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.fieldLabel}>
            Phone <Text style={styles.req}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            value={newPhone}
            onChangeText={setNewPhone}
            placeholder="Phone number"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="phone-pad"
          />

          <Text style={styles.fieldLabel}>
            Password <Text style={styles.req}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Create a password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            autoCapitalize="none"
          />

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.btnOutline}
              activeOpacity={0.8}
              onPress={() => {
                resetCreateForm();
                setCreating(false);
              }}
              disabled={saving}
            >
              <Text style={styles.btnOutlineText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1.4, borderRadius: 12, overflow: "hidden" }}
              activeOpacity={0.85}
              onPress={createClient}
              disabled={saving}
            >
              <LinearGradient
                colors={[COLORS.teal, COLORS.tealDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnGradient}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.btnPrimaryText}>Create and Continue</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Client Profile + Response Site */}
      {!creating && !!client && (
        <>
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <IdCard size={18} color={COLORS.teal} />
              <Text style={styles.cardTitle}>Client Profile</Text>
            </View>

            {loadingDetail && !detail ? (
              <ActivityIndicator
                color={COLORS.teal}
                style={{ marginVertical: 20 }}
              />
            ) : (
              <>
                <View style={styles.profileTop}>
                  <View style={styles.profileAvatar}>
                    <Text style={styles.profileAvatarText}>
                      {initials(profile?.name)}
                    </Text>
                    {!!profile?.is_online && <View style={styles.onlineDot} />}
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.profileName} numberOfLines={1}>
                      {profile?.name}
                    </Text>
                    <View style={styles.badgeRow}>
                      {String(profile?.is_email_approved) === "1" && (
                        <Text style={styles.badge}>Email Verified</Text>
                      )}
                      {!!profile?.is_online && (
                        <Text style={styles.badge}>● Online</Text>
                      )}
                      {!!profile?.is_active && (
                        <Text style={styles.badge}>Active</Text>
                      )}
                    </View>
                  </View>
                </View>

                <View style={styles.infoGrid}>
                  <InfoTile
                    Icon={Mail}
                    label="EMAIL"
                    value={profile?.email || "N/A"}
                  />
                  <InfoTile
                    Icon={Phone}
                    label="PHONE"
                    value={profile?.phone || profile?.customer?.phone || "N/A"}
                  />
                  <InfoTile
                    Icon={MapPin}
                    label="LOCATION"
                    value={`${profile?.city || "N/A"}, ${
                      profile?.state || "N/A"
                    }`}
                  />
                  <InfoTile
                    Icon={Calendar}
                    label="MEMBER SINCE"
                    value={fmtDate(profile?.created_at)}
                  />
                </View>
              </>
            )}
          </View>

          <View style={styles.card}>
            <View
              style={[styles.headerRow, { justifyContent: "space-between" }]}
            >
              <View style={styles.headerRowInner}>
                <MapPin size={18} color={COLORS.teal} />
                <Text style={styles.cardTitle}>Select Response Site</Text>
              </View>
              <Text style={styles.countPill}>
                {sites.length} Sites Available
              </Text>
            </View>

            <Text style={styles.sectionLabel}>SEARCH & CHOOSE LOCATION</Text>
            <Dropdown
              valueLabel={
                manualSelected
                  ? "+ Enter New Location Manually (Use Map)"
                  : selectedSite?.site_name || ""
              }
              valueAccent={manualSelected}
              ValueIcon={manualSelected ? Crosshair : undefined}
              placeholder="Type to search sites..."
              open={siteOpen}
              onToggle={() => setSiteOpen((v) => !v)}
              options={siteOptions}
              selectedKey={manualSelected ? MANUAL_SITE_KEY : selectedSiteId}
              onPick={pickSite}
              searchable
              searchPlaceholder="Type to search sites..."
              loading={loadingDetail}
              emptyText="No sites found"
            />

            {manualSelected && (
              <View style={styles.manualBox}>
                <View style={styles.manualTitleRow}>
                  <Crosshair size={16} color={COLORS.lime} />
                  <Text style={styles.manualTitle}>Manual Entry Selected</Text>
                </View>
                <Text style={styles.manualDesc}>
                  Use the map below to drop a pin and define your custom
                  address.
                </Text>
              </View>
            )}
          </View>
        </>
      )}
    </View>
  );
};

const InfoTile = ({
  Icon,
  label,
  value,
}: {
  Icon: any;
  label: string;
  value: string;
}) => (
  <View style={styles.infoTile}>
    <View style={styles.infoIcon}>
      <Icon size={16} color={COLORS.teal} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  </View>
);

// ─────────────────────────────────────────────────────────────────────────────
// 2) Job posting method (Broadcast / Assign to staff) + Back / Post Job
// ─────────────────────────────────────────────────────────────────────────────
export type PostingMethod = "broadcast" | "assign";

export const AdminPostSection = ({
  assignDisabled,
  method,
  onMethodChange,
  staffId,
  onStaffChange,
  posting,
  onPost,
  onBack,
}: {
  assignDisabled?: boolean;
  method: PostingMethod;
  onMethodChange: (m: PostingMethod) => void;
  staffId: number | null;
  onStaffChange: (id: number | null) => void;
  posting: boolean;
  onPost: () => void;
  onBack: () => void;
}) => {
  const [staff, setStaff] = useState<any[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffLoaded, setStaffLoaded] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);

  useEffect(() => {
    if (method !== "assign" || staffLoaded) return;
    (async () => {
      setLoadingStaff(true);
      try {
        const res = await axios.get(`${BASE_URL}${ADMIN_STAFF_ENDPOINT}`, {
          headers: await authHeaders(),
        });
        const d = res.data;
        const list =
          (Array.isArray(d?.data) && d.data) ||
          (Array.isArray(d?.data?.data) && d.data.data) ||
          (Array.isArray(d?.guards) && d.guards) ||
          (Array.isArray(d?.staff) && d.staff) ||
          (Array.isArray(d) && d) ||
          [];
        setStaff(list);
        setStaffLoaded(true);
      } catch (e: any) {
        Toast.show({
          type: "error",
          text1: "Could not load staff",
          text2: e?.response?.data?.message || e?.message,
          position: "bottom",
        });
      } finally {
        setLoadingStaff(false);
      }
    })();
  }, [method, staffLoaded]);

  const staffOptions: Option[] = useMemo(
    () =>
      staff.map((s) => ({
        key: String(s.id),
        label: s.name || `Staff ${s.id}`,
        sub: s.email || undefined,
      })),
    [staff],
  );

  const selectedStaff = staff.find((s) => s.id === staffId);

  return (
    <View>
      <View style={styles.methodCard}>
        <View style={styles.headerRow}>
          <Users size={18} color={COLORS.teal} />
          <Text style={styles.cardTitle}>Job Posting Method</Text>
        </View>

        <View style={styles.methodRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => onMethodChange("broadcast")}
            style={[
              styles.methodOption,
              method === "broadcast" && styles.methodOptionActive,
            ]}
          >
            <View style={styles.methodTitleRow}>
              <Radio size={16} color={COLORS.teal} />
              <Text style={styles.methodTitle}>Broadcast Job</Text>
            </View>
            <Text style={styles.methodDesc}>
              Job will be available for all eligible staff to apply.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={!!assignDisabled}
            onPress={() => onMethodChange("assign")}
            style={[
              styles.methodOption,
              method === "assign" &&
                !assignDisabled &&
                styles.methodOptionActive,
              !!assignDisabled && styles.methodOptionDisabled,
            ]}
          >
            <View style={styles.methodTitleRow}>
              <UserCheck size={16} color={COLORS.teal} />
              <Text style={styles.methodTitle}>Assign to Staff</Text>
            </View>
            {assignDisabled ? (
              <View style={styles.disabledRow}>
                <Info
                  size={14}
                  color={COLORS.danger}
                  style={{ marginTop: 2 }}
                />
                <Text style={styles.disabledText}>
                  Disabled because this location uses a price range flow which
                  requires broadcast.
                </Text>
              </View>
            ) : (
              <Text style={styles.methodDesc}>
                Directly assign this job to a specific staff member.
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {method === "assign" && !assignDisabled && (
          <View style={styles.staffBox}>
            <Text style={styles.fieldLabel}>
              Select Staff Member <Text style={styles.req}>*</Text>
            </Text>
            <Dropdown
              valueLabel={selectedStaff?.name || ""}
              placeholder="Search and select staff..."
              open={staffOpen}
              onToggle={() => setStaffOpen((v) => !v)}
              options={staffOptions}
              selectedKey={staffId ? String(staffId) : null}
              onPick={(key) => {
                setStaffOpen(false);
                onStaffChange(Number(key));
              }}
              searchable
              searchPlaceholder="Search and select staff..."
              loading={loadingStaff}
              emptyText="No staff found"
            />
          </View>
        )}
      </View>

      <View style={styles.footerRow}>
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.8}
          onPress={onBack}
          disabled={posting}
        >
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.postBtn, posting && { opacity: 0.7 }]}
          activeOpacity={0.85}
          onPress={onPost}
          disabled={posting}
        >
          <LinearGradient
            colors={[COLORS.teal, COLORS.tealDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.btnGradient}
          >
            {posting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Send size={16} color="#fff" />
                <Text style={styles.btnPrimaryText}>Post Job</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ─── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  methodCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  headerRowInner: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },

  // dropdown
  selectBox: {
    minHeight: 48,
    backgroundColor: RAISED_BG,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  selectBoxOpen: { borderColor: COLORS.teal },
  valueRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
  },
  selectValue: { color: COLORS.text, fontSize: 14, flex: 1 },
  selectInput: {
    color: COLORS.text,
    fontSize: 14,
    flex: 1,
    paddingVertical: 10,
    marginRight: 8,
  },
  optionList: {
    marginTop: 6,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    overflow: "hidden",
  },
  option: { paddingHorizontal: 14, paddingVertical: 12 },
  optionSelected: { backgroundColor: COLORS.teal },
  optionAccent: { backgroundColor: COLORS.tealGlow },
  optionLabel: { color: COLORS.text, fontSize: 14 },
  optionSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  emptyOption: {
    color: COLORS.textMuted,
    fontSize: 13,
    padding: 14,
    textAlign: "center",
  },

  // create client form
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 6,
  },
  req: { color: COLORS.danger },
  input: {
    height: 48,
    backgroundColor: RAISED_BG,
    borderRadius: 12,
    color: COLORS.text,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 18 },
  btnOutline: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  btnOutlineText: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 14,
  },
  btnGradient: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  // client profile
  profileTop: { flexDirection: "row", alignItems: "center" },
  profileAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarText: { color: "#fff", fontSize: 18, fontWeight: "800" },
  onlineDot: {
    position: "absolute",
    right: 1,
    bottom: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.card,
  },
  profileName: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  badge: {
    color: COLORS.success,
    backgroundColor: "rgba(52,200,138,0.14)",
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },
  infoGrid: { marginTop: 16, gap: 10 },
  infoTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: RAISED_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    padding: 12,
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.tealGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  infoLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  infoValue: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 1,
  },

  // site
  countPill: {
    color: COLORS.lime,
    backgroundColor: COLORS.limeGlow,
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 12,
  },
  sectionLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 8,
  },

  manualBox: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.tealGlow,
  },
  manualTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  manualTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  manualDesc: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 6 },

  // posting method
  methodRow: { gap: 10 },
  methodOption: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    backgroundColor: RAISED_BG,
    padding: 14,
  },
  methodOptionActive: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealGlow,
  },
  methodOptionDisabled: { opacity: 0.6 },
  disabledRow: { flexDirection: "row", gap: 6, marginTop: 4 },
  disabledText: { color: COLORS.danger, fontSize: 12.5, flex: 1 },
  methodTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  methodTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  methodDesc: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 4 },
  staffBox: {
    marginTop: 14,
    backgroundColor: RAISED_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    padding: 14,
  },

  // footer
  footerRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  backBtn: {
    flex: 1,
    height: 40,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
    alignItems: "center",
    justifyContent: "center",
  },
  backBtnText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "800" },
  postBtn: { flex: 1.6, height: 40, borderRadius: 25, overflow: "hidden" },
});
