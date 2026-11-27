import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Linking,
  Platform,
} from "react-native";
import {
  ArrowLeft,
  Eye,
  Share2,
  Banknote,
  ChevronDown,
  Check,
  X,
  Plus,
  Search,
  Send,
  Mail,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";
import { BASE_URL, getAuthToken } from "../services/authApi";

// Host (no /api) used for invoice files and the share-invoice endpoint
const HOST = "https://apis-staging.staffoo.com.au";

// ─── Theme ───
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
  dangerBg: "rgba(239,68,68,0.12)",
  border: "rgba(255,255,255,0.08)",
  modalBg: "#0E1525",
};

type Transaction = {
  id: number;
  user_id: number;
  client_name?: string | null;
  user?: { id: number; name?: string } | null;
  total_amount: string;
  currency?: string;
  status: string;
  created_at: string;
  invoice_filename?: string | null;
  job_roster_id?: string | null;
};

type Pagination = {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  from: number | null;
  to: number | null;
};

type Customer = { id: number; name: string };

const formatDateTime = (dateString?: string) => {
  if (!dateString) return "-";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return "-";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} · ${hours}:${minutes}`;
};

const getStatusMeta = (status: string = "") => {
  switch (status.toLowerCase()) {
    case "captured":
    case "paid":
    case "succeeded":
      return { color: COLORS.success, bg: COLORS.successBg, label: "Captured" };
    case "held":
    case "requires_capture":
      return { color: COLORS.warning, bg: COLORS.warningBg, label: "Held" };
    case "cancelled":
    case "canceled":
    case "failed":
      return { color: COLORS.danger, bg: COLORS.dangerBg, label: "Cancelled" };
    default:
      return {
        color: COLORS.textSecondary,
        bg: "rgba(255,255,255,0.08)",
        label: status || "-",
      };
  }
};

const buildPages = (current: number, last: number): (number | string)[] => {
  const set = new Set<number>(
    [1, last, current - 1, current, current + 1].filter(
      (n) => n >= 1 && n <= last,
    ),
  );
  const sorted = Array.from(set).sort((a, b) => a - b);
  const out: (number | string)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(`gap-${n}`);
    out.push(n);
  });
  return out;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function FinancialsScreen({ navigation }: { navigation: any }) {
  const scrollRef = useRef<ScrollView>(null);
  const reqId = useRef(0);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // client filter
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [clientId, setClientId] = useState<number | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState("");

  // share invoice
  const [shareTx, setShareTx] = useState<Transaction | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [emailList, setEmailList] = useState<string[]>([]);
  const [sharing, setSharing] = useState(false);

  // payout
  const [payoutId, setPayoutId] = useState<number | null>(null);

  // ─── Custom Modal State ───
  const [modal, setModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    type: "success" | "error" | "warning" | "info" | "confirm";
    confirmText: string;
    cancelText: string;
    onConfirm?: () => void;
  }>({
    visible: false,
    title: "",
    message: "",
    type: "info",
    confirmText: "OK",
    cancelText: "Cancel",
  });

  const showModal = (opts: {
    title: string;
    message: string;
    type?: "success" | "error" | "warning" | "info" | "confirm";
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
  }) => {
    setModal({
      visible: true,
      title: opts.title,
      message: opts.message,
      type: opts.type || "info",
      confirmText: opts.confirmText || "OK",
      cancelText: opts.cancelText || "Cancel",
      onConfirm: opts.onConfirm,
    });
  };

  const hideModal = () => setModal((m) => ({ ...m, visible: false }));

  // ─── API: customers ───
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
          .map((c) => ({ id: Number(c.id), name: c.name || `Client ${c.id}` })),
      );
    } catch (err) {
      console.log("GET CUSTOMERS ERROR:", err);
      setCustomers([]);
    } finally {
      setCustomersLoading(false);
    }
  }, []);

  // ─── API: transactions ───
  const fetchTransactions = useCallback(
    async (pageNo: number, userId: number | null, silent = false) => {
      const id = ++reqId.current;
      try {
        if (!silent) setLoading(true);
        setError(null);
        const token = await getAuthToken();
        const headers = {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        };
        const query =
          `page=${pageNo}` + (userId != null ? `&user_id=${userId}` : "");

        let response = await fetch(`${BASE_URL}/client-transactions?${query}`, {
          method: "GET",
          headers,
        });
        if (response.status === 404) {
          response = await fetch(
            `${BASE_URL}/admin/client-transactions?${query}`,
            { method: "GET", headers },
          );
        }
        const json = await response.json();
        if (id !== reqId.current) return;

        if (!response.ok || !Array.isArray(json?.data)) {
          setTransactions([]);
          setPagination(null);
          setError(json?.message || "Failed to load transactions");
          return;
        }
        setTransactions(json.data);
        setPagination(json.pagination || null);
        setPage(pageNo);
      } catch (err) {
        if (id !== reqId.current) return;
        console.log("CLIENT TRANSACTIONS ERROR:", err);
        setError("Failed to load transactions");
        setTransactions([]);
        setPagination(null);
      } finally {
        if (id === reqId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    fetchCustomers();
    fetchTransactions(1, null);
  }, [fetchCustomers, fetchTransactions]);

  const goToPage = (n: number) => {
    if (!pagination || n < 1 || n > pagination.last_page || n === page) return;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    fetchTransactions(n, clientId);
  };

  const selectClient = (id: number | null) => {
    setClientId(id);
    setFilterOpen(false);
    setFilterSearch("");
    fetchTransactions(1, id);
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchTransactions(page, clientId, true);
  };

  // ─── Actions ───
  const handleView = async (tx: Transaction) => {
    if (!tx.invoice_filename) {
      showModal({
        title: "No Invoice",
        message: "Invoice is not available for this transaction.",
        type: "warning",
      });
      return;
    }
    const pdfUrl = `${HOST}/storage/invoices/${tx.invoice_filename}`;
    const viewUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(
      pdfUrl,
    )}`;
    try {
      await Linking.openURL(viewUrl);
    } catch {
      showModal({
        title: "Cannot Open",
        message: "Please check your internet connection.",
        type: "error",
      });
    }
  };

  const openShare = (tx: Transaction) => {
    setShareTx(tx);
    setEmailInput("");
    setEmailList([]);
  };

  const addEmail = () => {
    const t = emailInput.trim().toLowerCase();
    if (!emailRegex.test(t)) {
      showModal({
        title: "Invalid Email",
        message: "Please enter a valid email address.",
        type: "error",
      });
      return;
    }
    if (emailList.includes(t)) {
      showModal({
        title: "Duplicate",
        message: "This email is already added.",
        type: "warning",
      });
      return;
    }
    setEmailList((p) => [...p, t]);
    setEmailInput("");
  };

  const sendShare = async () => {
    if (!shareTx) return;
    const typed = emailInput.trim().toLowerCase();
    const emails = [...emailList];
    if (typed && emailRegex.test(typed) && !emails.includes(typed)) {
      emails.push(typed);
    }
    if (emails.length === 0) {
      showModal({
        title: "Invalid Email",
        message: "Please enter at least one valid email.",
        type: "error",
      });
      return;
    }
    try {
      setSharing(true);
      const token = await getAuthToken();
      const response = await fetch(`${HOST}/api/share-invoice`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          emails,
          transaction_id: shareTx.id,
          invoice_filename: shareTx.invoice_filename,
        }),
      });
      const json = await response.json().catch(() => null);
      if (response.ok) {
        setShareTx(null);
        showModal({
          title: "Success",
          message: "Invoice sent successfully!",
          type: "success",
        });
      } else {
        showModal({
          title: "Error",
          message: json?.message || "Failed to send invoice.",
          type: "error",
        });
      }
    } catch (err) {
      console.log("SHARE INVOICE ERROR:", err);
      showModal({
        title: "Error",
        message: "Network error. Please try again.",
        type: "error",
      });
    } finally {
      setSharing(false);
    }
  };

  const formatMoney = (v?: string | number) => {
    const n = Number(v);
    if (Number.isNaN(n)) return "$0.00";
    return `$${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
  };

  const getRosterIds = (tx: Transaction): number[] => {
    const raw = tx.job_roster_id;
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(Number).filter((n) => !Number.isNaN(n));
      }
    } catch {}
    return (String(raw).match(/\d+/g) || []).map(Number);
  };

  const releasePayout = async (rosterId: number) => {
    const token = await getAuthToken();
    const init = {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    };
    let response = await fetch(`${BASE_URL}/release-payout/${rosterId}`, init);
    if (response.status === 404) {
      response = await fetch(
        `${BASE_URL}/admin/release-payout/${rosterId}`,
        init,
      );
    }
    const json = await response.json().catch(() => null);
    console.log(`release-payout/${rosterId} response:`, json);
    return {
      ok: response.ok && json?.success !== false,
      message: json?.message as string | undefined,
    };
  };

  const runPayout = async (tx: Transaction) => {
    const ids = getRosterIds(tx);
    if (ids.length === 0) {
      showModal({
        title: "Payout",
        message: "No job found for this transaction.",
        type: "warning",
      });
      return;
    }
    try {
      setPayoutId(tx.id);
      let lastMessage = "";
      for (const id of ids) {
        const result = await releasePayout(id);
        if (!result.ok) {
          showModal({
            title: "Payout failed",
            message: result.message || "Please try again.",
            type: "error",
          });
          return;
        }
        lastMessage = result.message || "";
      }
      showModal({
        title: "Success",
        message: lastMessage || "Payout released successfully.",
        type: "success",
      });
      fetchTransactions(page, clientId, true);
    } catch (err) {
      console.log("RELEASE PAYOUT ERROR:", err);
      showModal({
        title: "Error",
        message: "Network error. Please try again.",
        type: "error",
      });
    } finally {
      setPayoutId(null);
    }
  };

  const handlePayout = (tx: Transaction) => {
    if (payoutId != null) return;
    showModal({
      title: "Release Payout",
      message: `Release payout for ${formatMoney(tx.total_amount)} (${
        tx.client_name || tx.user?.name || "client"
      })?`,
      type: "confirm",
      confirmText: "Release",
      cancelText: "Cancel",
      onConfirm: () => runPayout(tx),
    });
  };

  // ─── Render helpers ───
  const selectedClient = customers.find((c) => c.id === clientId);
  const visibleCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(filterSearch.trim().toLowerCase()),
  );

  const renderTransaction = (tx: Transaction) => {
    const meta = getStatusMeta(tx.status);
    const hasInvoice = !!tx.invoice_filename;
    const shortId = hasInvoice
      ? String(tx.invoice_filename).replace(/\.pdf$/i, "")
      : "N/A";
    const canPayout = ["captured", "paid", "succeeded"].includes(
      String(tx.status).toLowerCase(),
    );
    const client = tx.client_name || tx.user?.name || "-";

    return (
      <View key={tx.id} style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={styles.cardClient} numberOfLines={1}>
              {client}
            </Text>
            <Text style={styles.cardAmount}>
              ${parseFloat(tx.total_amount || "0").toFixed(2)}
              <Text style={styles.cardCurrency}> {tx.currency || "AUD"}</Text>
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusText, { color: meta.color }]}>
              {meta.label}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Transaction ID</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {shortId}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Date</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {formatDateTime(tx.created_at)}
            </Text>
          </View>
        </View>

        {hasInvoice ? (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.actionBtnPrimary]}
              onPress={() => handleView(tx)}
              activeOpacity={0.75}
            >
              <Eye size={14} color="#fff" />
              <Text style={styles.actionBtnPrimaryText}>View</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.actionBtnOutline]}
              onPress={() => openShare(tx)}
              activeOpacity={0.75}
            >
              <Share2 size={14} color={COLORS.primary} />
              <Text style={styles.actionBtnOutlineText}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionBtn,
                canPayout ? styles.actionBtnPayout : styles.actionBtnDisabled,
              ]}
              onPress={() => handlePayout(tx)}
              activeOpacity={0.75}
              disabled={!canPayout || payoutId != null}
            >
              {payoutId === tx.id ? (
                <ActivityIndicator size="small" color={COLORS.success} />
              ) : (
                <>
                  <Banknote
                    size={14}
                    color={canPayout ? COLORS.success : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.actionBtnPayoutText,
                      !canPayout && { color: COLORS.textMuted },
                    ]}
                  >
                    Payout
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.noDocsRow}>
            <Text style={styles.noDocsText}>No documents</Text>
          </View>
        )}
      </View>
    );
  };

  const pages = pagination ? buildPages(page, pagination.last_page) : [];
  const canSend =
    !sharing &&
    (emailList.length > 0 || emailRegex.test(emailInput.trim().toLowerCase()));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
        >
          <ArrowLeft size={20} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Recent Transactions</Text>
          {pagination && (
            <Text style={styles.headerSub}>
              {pagination.total} transactions
            </Text>
          )}
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        ref={scrollRef}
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
        {/* Filter by client */}
        <View style={styles.filterWrap}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.select, filterOpen && styles.selectActive]}
            onPress={() => setFilterOpen((o) => !o)}
          >
            <Text
              style={[
                styles.selectText,
                !selectedClient && { color: COLORS.textMuted },
              ]}
              numberOfLines={1}
            >
              {selectedClient ? selectedClient.name : "Filter by client..."}
            </Text>
            {!!selectedClient && (
              <TouchableOpacity
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => selectClient(null)}
              >
                <X size={16} color={COLORS.textSecondary} />
              </TouchableOpacity>
            )}
            <ChevronDown
              size={18}
              color={COLORS.textSecondary}
              style={{ marginLeft: 10 }}
            />
          </TouchableOpacity>

          {filterOpen && (
            <View style={styles.dropdown}>
              <View style={styles.searchRow}>
                <Search size={14} color={COLORS.textMuted} />
                <TextInput
                  value={filterSearch}
                  onChangeText={setFilterSearch}
                  placeholder="Search client..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                />
              </View>
              {customersLoading ? (
                <ActivityIndicator
                  color={COLORS.primary}
                  style={{ paddingVertical: 18 }}
                />
              ) : (
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 240 }}
                >
                  <TouchableOpacity
                    style={styles.option}
                    onPress={() => selectClient(null)}
                  >
                    <Text style={styles.optionText}>All Clients</Text>
                    {clientId == null && (
                      <Check size={15} color={COLORS.primaryLight} />
                    )}
                  </TouchableOpacity>
                  {visibleCustomers.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={styles.option}
                      onPress={() => selectClient(c.id)}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          clientId === c.id && {
                            color: COLORS.primaryLight,
                            fontWeight: "700",
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {c.name}
                      </Text>
                      {clientId === c.id && (
                        <Check size={15} color={COLORS.primaryLight} />
                      )}
                    </TouchableOpacity>
                  ))}
                  {visibleCustomers.length === 0 && (
                    <Text style={styles.emptyOption}>No clients found.</Text>
                  )}
                </ScrollView>
              )}
            </View>
          )}
        </View>

        {/* Body */}
        {loading ? (
          <View style={styles.emptyContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={[styles.emptyText, { marginTop: 16 }]}>
              Loading transactions…
            </Text>
          </View>
        ) : error ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: COLORS.danger }]}>
              {error}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => fetchTransactions(page, clientId)}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : transactions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🧾</Text>
            <Text style={styles.emptyTitle}>No transactions found</Text>
          </View>
        ) : (
          transactions.map(renderTransaction)
        )}

        {/* Pagination */}
        {!loading && !error && pagination && pagination.last_page > 0 && (
          <View style={styles.pager}>
            <Text style={styles.showing}>
              {`Showing ${pagination.from ?? 0} to ${pagination.to ?? 0} of ${
                pagination.total
              } transactions`}
            </Text>
            <View style={styles.pagerBtns}>
              <TouchableOpacity
                style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                disabled={page <= 1}
                onPress={() => goToPage(page - 1)}
              >
                <ChevronLeft size={16} color={COLORS.text} />
              </TouchableOpacity>
              {pages.map((p) =>
                typeof p === "string" ? (
                  <Text key={p} style={styles.gap}>
                    …
                  </Text>
                ) : (
                  <TouchableOpacity
                    key={p}
                    style={[styles.pageBtn, p === page && styles.pageBtnActive]}
                    onPress={() => goToPage(p)}
                  >
                    <Text style={styles.pageBtnText}>{p}</Text>
                  </TouchableOpacity>
                ),
              )}
              <TouchableOpacity
                style={[
                  styles.pageBtn,
                  page >= pagination.last_page && styles.pageBtnDisabled,
                ]}
                disabled={page >= pagination.last_page}
                onPress={() => goToPage(page + 1)}
              >
                <ChevronRight size={16} color={COLORS.text} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Share invoice bottom sheet */}
      <Modal
        visible={!!shareTx}
        transparent
        animationType="slide"
        onRequestClose={() => !sharing && setShareTx(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIconWrap}>
                <Mail size={20} color={COLORS.primaryLight} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.modalTitle}>Share Invoice</Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  {shareTx?.invoice_filename || "Invoice"}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => !sharing && setShareTx(null)}
              >
                <X size={16} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalDesc}>
              Enter one or more email addresses to send this invoice to.
            </Text>

            <View style={styles.emailInputRow}>
              <TextInput
                value={emailInput}
                onChangeText={setEmailInput}
                placeholder="Enter email address"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.emailInput}
                onSubmitEditing={addEmail}
              />
              <TouchableOpacity style={styles.addEmailBtn} onPress={addEmail}>
                <Plus size={18} color="#fff" />
              </TouchableOpacity>
            </View>

            {emailList.length > 0 && (
              <View style={styles.tagContainer}>
                {emailList.map((e) => (
                  <View key={e} style={styles.emailTag}>
                    <Text style={styles.emailTagText} numberOfLines={1}>
                      {e}
                    </Text>
                    <TouchableOpacity
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      onPress={() =>
                        setEmailList((p) => p.filter((x) => x !== e))
                      }
                    >
                      <X size={12} color={COLORS.textSecondary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={[styles.sendBtn, !canSend && { opacity: 0.5 }]}
              disabled={!canSend}
              activeOpacity={0.85}
              onPress={sendShare}
            >
              {sharing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Send size={16} color="#fff" />
                  <Text style={styles.sendText}>Send Invoice</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ─── Beautiful Custom Modal ─── */}
      <Modal
        visible={modal.visible}
        transparent
        animationType="fade"
        onRequestClose={hideModal}
      >
        <View style={styles.customModalOverlay}>
          <View style={styles.customModalCard}>
            <View
              style={[
                styles.customModalAccent,
                {
                  backgroundColor:
                    modal.type === "success"
                      ? COLORS.success
                      : modal.type === "error"
                      ? COLORS.danger
                      : modal.type === "warning"
                      ? COLORS.warning
                      : COLORS.primary,
                },
              ]}
            />

            <View style={styles.customModalIconWrap}>
              <View
                style={[
                  styles.customModalIconCircle,
                  {
                    backgroundColor:
                      modal.type === "success"
                        ? COLORS.successBg
                        : modal.type === "error"
                        ? COLORS.dangerBg
                        : modal.type === "warning"
                        ? COLORS.warningBg
                        : "rgba(140,162,60,0.15)",
                  },
                ]}
              >
                {modal.type === "success" && (
                  <Check size={26} color={COLORS.success} />
                )}
                {modal.type === "error" && (
                  <X size={26} color={COLORS.danger} />
                )}
                {(modal.type === "warning" ||
                  modal.type === "info" ||
                  modal.type === "confirm") && (
                  <Banknote
                    size={26}
                    color={
                      modal.type === "confirm"
                        ? COLORS.primaryLight
                        : COLORS.warning
                    }
                  />
                )}
              </View>
            </View>

            <Text style={styles.customModalTitle}>{modal.title}</Text>
            <Text style={styles.customModalMessage}>{modal.message}</Text>

            <View style={styles.customModalButtons}>
              {modal.type === "confirm" && (
                <TouchableOpacity
                  style={styles.customModalCancelBtn}
                  onPress={hideModal}
                  activeOpacity={0.8}
                >
                  <Text style={styles.customModalCancelText}>
                    {modal.cancelText}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.customModalConfirmBtn,
                  {
                    backgroundColor:
                      modal.type === "success"
                        ? COLORS.success
                        : modal.type === "error"
                        ? COLORS.danger
                        : modal.type === "warning"
                        ? COLORS.warning
                        : COLORS.primary,
                    flex: modal.type === "confirm" ? 1.4 : 1,
                  },
                ]}
                onPress={() => {
                  hideModal();
                  modal.onConfirm?.();
                }}
                activeOpacity={0.85}
              >
                <Text style={styles.customModalConfirmText}>
                  {modal.confirmText}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  backBtn: {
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

  filterWrap: { marginBottom: 14, zIndex: 5 },
  select: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  selectActive: { borderColor: COLORS.primary },
  selectText: { flex: 1, color: COLORS.text, fontSize: 14 },
  dropdown: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    marginTop: 6,
    overflow: "hidden",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13.5,
    paddingVertical: 11,
    paddingHorizontal: 8,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  optionText: { flex: 1, color: COLORS.textSecondary, fontSize: 13.5 },
  emptyOption: {
    color: COLORS.textMuted,
    textAlign: "center",
    paddingVertical: 18,
    fontSize: 13,
  },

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
  cardClient: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  cardAmount: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.primaryLight,
    letterSpacing: 0.2,
  },
  cardCurrency: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.textSecondary,
  },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 16 },
  detailsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  detailItem: { flex: 1 },
  detailLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  detailValue: { fontSize: 12, color: COLORS.textSecondary, fontWeight: "500" },
  actionRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 5,
  },
  actionBtnPrimary: {
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 19,
  },
  actionBtnPrimaryText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  actionBtnOutline: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "transparent",
  },
  actionBtnOutlineText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },
  actionBtnPayout: {
    backgroundColor: COLORS.successBg,
    borderBottomRightRadius: 19,
  },
  actionBtnDisabled: {
    backgroundColor: "transparent",
    borderBottomRightRadius: 19,
  },
  actionBtnPayoutText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: "600",
  },
  noDocsRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 12,
    alignItems: "center",
  },
  noDocsText: { fontSize: 12, color: COLORS.textMuted, fontStyle: "italic" },

  pager: { marginTop: 8 },
  showing: { color: COLORS.textMuted, fontSize: 12.5, marginBottom: 12 },
  pagerBtns: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  pageBtn: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  pageBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pageBtnDisabled: { opacity: 0.4 },
  pageBtnText: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  gap: { color: COLORS.textMuted, fontSize: 14, paddingHorizontal: 2 },

  emptyContainer: { alignItems: "center", paddingTop: 80 },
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

  // Share bottom sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  modalIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(79,203,179,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontSize: 17, fontWeight: "700", color: COLORS.text },
  modalSubtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 16,
    backgroundColor: COLORS.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  emailInputRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  emailInput: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: COLORS.text,
    fontSize: 14,
    height: 46,
  },
  addEmailBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  tagContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },
  emailTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface2,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    maxWidth: "100%",
  },
  emailTagText: { color: COLORS.text, fontSize: 12, flexShrink: 1 },
  sendBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  sendText: { color: "#fff", fontSize: 15, fontWeight: "700" },

  // ─── Custom Modal ───
  customModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  customModalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    paddingBottom: 22,
  },
  customModalAccent: {
    height: 5,
  },
  customModalIconWrap: {
    alignItems: "center",
    marginTop: 22,
    marginBottom: 14,
  },
  customModalIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  customModalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  customModalMessage: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textSecondary,
    textAlign: "center",
    paddingHorizontal: 28,
    marginBottom: 24,
  },
  customModalButtons: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 12,
  },
  customModalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  customModalCancelText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  customModalConfirmBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  customModalConfirmText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
});
