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
  Modal,
  TextInput,
  Platform,
  Switch,
  useWindowDimensions,
} from "react-native";
import {
  ArrowLeft,
  Eye,
  Download,
  Send,
  Search,
  ChevronDown,
  Calendar,
  Check,
  X,
  Inbox,
  SlidersHorizontal,
  Building2,
  ListChecks,
  Settings,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Toast from "react-native-toast-message";
import DateTimePicker from "@react-native-community/datetimepicker";
import FileViewer from "react-native-file-viewer";
import { BASE_URL, getAuthToken } from "../services/authApi";
import PDFGenerator from "./utils/PDFGenerator";

// ─── API endpoints ───
// GET admin/get-customers (clients) · POST get-roaster-hour-sum (Search Details)
// · POST upload-file + POST admin/send-invoice (Send Invoice)
const INVOICE_ITEMS_URL = `${BASE_URL}/get-roaster-hour-sum`;
const SEND_INVOICE_URL = `${BASE_URL}/admin/send-invoice`;

// Default "Invoice From" details (as on the web page)
const DEFAULT_PHONE = "1800 782 366";
const DEFAULT_ABN = "48 613 317 838";

// ─── Theme: same as the rest of the admin pages ───
const COLORS = {
  primary: "#087F72",
  primaryLight: "#A6BE4E",
  teal: "#0A9A8A",
  background: "#050807",
  surface: "#0F1514",
  surface2: "#1A2438",
  input: "#0A0F0E",
  card: "rgba(255,255,255,0.05)",
  cardBorder: "rgba(255,255,255,0.09)",
  text: "#FFFFFF",
  textSecondary: "rgba(255,255,255,0.65)",
  textMuted: "rgba(255,255,255,0.38)",
  danger: "#F87171",
  border: "rgba(255,255,255,0.08)",
  modalBg: "#0E1525",
};

type Customer = {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  company_name?: string | null;
  abn?: string | null;
  acn?: string | null;
  address?: string | null;
};

// hours / price are kept as strings so they can be edited in the table
type Item = { id: string; description: string; hours: string; price: string };

type PickerTarget = "start" | "end" | "due" | null;

const pad = (n: number) => String(n).padStart(2, "0");
const formatDate = (d: Date | null) =>
  d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : "";
const apiDate = (d: Date | null) =>
  d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "";
const money = (v: number) =>
  `$${(Number.isFinite(v) ? v : 0)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
const num = (v: any) => {
  const n = parseFloat(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const newInvoiceNo = () =>
  `ST-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

// Accepts several response shapes: data[], data.data[], data.items[], items[]
const extractItems = (json: any): Item[] => {
  const list: any[] = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.data)
    ? json.data.data
    : Array.isArray(json?.data?.items)
    ? json.data.items
    : Array.isArray(json?.items)
    ? json.items
    : [];
  return list.map((r, i) => ({
    id: String(r.id ?? i),
    description: String(r.name ?? r.description ?? r.item ?? "-"),
    hours: String(r.hours ?? 0),
    price: String(r.payrate ?? r.price ?? r.rate ?? 0),
  }));
};

const SectionTitle = ({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) => (
  <View style={styles.sectionHead}>
    {icon}
    <Text style={styles.sectionTitle}>{title}</Text>
  </View>
);

const Field = ({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  editable = true,
}: any) => (
  <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      style={[styles.input, multiline && styles.textArea]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder || label}
      placeholderTextColor={COLORS.textMuted}
      multiline={multiline}
      keyboardType={keyboardType}
      editable={editable}
      autoCapitalize="none"
    />
  </View>
);

const Row = ({
  children,
  wide,
}: {
  children: React.ReactNode;
  wide: boolean;
}) => (
  <View style={[styles.cols, { flexDirection: "row", gap: wide ? 16 : 10 }]}>
    {children}
  </View>
);

export default function InvoicingScreen({ navigation }: { navigation: any }) {
  const { width } = useWindowDimensions();
  const wide = width >= 700;

  // client + date range
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [client, setClient] = useState<Customer | null>(null);
  const [clientOpen, setClientOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [picker, setPicker] = useState<PickerTarget>(null);

  // from / to
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [fromPhone, setFromPhone] = useState(DEFAULT_PHONE);
  const [fromAbn, setFromAbn] = useState(DEFAULT_ABN);
  const [fromDesc, setFromDesc] = useState("");
  const [toName, setToName] = useState("");
  const [toEmail, setToEmail] = useState("");
  const [toPhone, setToPhone] = useState("");
  const [toAcn, setToAcn] = useState("");
  const [toDesc, setToDesc] = useState("");

  // items
  const [items, setItems] = useState<Item[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  // settings
  const [invoiceNo, setInvoiceNo] = useState(newInvoiceNo());
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [currency, setCurrency] = useState("AUD");
  const [bankTransfer, setBankTransfer] = useState(true);
  const [bpay, setBpay] = useState(false);
  const [lateFeesOn, setLateFeesOn] = useState(false);
  const [lateFeeAmount, setLateFeeAmount] = useState("");
  const [notesOn, setNotesOn] = useState(false);
  const [notes, setNotes] = useState("");
  const [gstOn, setGstOn] = useState(true);
  const [gstPercent, setGstPercent] = useState("10");

  const [busy, setBusy] = useState<"" | "preview" | "download" | "send">("");

  // ─── admin details (From) from the cached profile ───
  useEffect(() => {
    (async () => {
      try {
        const cached = await AsyncStorage.getItem("user");
        if (cached) {
          const u = JSON.parse(cached);
          setFromName(u?.name || "");
          setFromEmail(u?.email || "");
        }
      } catch {}
    })();
  }, []);

  // ─── GET admin/get-customers on entering the page ───
  const fetchCustomers = useCallback(async () => {
    try {
      setCustomersLoading(true);
      const token = await getAuthToken();
      const response = await fetch(`${BASE_URL}/admin/get-customers`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const json = await response.json();
      const list: any[] = Array.isArray(json?.data?.data)
        ? json.data.data
        : Array.isArray(json?.data)
        ? json.data
        : [];
      setCustomers(
        list
          .filter((c) => c?.id != null)
          .map((c) => ({
            id: Number(c.id),
            name: c.name || `Client ${c.id}`,
            email: c.email,
            phone: c.customer?.phone || c.phone,
            company_name: c.customer?.company_name,
            abn: c.customer?.abn || c.abn,
            acn: c.customer?.acn || c.acn,
            address: c.address,
          })),
      );
    } catch (err) {
      console.log("GET CUSTOMERS ERROR:", err);
      setCustomers([]);
    } finally {
      setCustomersLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q),
    );
  }, [customers, clientSearch]);

  const selectClient = (c: Customer) => {
    setClient(c);
    setClientOpen(false);
    setClientSearch("");
    // fill the Invoice To form from the selected client (clears old values)
    setToName(c.company_name || c.name || "");
    setToEmail(c.email || "");
    setToPhone(c.phone || "");
    setToAcn(c.acn || c.abn || "");
    setToDesc("");
    // old items belong to the previous client
    setItems([]);
    setSearched(false);
  };

  const updateItem = (id: string, patch: Partial<Item>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  // ─── totals ───
  const subtotal = useMemo(
    () => items.reduce((s, i) => s + num(i.hours) * num(i.price), 0),
    [items],
  );
  const gstAmount = gstOn ? (subtotal * num(gstPercent)) / 100 : 0;
  const lateFees = lateFeesOn ? num(lateFeeAmount) : 0;
  const grandTotal = subtotal + gstAmount + lateFees;

  const searchDetails = async () => {
    if (!client) {
      Alert.alert("Choose Client", "Please choose a client first.");
      return;
    }
    if (!startDate || !endDate) {
      Alert.alert("Date Range", "Please select a start and end date.");
      return;
    }
    if (endDate < startDate) {
      Alert.alert("Date Range", "End date cannot be before the start date.");
      return;
    }
    try {
      setSearching(true);
      const token = await getAuthToken();

      const searchPayload = {
        customer_id: client.id,
        date: `${formatDate(startDate)} - ${formatDate(endDate)}`,
        type: "normal",
      };

      console.log("========== SEARCH DETAILS PAYLOAD ==========");
      console.log(JSON.stringify(searchPayload, null, 2));
      console.log("============================================");

      const response = await fetch(INVOICE_ITEMS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(searchPayload),
      });

      const json = await response.json().catch(() => null);

      console.log("========== SEARCH DETAILS RESPONSE ==========");
      console.log(JSON.stringify(json, null, 2));
      console.log("============================================");

      if (!response.ok) {
        Alert.alert("Error", json?.message || "Failed to load invoice items.");
        setItems([]);
      } else if (json?.success === false) {
        Toast.show({
          type: "info",
          text1: "No data found",
          text2: json?.message || "No invoice items for this date range.",
        });
        setItems([]);
      } else {
        setItems(extractItems(json));
        Toast.show({
          type: "success",
          text1: "Roster hours loaded into invoice items.",
        });
      }

      setSearched(true);
    } catch (err) {
      console.log("INVOICE ITEMS ERROR:", err);
      Alert.alert("Error", "Network error. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  // ─── PDF ───
  const validate = () => {
    if (!client) {
      Alert.alert("Choose Client", "Please choose a client first.");
      return false;
    }
    if (items.length === 0) {
      Alert.alert("No Items", "Search to load invoice items first.");
      return false;
    }
    return true;
  };

  const buildPdf = async (): Promise<string | undefined> => {
    return PDFGenerator.generateInvoicePDF({
      invoiceNo,
      currency,
      startDate: formatDate(startDate),
      dueDate: formatDate(dueDate) || undefined,
      from: {
        name: fromName,
        email: fromEmail,
        phone: fromPhone,
        abn: fromAbn,
      },
      to: { name: toName, email: toEmail, phone: toPhone },
      items: items.map((i) => ({
        description: i.description,
        qty: num(i.hours),
        rate: num(i.price),
      })),
      subtotal,
      gstAmount,
      lateFeeAmount: lateFees,
      grandTotal,
      includeGst: gstOn,
      gstPercent: num(gstPercent),
      notes,
      includeNotes: notesOn,
      paymentMethods: { bankTransfer, bpay },
    });
  };

  const handlePreview = async () => {
    if (!validate()) return;
    try {
      setBusy("preview");
      const path = await buildPdf();
      if (path) await FileViewer.open(path, { showOpenWithDialog: true });
    } catch (err) {
      console.log("PREVIEW ERROR:", err);
      Alert.alert("Error", "Could not preview the invoice.");
    } finally {
      setBusy("");
    }
  };

  const handleDownload = async () => {
    if (!validate()) return;
    try {
      setBusy("download");
      const path = await buildPdf();
      Alert.alert(
        "Invoice Saved",
        Platform.OS === "android"
          ? "Invoice saved to your Downloads folder."
          : "Invoice saved to the Files app (On My iPhone).",
        path
          ? [
              { text: "Close", style: "cancel" },
              { text: "Open", onPress: () => FileViewer.open(path) },
            ]
          : undefined,
      );
    } catch (err) {
      console.log("DOWNLOAD ERROR:", err);
      Alert.alert("Error", "Could not generate the invoice.");
    } finally {
      setBusy("");
    }
  };

  const handleSend = async () => {
    if (!validate()) return;
    const email = toEmail.trim();
    if (!emailRegex.test(email)) {
      Alert.alert("Invalid Email", "Please enter a valid client email.");
      return;
    }
    try {
      setBusy("send");
      const path = await buildPdf();
      if (!path) throw new Error("Could not generate the invoice PDF.");
      const token = await getAuthToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };

      // ─── 1) Upload file ───
      const form = new FormData();
      form.append("file", {
        uri:
          path.startsWith("file://") || Platform.OS === "ios"
            ? path
            : `file://${path}`,
        type: "application/pdf",
        name: `${invoiceNo}.pdf`,
      } as any);
      form.append("folder", "uploads");

      console.log("========== UPLOAD FILE ==========");
      console.log("file name:", `${invoiceNo}.pdf`);
      console.log("folder: uploads");
      console.log("path:", path);
      console.log("=================================");

      let up = await fetch(`${BASE_URL}/upload-file`, {
        method: "POST",
        headers,
        body: form,
      });
      if (up.status === 404) {
        up = await fetch(`${BASE_URL}/api/upload-file`, {
          method: "POST",
          headers,
          body: form,
        });
      }
      const upJson = await up.json().catch(() => null);

      console.log("========== UPLOAD RESPONSE ==========");
      console.log(JSON.stringify(upJson, null, 2));
      console.log("=====================================");

      if (!up.ok || upJson?.success === false) {
        throw new Error(upJson?.message || "File upload failed.");
      }

      const stored = String(
        upJson?.file ??
          upJson?.filename ??
          upJson?.name ??
          upJson?.data?.file ??
          upJson?.data?.filename ??
          (typeof upJson?.data === "string" ? upJson.data : undefined) ??
          upJson?.path ??
          upJson?.url ??
          "",
      );
      if (!stored)
        throw new Error("Upload succeeded but no file name was returned.");
      const invoiceFile = stored.split("/").pop() || stored;

      // ─── 2) Send invoice ───
      const sendPayload = {
        emails: [email],
        invoice: invoiceFile,
      };

      console.log("========== SEND INVOICE PAYLOAD ==========");
      console.log(JSON.stringify(sendPayload, null, 2));
      console.log("==========================================");

      const res = await fetch(SEND_INVOICE_URL, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(sendPayload),
      });
      const json = await res.json().catch(() => null);

      console.log("========== SEND INVOICE RESPONSE ==========");
      console.log(JSON.stringify(json, null, 2));
      console.log("===========================================");

      if (res.ok && json?.success !== false) {
        Toast.show({
          type: "success",
          text1: json?.message || "Invoice send successfully.",
          text2: `Sent to ${email}`,
        });
        setInvoiceNo(newInvoiceNo());
      } else {
        Toast.show({
          type: "error",
          text1: json?.message || "Failed to send invoice.",
        });
      }
    } catch (err: any) {
      console.log("SEND INVOICE ERROR:", err);
      Toast.show({
        type: "error",
        text1: err?.message || "Network error. Please try again.",
      });
    } finally {
      setBusy("");
    }
  };

  // ─── date picker ───
  const pickerValue =
    (picker === "start" ? startDate : picker === "end" ? endDate : dueDate) ||
    new Date();
  const onPick = (_: any, d?: Date) => {
    if (Platform.OS === "android") setPicker(null);
    if (!d) return;
    if (picker === "start") setStartDate(d);
    if (picker === "end") setEndDate(d);
    if (picker === "due") setDueDate(d);
  };

  // ─── small UI helpers ───
  const DateBox = ({
    value,
    placeholder,
    onPress,
    style,
  }: {
    value: Date | null;
    placeholder: string;
    onPress: () => void;
    style?: any;
  }) => (
    <TouchableOpacity style={[styles.selectBox, style]} onPress={onPress}>
      <Calendar size={16} color={COLORS.primaryLight} />
      <Text
        style={[styles.selectText, !value && { color: COLORS.textMuted }]}
        numberOfLines={1}
      >
        {value ? formatDate(value) : placeholder}
      </Text>
    </TouchableOpacity>
  );

  const ActionBtn = ({
    kind,
    label,
    icon,
    onPress,
    primary,
  }: {
    kind: "preview" | "download" | "send";
    label: string;
    icon: React.ReactNode;
    onPress: () => void;
    primary?: boolean;
  }) => (
    <TouchableOpacity
      style={[styles.actionBtn, primary && styles.actionBtnPrimary]}
      onPress={onPress}
      disabled={!!busy}
      activeOpacity={0.8}
    >
      {busy === kind ? (
        <ActivityIndicator size="small" color={COLORS.text} />
      ) : (
        icon
      )}
      <Text style={[styles.actionText, primary && { color: COLORS.text }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Hero header */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.goBack()}
            >
              <ArrowLeft size={20} color={COLORS.text} />
            </TouchableOpacity>
            <View style={styles.heroTag}>
              <View style={styles.dot} />
              <Text style={styles.heroTagText}>FINANCE</Text>
            </View>
          </View>
          <Text style={styles.heroTitle}>Invoicing</Text>
          <Text style={styles.heroSub}>
            Create and send professional invoices with ease.
          </Text>
          <View style={styles.actionRow}>
            <ActionBtn
              kind="preview"
              label="Preview"
              icon={<Eye size={16} color={COLORS.primaryLight} />}
              onPress={handlePreview}
            />
            <ActionBtn
              kind="download"
              label="Download"
              icon={<Download size={16} color={COLORS.primaryLight} />}
              onPress={handleDownload}
            />
            <ActionBtn
              kind="send"
              label="Send"
              primary
              icon={<Send size={16} color={COLORS.text} />}
              onPress={handleSend}
            />
          </View>
        </View>

        {/* Client & Date Range */}
        <View style={styles.card}>
          <SectionTitle
            icon={<SlidersHorizontal size={18} color={COLORS.primaryLight} />}
            title="Client & Date Range"
          />
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setClientOpen(true)}
          >
            <Text
              style={[
                styles.selectText,
                !client && { color: COLORS.textMuted },
              ]}
              numberOfLines={1}
            >
              {client ? client.name : "Choose Client"}
            </Text>
            {customersLoading ? (
              <ActivityIndicator size="small" color={COLORS.primaryLight} />
            ) : (
              <ChevronDown size={18} color={COLORS.textMuted} />
            )}
          </TouchableOpacity>

          <View style={styles.dateRow}>
            <DateBox
              style={{ flex: 1 }}
              value={startDate}
              placeholder="Start date"
              onPress={() => setPicker("start")}
            />
            <Text style={styles.toText}>to</Text>
            <DateBox
              style={{ flex: 1 }}
              value={endDate}
              placeholder="End date"
              onPress={() => setPicker("end")}
            />
          </View>

          <TouchableOpacity
            style={styles.searchBtn}
            onPress={searchDetails}
            disabled={searching}
            activeOpacity={0.85}
          >
            {searching ? (
              <ActivityIndicator size="small" color={COLORS.text} />
            ) : (
              <Search size={18} color={COLORS.text} />
            )}
            <Text style={styles.searchBtnText}>Search Details</Text>
          </TouchableOpacity>
        </View>

        {/* Company & Client Details */}
        <View style={styles.card}>
          <SectionTitle
            icon={<Building2 size={18} color={COLORS.primaryLight} />}
            title="Company & Client Details"
          />
          <Row wide={wide}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.subTitle}>Invoice From</Text>
              <Field
                label="Business Name"
                value={fromName}
                onChangeText={setFromName}
              />
              <Field
                label="Email"
                value={fromEmail}
                onChangeText={setFromEmail}
                keyboardType="email-address"
              />
              <Field
                label="Phone"
                value={fromPhone}
                onChangeText={setFromPhone}
                keyboardType="phone-pad"
              />
              <Field label="ABN" value={fromAbn} onChangeText={setFromAbn} />
              <Field
                label="Description"
                value={fromDesc}
                onChangeText={setFromDesc}
                multiline
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.subTitle}>Invoice To</Text>
              <Field
                label="Client Name"
                value={toName}
                onChangeText={setToName}
              />
              <Field
                label="Email"
                value={toEmail}
                onChangeText={setToEmail}
                keyboardType="email-address"
              />
              <Field
                label="Phone"
                value={toPhone}
                onChangeText={setToPhone}
                keyboardType="phone-pad"
              />
              <Field label="ACN" value={toAcn} onChangeText={setToAcn} />
              <Field
                label="Description"
                value={toDesc}
                onChangeText={setToDesc}
                multiline
              />
            </View>
          </Row>
        </View>

        {/* Invoice Items */}
        <View style={styles.card}>
          <SectionTitle
            icon={<ListChecks size={18} color={COLORS.primaryLight} />}
            title="Invoice Items"
          />
          <View style={styles.table}>
            <View style={styles.tHead}>
              <Text style={[styles.th, { flex: 2.4 }]}>ITEM</Text>
              <Text style={[styles.th, { flex: 0.9, textAlign: "center" }]}>
                HOURS
              </Text>
              <Text style={[styles.th, { flex: 1, textAlign: "right" }]}>
                PRICE
              </Text>
              <Text style={[styles.th, { flex: 1.1, textAlign: "right" }]}>
                TOTAL
              </Text>
            </View>
            {items.length === 0 ? (
              <View style={styles.empty}>
                <Inbox size={34} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>
                  {searched
                    ? "No invoice items found."
                    : "Search to load invoice items."}
                </Text>
              </View>
            ) : (
              items.map((i) => (
                <View key={i.id} style={styles.tRow}>
                  <TextInput
                    style={[styles.cellInput, { flex: 2.4 }]}
                    value={i.description}
                    onChangeText={(t) => updateItem(i.id, { description: t })}
                    placeholderTextColor={COLORS.textMuted}
                  />
                  <TextInput
                    style={[
                      styles.cellInput,
                      { flex: 0.9, textAlign: "center" },
                    ]}
                    value={i.hours}
                    onChangeText={(t) => updateItem(i.id, { hours: t })}
                    keyboardType="decimal-pad"
                    placeholderTextColor={COLORS.textMuted}
                  />
                  <TextInput
                    style={[styles.cellInput, { flex: 1, textAlign: "center" }]}
                    value={i.price}
                    onChangeText={(t) => updateItem(i.id, { price: t })}
                    keyboardType="decimal-pad"
                    placeholderTextColor={COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.td,
                      styles.tdBold,
                      styles.totalCell,
                      { flex: 1.1 },
                    ]}
                  >
                    {money(num(i.hours) * num(i.price))}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Settings & Summary */}
        <View style={styles.card}>
          <SectionTitle
            icon={<Settings size={18} color={COLORS.primaryLight} />}
            title="Settings & Summary"
          />
          <View style={styles.innerCard}>
            <Text style={styles.innerTitle}>Invoice Settings</Text>

            <Field
              label="Invoice #"
              value={invoiceNo}
              onChangeText={setInvoiceNo}
            />
            <View style={styles.field}>
              <Text style={styles.label}>Due Date</Text>
              <DateBox
                value={dueDate}
                placeholder="Due date"
                onPress={() => setPicker("due")}
              />
            </View>
            <Field
              label="Currency"
              value={currency}
              onChangeText={(t: string) => setCurrency(t.toUpperCase())}
            />

            <Text style={styles.label}>Payment Methods</Text>
            {[
              { k: "Bank Transfer", v: bankTransfer, set: setBankTransfer },
              { k: "BPAY", v: bpay, set: setBpay },
            ].map((m) => (
              <TouchableOpacity
                key={m.k}
                style={styles.checkRow}
                onPress={() => m.set(!m.v)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkbox, m.v && styles.checkboxOn]}>
                  {m.v && <Check size={14} color={COLORS.text} />}
                </View>
                <Text style={styles.checkText}>{m.k}</Text>
              </TouchableOpacity>
            ))}

            <View style={styles.divider} />

            <View style={styles.toggleRow}>
              <Text style={styles.toggleText}>Late fees</Text>
              <Switch
                value={lateFeesOn}
                onValueChange={setLateFeesOn}
                trackColor={{ false: "#2A3331", true: COLORS.primary }}
                thumbColor="#fff"
              />
            </View>
            {lateFeesOn && (
              <TextInput
                style={[styles.input, { marginBottom: 12 }]}
                value={lateFeeAmount}
                onChangeText={setLateFeeAmount}
                placeholder="Late fee amount"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="decimal-pad"
              />
            )}

            <View style={styles.toggleRow}>
              <Text style={styles.toggleText}>Notes</Text>
              <Switch
                value={notesOn}
                onValueChange={setNotesOn}
                trackColor={{ false: "#2A3331", true: COLORS.primary }}
                thumbColor="#fff"
              />
            </View>
            {notesOn && (
              <TextInput
                style={[styles.input, styles.textArea, { marginBottom: 12 }]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Notes"
                placeholderTextColor={COLORS.textMuted}
                multiline
              />
            )}

            <View style={styles.toggleRow}>
              <Text style={styles.toggleText}>Include GST</Text>
              <Switch
                value={gstOn}
                onValueChange={setGstOn}
                trackColor={{ false: "#2A3331", true: COLORS.primary }}
                thumbColor="#fff"
              />
            </View>
            {gstOn && (
              <View style={styles.percentWrap}>
                <TextInput
                  style={styles.percentInput}
                  value={gstPercent}
                  onChangeText={setGstPercent}
                  keyboardType="decimal-pad"
                  placeholderTextColor={COLORS.textMuted}
                />
                <View style={styles.percentSuffix}>
                  <Text style={styles.percentText}>%</Text>
                </View>
              </View>
            )}

            <View style={styles.summary}>
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Subtotal</Text>
                <Text style={styles.sumValue}>{money(subtotal)}</Text>
              </View>
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>GST</Text>
                <Text style={styles.sumValue}>{money(gstAmount)}</Text>
              </View>
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>Late Fees</Text>
                <Text style={styles.sumValue}>{money(lateFees)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>
                  {grandTotal.toFixed(2)}{" "}
                  <Text style={styles.totalCur}>{currency}</Text>
                </Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Client picker */}
      <Modal
        visible={clientOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setClientOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>Choose Client</Text>
              <TouchableOpacity onPress={() => setClientOpen(false)}>
                <X size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.searchBox}>
              <Search size={16} color={COLORS.textMuted} />
              <TextInput
                style={styles.searchInput}
                value={clientSearch}
                onChangeText={setClientSearch}
                placeholder="Search clients"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              {filteredCustomers.length === 0 ? (
                <Text style={styles.noClients}>
                  {customersLoading ? "Loading…" : "No clients found."}
                </Text>
              ) : (
                filteredCustomers.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={styles.clientRow}
                    onPress={() => selectClient(c)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.clientName} numberOfLines={1}>
                        {c.name}
                      </Text>
                      {!!c.email && (
                        <Text style={styles.clientEmail} numberOfLines={1}>
                          {c.email}
                        </Text>
                      )}
                    </View>
                    {client?.id === c.id && (
                      <Check size={18} color={COLORS.primaryLight} />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Date picker: Android native dialog, iOS bottom sheet */}
      {picker && Platform.OS === "android" && (
        <DateTimePicker value={pickerValue} mode="date" onChange={onPick} />
      )}
      {Platform.OS === "ios" && (
        <Modal visible={!!picker} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={[styles.sheet, { paddingBottom: 24 }]}>
              <View style={styles.sheetHead}>
                <Text style={styles.sheetTitle}>Select Date</Text>
                <TouchableOpacity onPress={() => setPicker(null)}>
                  <Text style={styles.doneText}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={pickerValue}
                mode="date"
                display="spinner"
                themeVariant="dark"
                textColor="#FFFFFF"
                onChange={onPick}
              />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingBottom: 40 },

  hero: {
    backgroundColor: "#0B2A32",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 54 : 40,
    paddingBottom: 22,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(10,154,138,0.25)",
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  heroTag: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: "#34C88A" },
  heroTagText: {
    color: "#5EEAD4",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 0,
  },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(10,154,138,0.55)",
  },
  actionBtnPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  actionText: { color: COLORS.primaryLight, fontSize: 13, fontWeight: "700" },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 12,
    marginHorizontal: 12,
    marginBottom: 14,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingBottom: 10,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sectionTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  subTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    paddingBottom: 10,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  cols: { alignItems: "flex-start" },

  selectBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.input,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  selectText: { flex: 1, color: COLORS.text, fontSize: 12},
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  toText: { color: COLORS.textSecondary, fontWeight: "700" },
  searchBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    marginTop: 12,
  },
  searchBtnText: { color: COLORS.text, fontSize: 14, fontWeight: "700" },

  field: { marginBottom: 14 },
  label: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: "700",
    marginBottom: 6,
    marginLeft: 4,
  },
  input: {
    minHeight: 35,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.input,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    color: COLORS.text,
    fontSize: 11,
  },
  textArea: { minHeight: 70, paddingTop: 12, textAlignVertical: "top" },

  table: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  tHead: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  th: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  tRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  td: { color: COLORS.textSecondary, fontSize: 10 },
  cellInput: {
    height: 40,
    marginRight: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: COLORS.input,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    color: COLORS.text,
    fontSize: 10,
  },
  totalCell: { textAlign: "right", color: COLORS.primaryLight },
  tdBold: { color: COLORS.text, fontWeight: "700" },
  empty: { alignItems: "center", paddingVertical: 36, gap: 10 },
  emptyText: { color: COLORS.textSecondary, fontSize: 14 },

  innerCard: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderTopWidth: 3,
    borderTopColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 16,
  },
  innerTitle: {
    color: COLORS.teal,
    fontSize: 20,
    fontWeight: "800",
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 5,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  checkText: { color: COLORS.text, fontSize: 12 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 5 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    marginBottom: 4,
  },
  toggleText: { color: COLORS.text, fontSize: 14 },
  percentWrap: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: COLORS.input,
    overflow: "hidden",
    marginBottom: 6,
  },
  percentInput: {
    flex: 1,
    height: 46,
    paddingHorizontal: 14,
    color: COLORS.text,
    fontSize: 14,
  },
  percentSuffix: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  percentText: { color: COLORS.textSecondary, fontWeight: "700" },

  summary: {
    marginTop: 14,
    padding: 16,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: "rgba(10,154,138,0.35)",
  },
  sumRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
  },
  sumLabel: { color: COLORS.textSecondary, fontSize: 14 },
  sumValue: { color: COLORS.text, fontSize: 14 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 2,
    borderTopColor: COLORS.primary,
    marginTop: 10,
    paddingTop: 14,
  },
  totalLabel: { color: COLORS.teal, fontSize: 22, fontWeight: "800" },
  totalValue: { color: COLORS.teal, fontSize: 24, fontWeight: "800" },
  totalCur: { color: COLORS.textSecondary, fontSize: 14 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.modalBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: "75%",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  sheetHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700" },
  doneText: { color: COLORS.primaryLight, fontSize: 15, fontWeight: "700" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.input,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginBottom: 8,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14 },
  clientRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  clientName: { color: COLORS.text, fontSize: 15, fontWeight: "600" },
  clientEmail: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  noClients: {
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 24,
  },
});
