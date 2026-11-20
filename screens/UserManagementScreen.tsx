// import React, {
//   useCallback,
//   useEffect,
//   useMemo,
//   useRef,
//   useState,
// } from "react";
// import {
//   View,
//   Text,
//   ScrollView,
//   TouchableOpacity,
//   StatusBar,
//   Alert,
//   StyleSheet,
//   ActivityIndicator,
//   RefreshControl,
//   TextInput,
//   Modal,
//   Image,
//   Switch,
//   Platform,
// } from "react-native";
// import {
//   ArrowLeft,
//   Search,
//   Plus,
//   Eye,
//   Pencil,
//   Trash2,
//   X,
//   ChevronLeft,
//   ChevronRight,
//   ChevronDown,
//   Check,
//   MapPin,
//   Phone,
//   Mail,
//   ArrowLeftRight,
// } from "lucide-react-native";
// import LinearGradient from "react-native-linear-gradient";
// import Toast from "react-native-toast-message";
// import { BASE_URL, getAuthToken } from "../services/authApi";
// import AdminUserFormModal from "./AdminUserFormModal";

// // ─── Theme: app dark palette ───
// const COLORS = {
//   background: "#050807",
//   surface: "#0A0F0E",
//   card: "#0F1514",
//   cardElevated: "#131D1B",
//   cardBorder: "rgba(255,255,255,0.09)",
//   primary: "#087F72",
//   primaryLight: "#0A9A8A",
//   primaryGlow: "rgba(8,127,114,0.22)",
//   primaryBorder: "rgba(8,127,114,0.40)",
//   lime: "#A6BE4E",
//   limeGlow: "rgba(166,190,78,0.16)",
//   text: "#FFFFFF",
//   textSecondary: "#B4C3BF",
//   textMuted: "#7E8F8B",
//   success: "#34C88A",
//   successBg: "rgba(52,200,138,0.14)",
//   danger: "#F87171",
//   dangerBg: "rgba(248,113,113,0.12)",
//   warning: "#F5A623",
//   blue: "#4B9EF5",
//   purple: "#A78BFA",
//   slate: "#8C9BB5",
//   amber: "#D9792B",
//   heroBg1: "#0B4A43",
//   heroBg2: "#07201D",
//   heroBg3: "#050807",
//   // aliases used by this screen
//   surface2: "#131D1B",
//   border: "rgba(255,255,255,0.09)",
// };

// const HOST = "https://apis-staging.staffoo.com.au";

// type TabKey = "client" | "partner" | "staff";

// const TABS: {
//   key: TabKey;
//   label: string;
//   singular: string;
//   endpoint: string;
// }[] = [
//   {
//     key: "client",
//     label: "Client",
//     singular: "Client",
//     endpoint: "get-customers",
//   },
//   {
//     key: "partner",
//     label: "Resource Partner",
//     singular: "Resource Partner",
//     endpoint: "get-contractors",
//   },
//   { key: "staff", label: "Staff", singular: "Staff", endpoint: "get-rp-staff" },
// ];

// const STATES: { key: string; label: string }[] = [
//   { key: "vic", label: "Victoria" },
//   { key: "nsw", label: "New South Wales" },
//   { key: "qld", label: "Queensland" },
//   { key: "wa", label: "Western Australia" },
//   { key: "sa", label: "South Australia" },
//   { key: "tas", label: "Tasmania" },
//   { key: "act", label: "ACT" },
//   { key: "nt", label: "Northern Territory" },
// ];

// const PER_PAGE_OPTIONS = [10, 20, 50, 100];

// // value sent to change-user-type for each tab
// const USER_TYPE_VALUE: Record<TabKey, string> = {
//   client: "customer",
//   partner: "contractor",
//   staff: "staff",
// };

// type AppUser = {
//   id: number;
//   name?: string | null;
//   email?: string | null;
//   phone?: string | null;
//   state?: string | null;
//   city?: string | null;
//   address?: string | null;
//   is_active?: boolean | number | null;
//   admin_approved?: number | boolean | null;
//   created_at?: string | null;
//   profile_image?: string | null;
//   staffo_id?: string | null;
//   user_type?: string | null;
//   [key: string]: any;
// };

// type Pagination = {
//   total: number;
//   per_page: number;
//   current_page: number;
//   last_page: number;
//   from: number | null;
//   to: number | null;
// };

// const getInitials = (name?: string | null) => {
//   const parts = String(name || "")
//     .trim()
//     .split(/\s+/)
//     .filter(Boolean);
//   if (parts.length === 0) return "U";
//   if (parts.length === 1) return parts[0][0].toUpperCase();
//   return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
// };

// const formatDate = (s?: string | null) => {
//   if (!s) return "—";
//   const d = new Date(s);
//   if (Number.isNaN(d.getTime())) return "—";
//   return `${String(d.getDate()).padStart(2, "0")}/${String(
//     d.getMonth() + 1,
//   ).padStart(2, "0")}/${d.getFullYear()}`;
// };

// const userPhone = (u: AppUser) =>
//   u.phone || u.customer?.phone || u.contractor?.phone || u.staff?.phone || "—";

// const userLocation = (u: AppUser) => {
//   const st = u.state ? String(u.state).toUpperCase() : "";
//   const parts = [u.city, st].filter(Boolean);
//   return parts.length ? parts.join(", ") : "—";
// };

// const userImage = (u: AppUser) => {
//   const p =
//     u.profile_image || u.customer?.profile_image || u.staff?.profile_image;
//   if (!p) return null;
//   return String(p).startsWith("http") ? String(p) : `${HOST}/storage/${p}`;
// };

// const buildPages = (current: number, last: number): (number | string)[] => {
//   const set = new Set<number>(
//     [1, last, current - 1, current, current + 1].filter(
//       (n) => n >= 1 && n <= last,
//     ),
//   );
//   const sorted = Array.from(set).sort((a, b) => a - b);
//   const out: (number | string)[] = [];
//   sorted.forEach((n, i) => {
//     if (i > 0 && n - sorted[i - 1] > 1) out.push(`gap-${n}`);
//     out.push(n);
//   });
//   return out;
// };

// export default function UserManagementScreen({
//   navigation,
// }: {
//   navigation: any;
// }) {
//   const scrollRef = useRef<ScrollView>(null);
//   const reqId = useRef(0);

//   const [tab, setTab] = useState<TabKey>("client");
//   const [perPage, setPerPage] = useState(20);
//   const [page, setPage] = useState(1);
//   const [users, setUsers] = useState<AppUser[]>([]);
//   const [pagination, setPagination] = useState<Pagination | null>(null);
//   const [stateCounts, setStateCounts] = useState<Record<string, number>>({});
//   const [loading, setLoading] = useState(true);
//   const [refreshing, setRefreshing] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   const [search, setSearch] = useState("");
//   const [stateFilter, setStateFilter] = useState<string>("all");

//   const [perPageOpen, setPerPageOpen] = useState(false);
//   const [viewUser, setViewUser] = useState<AppUser | null>(null);
//   const [typeUser, setTypeUser] = useState<AppUser | null>(null);
//   const [approvingId, setApprovingId] = useState<number | null>(null);
//   const [confirmType, setConfirmType] = useState<{
//     user: AppUser;
//     to: (typeof TABS)[number];
//   } | null>(null);
//   const [changingType, setChangingType] = useState(false);
//   // Add / Edit (Personal Information) modal – mode follows the active tab
//   const [formModal, setFormModal] = useState<{
//     visible: boolean;
//     user: AppUser | null;
//   }>({ visible: false, user: null });

//   const currentTab = TABS.find((t) => t.key === tab)!;

//   // ─── API: admin/<endpoint>?page=&per_page=&limit= ───
//   const fetchUsers = useCallback(
//     async (
//       which: TabKey,
//       pageNo: number,
//       size: number,
//       stateKey: string,
//       silent = false,
//     ) => {
//       const id = ++reqId.current;
//       const endpoint = TABS.find((t) => t.key === which)!.endpoint;
//       try {
//         if (!silent) setLoading(true);
//         setError(null);
//         const token = await getAuthToken();
//         const response = await fetch(
//           `${BASE_URL}/admin/${endpoint}?page=${pageNo}&per_page=${size}&limit=${size}${
//             stateKey !== "all" ? `&state=${stateKey}` : ""
//           }`,
//           {
//             method: "GET",
//             headers: {
//               Authorization: `Bearer ${token}`,
//               Accept: "application/json",
//             },
//           },
//         );
//         const json = await response.json();
//         if (id !== reqId.current) return; // stale response

//         const block = json?.data;
//         if (!response.ok || !Array.isArray(block?.data)) {
//           setUsers([]);
//           setPagination(null);
//           setError(json?.message || "Failed to load users");
//           return;
//         }
//         setUsers(block.data);
//         setPagination({
//           total: Number(block.total ?? block.data.length),
//           per_page: Number(block.per_page ?? size),
//           current_page: Number(block.current_page ?? pageNo),
//           last_page: Number(block.last_page ?? 1),
//           from: block.from ?? null,
//           to: block.to ?? null,
//         });
//         // counts come from the unfiltered list so the chips stay accurate
//         if (stateKey === "all") setStateCounts(json?.state_counts || {});
//         setPage(pageNo);
//       } catch (err) {
//         if (id !== reqId.current) return;
//         console.log("USER MANAGEMENT ERROR:", err);
//         setUsers([]);
//         setPagination(null);
//         setError("Failed to load users");
//       } finally {
//         if (id === reqId.current) {
//           setLoading(false);
//           setRefreshing(false);
//         }
//       }
//     },
//     [],
//   );

//   // tab / page size / state change -> back to page 1 with the new filter
//   useEffect(() => {
//     fetchUsers(tab, 1, perPage, stateFilter);
//   }, [tab, perPage, stateFilter, fetchUsers]);

//   const switchTab = (t: TabKey) => {
//     if (t === tab) return;
//     setSearch("");
//     setStateFilter("all");
//     setUsers([]);
//     setPagination(null);
//     setStateCounts({});
//     setPage(1);
//     setTab(t);
//   };

//   const goToPage = (n: number) => {
//     if (!pagination || n < 1 || n > pagination.last_page || n === page) return;
//     scrollRef.current?.scrollTo({ y: 0, animated: true });
//     fetchUsers(tab, n, perPage, stateFilter);
//   };

//   const onRefresh = () => {
//     setRefreshing(true);
//     fetchUsers(tab, page, perPage, stateFilter, true);
//   };

//   const allCount = STATES.reduce(
//     (sum, s) => sum + (stateCounts[s.key] || 0),
//     0,
//   );

//   const filtered = useMemo(() => {
//     const q = search.trim().toLowerCase();
//     return users.filter((u) => {
//       if (!q) return true;
//       return [u.name, u.email, userPhone(u)]
//         .filter(Boolean)
//         .some((v) => String(v).toLowerCase().includes(q));
//     });
//   }, [users, search]);

//   // ─── Add / Edit ───
//   // client  -> Personal Information modal (opens even if the account is active)
//   // partner -> Personal Information, then Next -> Documents
//   // staff   -> Personal Information, then Security Licence -> activate
//   const handleAdd = () => setFormModal({ visible: true, user: null });
//   const handleEdit = (u: AppUser) => setFormModal({ visible: true, user: u });
//   const closeFormModal = () => setFormModal((f) => ({ ...f, visible: false }));
//   const onFormChanged = (message?: string) => {
//     if (message) Toast.show({ type: "success", text1: message });
//     fetchUsers(tab, page, perPage, stateFilter, true);
//   };
//   // POST user-approved-status/{id}  payload: { admin_approved: 0 | 1 }
//   const handleApproveToggle = async (u: AppUser, next: boolean) => {
//     if (approvingId != null) return;
//     const value = next ? 1 : 0;
//     const apply = (v: number) =>
//       setUsers((prev) =>
//         prev.map((x) => (x.id === u.id ? { ...x, admin_approved: v } : x)),
//       );

//     try {
//       setApprovingId(u.id);
//       apply(value); // optimistic
//       const token = await getAuthToken();
//       const init = {
//         method: "POST",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           Accept: "application/json",
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({ admin_approved: value }),
//       };
//       let response = await fetch(
//         `${BASE_URL}/user-approved-status/${u.id}`,
//         init,
//       );
//       if (response.status === 404) {
//         response = await fetch(
//           `${BASE_URL}/admin/user-approved-status/${u.id}`,
//           init,
//         );
//       }
//       const json = await response.json().catch(() => null);
//       console.log(`user-approved-status/${u.id} response:`, json);

//       if (!response.ok || json?.success === false) {
//         apply(value === 1 ? 0 : 1); // revert
//         Toast.show({
//           type: "error",
//           text1: json?.message || "Failed to update status.",
//         });
//         return;
//       }

//       // sync the card with the server (is_active + admin_approved)
//       const d = json?.data;
//       if (d) {
//         setUsers((prev) =>
//           prev.map((x) =>
//             x.id === u.id
//               ? {
//                   ...x,
//                   is_active: d.is_active ?? x.is_active,
//                   admin_approved:
//                     d.admin_approved === undefined
//                       ? x.admin_approved
//                       : d.admin_approved
//                       ? 1
//                       : 0,
//                 }
//               : x,
//           ),
//         );
//       }
//       // "User activated successfully" / "User deactivated successfully"
//       Toast.show({
//         type: "success",
//         text1:
//           json?.message ||
//           (value === 1
//             ? "User activated successfully"
//             : "User deactivated successfully"),
//       });
//     } catch (err) {
//       console.log("APPROVE STATUS ERROR:", err);
//       apply(value === 1 ? 0 : 1); // revert
//       Toast.show({ type: "error", text1: "Network error. Please try again." });
//     } finally {
//       setApprovingId(null);
//     }
//   };
//   // picker -> confirm dialog
//   const handleChangeType = (u: AppUser, to: (typeof TABS)[number]) => {
//     setTypeUser(null);
//     setConfirmType({ user: u, to });
//   };

//   // POST change-user-type  payload: { user_id, user_type }
//   const submitChangeType = async () => {
//     if (!confirmType) return;
//     const { user, to } = confirmType;
//     try {
//       setChangingType(true);
//       const token = await getAuthToken();
//       const init = {
//         method: "POST",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           Accept: "application/json",
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           user_id: user.id,
//           user_type: USER_TYPE_VALUE[to.key],
//         }),
//       };
//       let response = await fetch(`${BASE_URL}/change-user-type`, init);
//       if (response.status === 404) {
//         response = await fetch(`${BASE_URL}/admin/change-user-type`, init);
//       }
//       const json = await response.json().catch(() => null);
//       console.log("change-user-type response:", json);

//       if (!response.ok || json?.success === false) {
//         Toast.show({
//           type: "error",
//           text1: json?.message || "Failed to change user type.",
//         });
//         return;
//       }
//       setConfirmType(null);
//       Toast.show({
//         type: "success",
//         text1: json?.message || "User type changed successfully",
//       });
//       // the user now belongs to another tab, so reload this list
//       fetchUsers(tab, page, perPage, stateFilter, true);
//     } catch (err) {
//       console.log("CHANGE USER TYPE ERROR:", err);
//       Toast.show({ type: "error", text1: "Network error. Please try again." });
//     } finally {
//       setChangingType(false);
//     }
//   };
//   // value used for delete endpoints
//   const DELETE_ENDPOINT: Record<TabKey, string> = {
//     client: "customers-delete",
//     partner: "contractors-delete", // adjust if your backend uses a different name
//     staff: "rp-staff-delete", // adjust if your backend uses a different name
//   };

//   const handleDelete = (u: AppUser) => {
//     Alert.alert(
//       "Delete User",
//       `Are you sure you want to delete ${u.name || "this user"}?`,
//       [
//         { text: "Cancel", style: "cancel" },
//         {
//           text: "Delete",
//           style: "destructive",
//           onPress: async () => {
//             try {
//               const token = await getAuthToken();
//               const endpoint = DELETE_ENDPOINT[tab];

//               const init = {
//                 method: "DELETE",
//                 headers: {
//                   Authorization: `Bearer ${token}`,
//                   Accept: "application/json",
//                 },
//                 // no body – payload is null
//               };

//               let response = await fetch(
//                 `${BASE_URL}/admin/${endpoint}/${u.id}`,
//                 init,
//               );

//               // fallback if route is registered without /admin
//               if (response.status === 404) {
//                 response = await fetch(`${BASE_URL}/${endpoint}/${u.id}`, init);
//               }

//               const json = await response.json().catch(() => null);
//               console.log(`${endpoint}/${u.id} response:`, json);

//               if (!response.ok || json?.success === false) {
//                 Toast.show({
//                   type: "error",
//                   text1: json?.message || "Failed to delete user.",
//                 });
//                 return;
//               }

//               // success
//               Toast.show({
//                 type: "success",
//                 text1: json?.message || "Customer deleted successfully",
//               });

//               // close view modal if it was open on this user
//               if (viewUser?.id === u.id) setViewUser(null);

//               // refresh current list
//               fetchUsers(tab, page, perPage, stateFilter, true);
//             } catch (err) {
//               console.log("DELETE USER ERROR:", err);
//               Toast.show({
//                 type: "error",
//                 text1: "Network error. Please try again.",
//               });
//             }
//           },
//         },
//       ],
//     );
//   };

//   const typeOptions = TABS.filter((t) => t.key !== tab);

//   const renderUser = (u: AppUser) => {
//     const active = u.is_active === true || u.is_active === 1;
//     const approved = u.admin_approved === 1 || u.admin_approved === true;
//     const img = userImage(u);

//     return (
//       <View key={u.id} style={styles.card}>
//         <View style={styles.cardHeader}>
//           {img ? (
//             <Image source={{ uri: img }} style={styles.avatar} />
//           ) : (
//             <View style={styles.avatar}>
//               <Text style={styles.avatarText}>{getInitials(u.name)}</Text>
//             </View>
//           )}
//           <View style={{ flex: 1, marginHorizontal: 12 }}>
//             <Text style={styles.userName} numberOfLines={1}>
//               {u.name || "-"}
//             </Text>
//             <Text style={styles.userEmail} numberOfLines={1}>
//               {u.email || "—"}
//             </Text>
//           </View>
//           <View
//             style={[
//               styles.statusBadge,
//               { backgroundColor: active ? COLORS.successBg : COLORS.dangerBg },
//             ]}
//           >
//             <Text
//               style={[
//                 styles.statusText,
//                 { color: active ? COLORS.success : COLORS.danger },
//               ]}
//             >
//               {active ? "Active" : "Inactive"}
//             </Text>
//           </View>
//         </View>

//         <View style={styles.divider} />

//         <View style={styles.detailsGrid}>
//           <View style={styles.detailItem}>
//             <Text style={styles.detailLabel}>Phone</Text>
//             <Text style={styles.detailValue} numberOfLines={1}>
//               {userPhone(u)}
//             </Text>
//           </View>
//           <View style={styles.detailItem}>
//             <Text style={styles.detailLabel}>Location</Text>
//             <Text style={styles.detailValue} numberOfLines={1}>
//               {userLocation(u)}
//             </Text>
//           </View>
//           <View style={styles.detailItem}>
//             <Text style={styles.detailLabel}>Created At</Text>
//             <Text style={styles.detailValue} numberOfLines={1}>
//               {formatDate(u.created_at)}
//             </Text>
//           </View>
//         </View>

//         <View style={styles.rowBetween}>
//           <View style={styles.approvedWrap}>
//             <Text style={styles.detailLabelInline}>Approved</Text>
//             <Switch
//               value={approved}
//               disabled={approvingId === u.id}
//               onValueChange={(v) => handleApproveToggle(u, v)}
//               trackColor={{ false: COLORS.surface2, true: COLORS.primary }}
//               thumbColor="#fff"
//               style={styles.switch} // ← add this
//             />
//           </View>
//           <TouchableOpacity
//             style={styles.typeBtn}
//             activeOpacity={0.8}
//             onPress={() => setTypeUser(u)}
//           >
//             <Text style={styles.typeBtnText}>Change Type</Text>
//             <ChevronDown size={14} color={COLORS.textSecondary} />
//           </TouchableOpacity>
//         </View>

//         <View style={styles.actionRow}>
//           <TouchableOpacity
//             style={[styles.actionBtn, styles.actionBtnPrimary]}
//             activeOpacity={0.75}
//             onPress={() => setViewUser(u)}
//           >
//             <Eye size={14} color="#fff" />
//             <Text style={styles.actionPrimaryText}>View</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[styles.actionBtn, styles.actionBtnOutline]}
//             activeOpacity={0.75}
//             onPress={() => handleEdit(u)}
//           >
//             <Pencil size={14} color={COLORS.primary} />
//             <Text style={styles.actionOutlineText}>Edit</Text>
//           </TouchableOpacity>
//           <TouchableOpacity
//             style={[styles.actionBtn, styles.actionBtnDanger]}
//             activeOpacity={0.75}
//             onPress={() => handleDelete(u)}
//           >
//             <Trash2 size={14} color={COLORS.danger} />
//             <Text style={styles.actionDangerText}>Delete</Text>
//           </TouchableOpacity>
//         </View>
//       </View>
//     );
//   };

//   const pages = pagination ? buildPages(page, pagination.last_page) : [];

//   return (
//     <View style={styles.container}>
//       <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

//       <LinearGradient
//         colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
//         start={{ x: 0, y: 0 }}
//         end={{ x: 1, y: 1 }}
//         style={styles.hero}
//       >
//         <View style={styles.heroTop}>
//           <TouchableOpacity
//             style={styles.iconBtn}
//             onPress={() => navigation.goBack()}
//             activeOpacity={0.8}
//           >
//             <ArrowLeft size={18} color={COLORS.text} />
//           </TouchableOpacity>
//           <View style={styles.eyebrowRow}>
//             <View style={styles.eyebrowDot} />
//             <Text style={styles.eyebrowText}>ADMIN</Text>
//           </View>
//         </View>
//         <Text style={styles.heroTitle}>User Management</Text>
//         <Text style={styles.heroSub}>
//           Manage permissions and details for all account types.
//         </Text>
//       </LinearGradient>

//       {/* Tabs */}
//       <View style={styles.tabs}>
//         {TABS.map((t) => {
//           const active = tab === t.key;
//           return (
//             <TouchableOpacity
//               key={t.key}
//               style={[styles.tab, active && styles.tabActive]}
//               activeOpacity={0.85}
//               onPress={() => switchTab(t.key)}
//             >
//               <Text style={[styles.tabText, active && styles.tabTextActive]}>
//                 {t.label}
//               </Text>
//             </TouchableOpacity>
//           );
//         })}
//       </View>

//       <ScrollView
//         ref={scrollRef}
//         contentContainerStyle={styles.listContent}
//         showsVerticalScrollIndicator={false}
//         keyboardShouldPersistTaps="handled"
//         refreshControl={
//           <RefreshControl
//             refreshing={refreshing}
//             onRefresh={onRefresh}
//             tintColor={COLORS.primary}
//             colors={[COLORS.primary]}
//           />
//         }
//       >
//         {/* Search + per page */}
//         <View style={styles.searchRow}>
//           <View style={styles.searchBox}>
//             <Search size={16} color={COLORS.textMuted} />
//             <TextInput
//               value={search}
//               onChangeText={setSearch}
//               placeholder={`Search ${currentTab.label.toLowerCase()}s...`}
//               placeholderTextColor={COLORS.textMuted}
//               style={styles.searchInput}
//             />
//             {!!search && (
//               <TouchableOpacity
//                 onPress={() => setSearch("")}
//                 hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
//               >
//                 <X size={16} color={COLORS.textSecondary} />
//               </TouchableOpacity>
//             )}
//           </View>
//           <TouchableOpacity
//             style={styles.perPageBtn}
//             activeOpacity={0.85}
//             onPress={() => setPerPageOpen(true)}
//           >
//             <Text style={styles.perPageText}>{perPage} / page</Text>
//             <ChevronDown size={14} color={COLORS.textSecondary} />
//           </TouchableOpacity>
//         </View>

//         {/* State filter */}
//         <ScrollView
//           horizontal
//           showsHorizontalScrollIndicator={false}
//           contentContainerStyle={styles.filterRow}
//         >
//           <TouchableOpacity
//             activeOpacity={0.85}
//             style={[
//               styles.stateChip,
//               stateFilter === "all" && styles.stateChipActive,
//             ]}
//             onPress={() => setStateFilter("all")}
//           >
//             <Text
//               style={[
//                 styles.stateText,
//                 stateFilter === "all" && styles.stateTextActive,
//               ]}
//             >
//               All
//             </Text>
//             <View style={styles.countPill}>
//               <Text style={styles.countText}>{allCount}</Text>
//             </View>
//           </TouchableOpacity>
//           {STATES.map((s) => {
//             const active = stateFilter === s.key;
//             return (
//               <TouchableOpacity
//                 key={s.key}
//                 activeOpacity={0.85}
//                 style={[styles.stateChip, active && styles.stateChipActive]}
//                 onPress={() => setStateFilter(s.key)}
//               >
//                 <Text
//                   style={[styles.stateText, active && styles.stateTextActive]}
//                 >
//                   {s.label}
//                 </Text>
//                 <View style={styles.countPill}>
//                   <Text style={styles.countText}>
//                     {stateCounts[s.key] || 0}
//                   </Text>
//                 </View>
//               </TouchableOpacity>
//             );
//           })}
//         </ScrollView>

//         {/* Body */}
//         {loading ? (
//           <View style={styles.emptyContainer}>
//             <ActivityIndicator size="large" color={COLORS.primary} />
//             <Text style={[styles.emptyText, { marginTop: 16 }]}>
//               Loading users…
//             </Text>
//           </View>
//         ) : error ? (
//           <View style={styles.emptyContainer}>
//             <Text style={[styles.emptyText, { color: COLORS.danger }]}>
//               {error}
//             </Text>
//             <TouchableOpacity
//               style={styles.retryBtn}
//               onPress={() => fetchUsers(tab, page, perPage, stateFilter)}
//             >
//               <Text style={styles.retryText}>Retry</Text>
//             </TouchableOpacity>
//           </View>
//         ) : filtered.length === 0 ? (
//           <View style={styles.emptyContainer}>
//             <Text style={styles.emptyIcon}>👥</Text>
//             <Text style={styles.emptyTitle}>No users found</Text>
//           </View>
//         ) : (
//           filtered.map(renderUser)
//         )}

//         {/* Pagination */}
//         {!loading && !error && pagination && pagination.last_page > 0 && (
//           <View style={styles.pager}>
//             <Text style={styles.showing}>
//               {`Showing ${pagination.from ?? 0} to ${pagination.to ?? 0} of ${
//                 pagination.total
//               }`}
//             </Text>
//             <View style={styles.pagerBtns}>
//               <TouchableOpacity
//                 style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
//                 disabled={page <= 1}
//                 onPress={() => goToPage(page - 1)}
//               >
//                 <ChevronLeft size={16} color={COLORS.text} />
//               </TouchableOpacity>
//               {pages.map((p) =>
//                 typeof p === "string" ? (
//                   <Text key={p} style={styles.gap}>
//                     …
//                   </Text>
//                 ) : (
//                   <TouchableOpacity
//                     key={p}
//                     style={[styles.pageBtn, p === page && styles.pageBtnActive]}
//                     onPress={() => goToPage(p)}
//                   >
//                     <Text style={styles.pageBtnText}>{p}</Text>
//                   </TouchableOpacity>
//                 ),
//               )}
//               <TouchableOpacity
//                 style={[
//                   styles.pageBtn,
//                   page >= pagination.last_page && styles.pageBtnDisabled,
//                 ]}
//                 disabled={page >= pagination.last_page}
//                 onPress={() => goToPage(page + 1)}
//               >
//                 <ChevronRight size={16} color={COLORS.text} />
//               </TouchableOpacity>
//             </View>
//           </View>
//         )}
//       </ScrollView>

//       {/* Add button */}
//       <TouchableOpacity
//         style={styles.fab}
//         activeOpacity={0.85}
//         onPress={handleAdd}
//       >
//         <Plus size={26} color="#fff" />
//       </TouchableOpacity>

//       {/* Add / Edit user */}
//       <AdminUserFormModal
//         visible={formModal.visible}
//         mode={tab}
//         user={formModal.user}
//         onClose={closeFormModal}
//         onChanged={onFormChanged}
//       />

//       {/* Per page picker */}
//       <Modal
//         visible={perPageOpen}
//         transparent
//         animationType="fade"
//         onRequestClose={() => setPerPageOpen(false)}
//       >
//         <TouchableOpacity
//           style={styles.centerOverlay}
//           activeOpacity={1}
//           onPress={() => setPerPageOpen(false)}
//         >
//           <View style={styles.pickerCard}>
//             <Text style={styles.pickerTitle}>Items per page</Text>
//             {PER_PAGE_OPTIONS.map((n) => (
//               <TouchableOpacity
//                 key={n}
//                 style={styles.pickerRow}
//                 onPress={() => {
//                   setPerPageOpen(false);
//                   if (n !== perPage) setPerPage(n);
//                 }}
//               >
//                 <Text
//                   style={[
//                     styles.pickerText,
//                     n === perPage && {
//                       color: COLORS.primaryLight,
//                       fontWeight: "700",
//                     },
//                   ]}
//                 >
//                   {n} / page
//                 </Text>
//                 {n === perPage && (
//                   <Check size={16} color={COLORS.primaryLight} />
//                 )}
//               </TouchableOpacity>
//             ))}
//           </View>
//         </TouchableOpacity>
//       </Modal>

//       {/* Change type picker */}
//       <Modal
//         visible={!!typeUser}
//         transparent
//         animationType="fade"
//         onRequestClose={() => setTypeUser(null)}
//       >
//         <TouchableOpacity
//           style={styles.centerOverlay}
//           activeOpacity={1}
//           onPress={() => setTypeUser(null)}
//         >
//           <View style={styles.pickerCard}>
//             <Text style={styles.pickerTitle}>Change Type</Text>
//             <Text style={styles.pickerSub} numberOfLines={1}>
//               {typeUser?.name}
//             </Text>
//             {typeOptions.map((opt) => (
//               <TouchableOpacity
//                 key={opt.key}
//                 style={styles.pickerRow}
//                 onPress={() => typeUser && handleChangeType(typeUser, opt)}
//               >
//                 <Text style={styles.pickerText}>{opt.label}</Text>
//               </TouchableOpacity>
//             ))}
//           </View>
//         </TouchableOpacity>
//       </Modal>

//       {/* Confirm type change */}
//       <Modal
//         visible={!!confirmType}
//         transparent
//         animationType="fade"
//         onRequestClose={() => !changingType && setConfirmType(null)}
//       >
//         <View style={styles.centerOverlay}>
//           <View style={styles.confirmCard}>
//             <View style={styles.confirmHeader}>
//               <View style={styles.confirmIcon}>
//                 <ArrowLeftRight size={20} color={COLORS.blue} />
//               </View>
//               <View style={{ flex: 1, marginLeft: 12 }}>
//                 <Text style={styles.confirmTitle}>Confirm Type Change</Text>
//                 <Text style={styles.confirmSub}>
//                   This will move the user to a different record type.
//                 </Text>
//               </View>
//             </View>
//             <View style={styles.confirmDivider} />
//             <Text style={styles.confirmMessage}>
//               {`Change ${confirmType?.user.name || "this user"}'s type to ${
//                 confirmType?.to.label
//               }?`}
//             </Text>
//             <View style={styles.confirmButtons}>
//               <TouchableOpacity
//                 style={styles.confirmCancel}
//                 disabled={changingType}
//                 onPress={() => setConfirmType(null)}
//               >
//                 <Text style={styles.confirmCancelText}>Cancel</Text>
//               </TouchableOpacity>
//               <TouchableOpacity
//                 style={[styles.confirmYes, changingType && { opacity: 0.6 }]}
//                 disabled={changingType}
//                 activeOpacity={0.85}
//                 onPress={submitChangeType}
//               >
//                 {changingType ? (
//                   <ActivityIndicator color="#fff" />
//                 ) : (
//                   <Text style={styles.confirmYesText}>Yes, Change</Text>
//                 )}
//               </TouchableOpacity>
//             </View>
//           </View>
//         </View>
//       </Modal>

//       {/* View user */}
//       <Modal
//         visible={!!viewUser}
//         transparent
//         animationType="slide"
//         onRequestClose={() => setViewUser(null)}
//       >
//         <View style={styles.modalOverlay}>
//           <View style={styles.modalSheet}>
//             <View style={styles.modalHeader}>
//               {viewUser && userImage(viewUser) ? (
//                 <Image
//                   source={{ uri: userImage(viewUser)! }}
//                   style={styles.avatar}
//                 />
//               ) : (
//                 <View style={styles.avatar}>
//                   <Text style={styles.avatarText}>
//                     {getInitials(viewUser?.name)}
//                   </Text>
//                 </View>
//               )}
//               <View style={{ flex: 1, marginHorizontal: 12 }}>
//                 <Text style={styles.modalTitle} numberOfLines={1}>
//                   {viewUser?.name}
//                 </Text>
//                 <Text style={styles.userEmail} numberOfLines={1}>
//                   {viewUser?.staffo_id || currentTab.singular}
//                 </Text>
//               </View>
//               <TouchableOpacity
//                 style={styles.closeBtn}
//                 onPress={() => setViewUser(null)}
//               >
//                 <X size={16} color={COLORS.textSecondary} />
//               </TouchableOpacity>
//             </View>

//             <View style={styles.infoRow}>
//               <Mail size={15} color={COLORS.textMuted} />
//               <Text style={styles.infoText}>{viewUser?.email || "—"}</Text>
//             </View>
//             <View style={styles.infoRow}>
//               <Phone size={15} color={COLORS.textMuted} />
//               <Text style={styles.infoText}>
//                 {viewUser ? userPhone(viewUser) : "—"}
//               </Text>
//             </View>
//             <View style={styles.infoRow}>
//               <MapPin size={15} color={COLORS.textMuted} />
//               <Text style={styles.infoText}>
//                 {viewUser?.address || (viewUser ? userLocation(viewUser) : "—")}
//               </Text>
//             </View>

//             <View
//               style={[
//                 styles.detailsGrid,
//                 { paddingHorizontal: 0, marginTop: 8 },
//               ]}
//             >
//               <View style={styles.detailItem}>
//                 <Text style={styles.detailLabel}>Created At</Text>
//                 <Text style={styles.detailValue}>
//                   {formatDate(viewUser?.created_at)}
//                 </Text>
//               </View>
//               <View style={styles.detailItem}>
//                 <Text style={styles.detailLabel}>Approved</Text>
//                 <Text style={styles.detailValue}>
//                   {viewUser?.admin_approved === 1 ||
//                   viewUser?.admin_approved === true
//                     ? "Yes"
//                     : "No"}
//                 </Text>
//               </View>
//             </View>
//           </View>
//         </View>
//       </Modal>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: COLORS.background,
//     paddingTop: Platform.OS === "ios" ? 15 : 40,
//   },
//   hero: {
//     marginHorizontal: 12,
//     marginBottom: 14,
//     padding: 16,
//     borderRadius: 24,
//     borderWidth: 1,
//     borderColor: COLORS.primaryBorder,
//     overflow: "hidden",
//   },
//   heroTop: { flexDirection: "row", alignItems: "center", marginBottom: 5 },
//   iconBtn: {
//     width: 36,
//     height: 36,
//     borderRadius: 18,
//     backgroundColor: COLORS.card,
//     alignItems: "center",
//     justifyContent: "center",
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   eyebrowRow: { flexDirection: "row", alignItems: "center", marginLeft: 12 },
//   eyebrowDot: {
//     width: 8,
//     height: 8,
//     borderRadius: 4,
//     backgroundColor: COLORS.success,
//     marginRight: 6,
//   },
//   eyebrowText: {
//     color: COLORS.primaryLight,
//     fontSize: 10.5,
//     fontWeight: "800",
//     letterSpacing: 1.5,
//   },
//   heroTitle: {
//     color: COLORS.text,
//     fontSize: 18,
//     fontWeight: "800",
//     letterSpacing: -0.4,
//   },
//   heroSub: { color: COLORS.textSecondary, fontSize: 11.5, marginTop: 2 },

//   tabs: { flexDirection: "row", paddingHorizontal: 16, gap: 8 },
//   tab: {
//     paddingHorizontal: 16,
//     paddingVertical: 10,
//     borderRadius: 7,
//     backgroundColor: COLORS.surface,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
//   tabText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "700" },
//   tabTextActive: { color: "#fff" },

//   listContent: { paddingHorizontal: 16, paddingBottom: 100, paddingTop: 12 },
//   searchRow: { flexDirection: "row", gap: 8 },
//   searchBox: {
//     flex: 1,
//     flexDirection: "row",
//     alignItems: "center",
//     backgroundColor: COLORS.surface,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 10,
//     paddingHorizontal: 12,
//   },
//   searchInput: {
//     flex: 1,
//     color: COLORS.text,
//     fontSize: 12,
//     paddingVertical: 9,
//     paddingHorizontal: 8,
//   },
//   perPageBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 4,
//     backgroundColor: COLORS.surface,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 10,
//     paddingHorizontal: 12,
//   },
//   perPageText: { color: COLORS.text, fontSize: 11, fontWeight: "600" },

//   filterRow: { gap: 8, paddingVertical: 12 },
//   stateChip: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 5,
//     paddingHorizontal: 10,
//     paddingVertical: 6,
//     borderRadius: 20,
//     backgroundColor: COLORS.surface,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   stateChipActive: {
//     backgroundColor: COLORS.primary,
//     borderColor: COLORS.primary,
//   },
//   stateText: { color: COLORS.textSecondary, fontSize: 10.5, fontWeight: "600" },
//   stateTextActive: { color: "#fff" },
//   countPill: {
//     minWidth: 18,
//     height: 18,
//     borderRadius: 9,
//     paddingHorizontal: 6,
//     backgroundColor: COLORS.limeGlow,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   countText: { color: COLORS.lime, fontSize: 10.5, fontWeight: "700" },

//   card: {
//     backgroundColor: COLORS.surface,
//     borderRadius: 20,
//     marginBottom: 14,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     overflow: "hidden",
//   },
//   cardHeader: {
//     flexDirection: "row",
//     alignItems: "center",
//     paddingHorizontal: 16,
//     paddingTop: 16,
//     paddingBottom: 7,
//   },
//   avatar: {
//     width: 40,
//     height: 40,
//     borderRadius: 20,
//     backgroundColor: COLORS.primary,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   avatarText: { color: "#fff", fontSize: 14, fontWeight: "800" },
//   userName: { fontSize: 14, fontWeight: "800", color: COLORS.text },
//   userEmail: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
//   statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
//   statusText: {
//     fontSize: 9,
//     fontWeight: "700",
//     letterSpacing: 0.5,
//     textTransform: "uppercase",
//   },
//   divider: { height: 1, backgroundColor: COLORS.border, marginHorizontal: 16 },
//   detailsGrid: {
//     flexDirection: "row",
//     paddingHorizontal: 16,
//     paddingVertical: 9,
//     gap: 10,
//   },
//   detailItem: { flex: 1 },
//   detailLabel: {
//     fontSize: 9,
//     color: COLORS.textMuted,
//     letterSpacing: 0.2,
//     textTransform: "uppercase",
//     marginBottom: 3,
//   },
//   detailLabelInline: {
//     fontSize: 9,
//     color: COLORS.textMuted,
//     letterSpacing: 0.2,
//     textTransform: "uppercase",
//   },
//   detailValue: {
//     fontSize: 11,
//     color: COLORS.textSecondary,
//     fontWeight: "500",
//   },
//   rowBetween: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     paddingHorizontal: 16,
//     paddingBottom: 12,
//   },
//   approvedWrap: { flexDirection: "row", alignItems: "center", gap: 10 },
//   switch: {
//     transform: [{ scaleX: 0.75 }, { scaleY: 0.75 }],
//   },
//   typeBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 8,
//     paddingHorizontal: 12,
//     paddingVertical: 7,
//   },
//   typeBtnText: {
//     color: COLORS.textSecondary,
//     fontSize: 10,
//     fontWeight: "600",
//   },

//   actionRow: {
//     flexDirection: "row",
//     borderTopWidth: 1,
//     borderTopColor: COLORS.border,
//   },
//   actionBtn: {
//     flex: 1,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 12,
//     gap: 6,
//   },
//   actionBtnPrimary: { backgroundColor: COLORS.primary },
//   actionPrimaryText: { color: "#fff", fontSize: 12.5, fontWeight: "700" },
//   actionBtnOutline: {
//     borderLeftWidth: 1,
//     borderRightWidth: 1,
//     borderColor: COLORS.border,
//   },
//   actionOutlineText: {
//     color: COLORS.primary,
//     fontSize: 12.5,
//     fontWeight: "700",
//   },
//   actionBtnDanger: { backgroundColor: COLORS.dangerBg },
//   actionDangerText: { color: COLORS.danger, fontSize: 12.5, fontWeight: "700" },

//   pager: { marginTop: 8 },
//   showing: { color: COLORS.textMuted, fontSize: 12.5, marginBottom: 12 },
//   pagerBtns: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     flexWrap: "wrap",
//     gap: 6,
//   },
//   pageBtn: {
//     minWidth: 36,
//     height: 36,
//     paddingHorizontal: 8,
//     borderRadius: 10,
//     backgroundColor: COLORS.surface,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   pageBtnActive: {
//     backgroundColor: COLORS.primary,
//     borderColor: COLORS.primary,
//   },
//   pageBtnDisabled: { opacity: 0.4 },
//   pageBtnText: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
//   gap: { color: COLORS.textMuted, fontSize: 14, paddingHorizontal: 2 },

//   emptyContainer: { alignItems: "center", paddingTop: 70 },
//   emptyIcon: { fontSize: 48, marginBottom: 12 },
//   emptyTitle: {
//     fontSize: 17,
//     fontWeight: "600",
//     color: COLORS.textSecondary,
//     marginBottom: 6,
//   },
//   emptyText: { fontSize: 14, color: COLORS.textMuted, textAlign: "center" },
//   retryBtn: {
//     marginTop: 14,
//     paddingHorizontal: 22,
//     paddingVertical: 10,
//     borderRadius: 12,
//     backgroundColor: COLORS.primary,
//   },
//   retryText: { color: "#fff", fontWeight: "700", fontSize: 13 },

//   fab: {
//     position: "absolute",
//     right: 20,
//     bottom: 28,
//     width: 56,
//     height: 56,
//     borderRadius: 28,
//     backgroundColor: COLORS.primary,
//     alignItems: "center",
//     justifyContent: "center",
//     shadowColor: COLORS.primary,
//     shadowOffset: { width: 0, height: 6 },
//     shadowOpacity: 0.4,
//     shadowRadius: 12,
//     elevation: 8,
//   },

//   centerOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(0,0,0,0.7)",
//     justifyContent: "center",
//     alignItems: "center",
//     paddingHorizontal: 30,
//   },
//   pickerCard: {
//     width: "100%",
//     maxWidth: 340,
//     backgroundColor: COLORS.surface,
//     borderRadius: 20,
//     borderWidth: 1,
//     borderColor: COLORS.border,
//     paddingVertical: 14,
//   },
//   pickerTitle: {
//     color: COLORS.text,
//     fontSize: 16,
//     fontWeight: "700",
//     paddingHorizontal: 18,
//     paddingTop: 4,
//   },
//   pickerSub: {
//     color: COLORS.textMuted,
//     fontSize: 12,
//     paddingHorizontal: 18,
//     marginTop: 2,
//     marginBottom: 6,
//   },
//   pickerRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     paddingHorizontal: 18,
//     paddingVertical: 14,
//   },
//   pickerText: { color: COLORS.textSecondary, fontSize: 14.5 },

//   confirmCard: {
//     width: "100%",
//     maxWidth: 420,
//     backgroundColor: COLORS.cardElevated,
//     borderRadius: 22,
//     borderWidth: 1,
//     borderColor: COLORS.primaryBorder,
//     overflow: "hidden",
//     paddingBottom: 18,
//   },
//   confirmHeader: { flexDirection: "row", alignItems: "center", padding: 18 },
//   confirmIcon: {
//     width: 42,
//     height: 42,
//     borderRadius: 21,
//     backgroundColor: "rgba(75,158,245,0.15)",
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   confirmTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
//   confirmSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
//   confirmDivider: { height: 1, backgroundColor: COLORS.border },
//   confirmMessage: {
//     color: COLORS.textSecondary,
//     fontSize: 14.5,
//     lineHeight: 22,
//     padding: 18,
//   },
//   confirmButtons: {
//     flexDirection: "row",
//     justifyContent: "flex-end",
//     gap: 10,
//     paddingHorizontal: 18,
//   },
//   confirmCancel: {
//     paddingHorizontal: 20,
//     paddingVertical: 12,
//     borderRadius: 24,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   confirmCancelText: {
//     color: COLORS.textSecondary,
//     fontWeight: "700",
//     fontSize: 13.5,
//   },
//   confirmYes: {
//     minWidth: 120,
//     alignItems: "center",
//     justifyContent: "center",
//     paddingHorizontal: 20,
//     paddingVertical: 12,
//     borderRadius: 24,
//     backgroundColor: COLORS.primary,
//   },
//   confirmYesText: { color: "#fff", fontWeight: "800", fontSize: 13.5 },

//   modalOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(0,0,0,0.7)",
//     justifyContent: "flex-end",
//   },
//   modalSheet: {
//     backgroundColor: COLORS.surface,
//     borderTopLeftRadius: 28,
//     borderTopRightRadius: 28,
//     paddingHorizontal: 20,
//     paddingTop: 20,
//     paddingBottom: 36,
//     borderTopWidth: 1,
//     borderColor: COLORS.border,
//   },
//   modalHeader: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
//   modalTitle: { fontSize: 17, fontWeight: "700", color: COLORS.text },
//   closeBtn: {
//     width: 30,
//     height: 30,
//     borderRadius: 16,
//     backgroundColor: COLORS.surface2,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   infoRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 10,
//     marginBottom: 12,
//   },
//   infoText: { flex: 1, color: COLORS.textSecondary, fontSize: 14 },
// });

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  Modal,
  Image,
  Switch,
  Platform,
} from "react-native";
import {
  ArrowLeft,
  Search,
  Plus,
  Eye,
  Pencil,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  MapPin,
  Phone,
  Mail,
  ArrowLeftRight,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import Toast from "react-native-toast-message";
import { BASE_URL, getAuthToken } from "../services/authApi";
import AdminUserFormModal from "./AdminUserFormModal";

// ─── Theme ───
const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryGlow: "rgba(8,127,114,0.22)",
  primaryBorder: "rgba(8,127,114,0.40)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166,190,78,0.16)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  successBg: "rgba(52,200,138,0.14)",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  warning: "#F5A623",
  blue: "#4B9EF5",
  purple: "#A78BFA",
  slate: "#8C9BB5",
  amber: "#D9792B",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
  surface2: "#131D1B",
  border: "rgba(255,255,255,0.09)",
};

const HOST = "https://apis-staging.staffoo.com.au";

type TabKey = "client" | "partner" | "staff";

const TABS: {
  key: TabKey;
  label: string;
  singular: string;
  endpoint: string;
}[] = [
  {
    key: "client",
    label: "Client",
    singular: "Client",
    endpoint: "get-customers",
  },
  {
    key: "partner",
    label: "Resource Partner",
    singular: "Resource Partner",
    endpoint: "get-contractors",
  },
  { key: "staff", label: "Staff", singular: "Staff", endpoint: "get-rp-staff" },
];

const STATES: { key: string; label: string }[] = [
  { key: "vic", label: "Victoria" },
  { key: "nsw", label: "New South Wales" },
  { key: "qld", label: "Queensland" },
  { key: "wa", label: "Western Australia" },
  { key: "sa", label: "South Australia" },
  { key: "tas", label: "Tasmania" },
  { key: "act", label: "ACT" },
  { key: "nt", label: "Northern Territory" },
];

const PER_PAGE_OPTIONS = [10, 20, 50, 100];

const USER_TYPE_VALUE: Record<TabKey, string> = {
  client: "customer",
  partner: "contractor",
  staff: "staff",
};

type AppUser = {
  id: number;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  is_active?: boolean | number | null;
  admin_approved?: number | boolean | null;
  created_at?: string | null;
  profile_image?: string | null;
  staffo_id?: string | null;
  user_type?: string | null;
  [key: string]: any;
};

type Pagination = {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  from: number | null;
  to: number | null;
};

const getInitials = (name?: string | null) => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const formatDate = (s?: string | null) => {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "—";
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1,
  ).padStart(2, "0")}/${d.getFullYear()}`;
};

const userPhone = (u: AppUser) =>
  u.phone || u.customer?.phone || u.contractor?.phone || u.staff?.phone || "—";

const userLocation = (u: AppUser) => {
  const st = u.state ? String(u.state).toUpperCase() : "";
  const parts = [u.city, st].filter(Boolean);
  return parts.length ? parts.join(", ") : "—";
};

const userImage = (u: AppUser) => {
  const p =
    u.profile_image || u.customer?.profile_image || u.staff?.profile_image;
  if (!p) return null;
  return String(p).startsWith("http") ? String(p) : `${HOST}/storage/${p}`;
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

// Lightweight skeleton card while first load is in progress
const SkeletonCard = () => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      <View style={[styles.avatar, styles.skeleton]} />
      <View style={{ flex: 1, marginHorizontal: 12, gap: 8 }}>
        <View style={[styles.skeletonLine, { width: "55%" }]} />
        <View style={[styles.skeletonLine, { width: "75%", height: 12 }]} />
      </View>
      <View
        style={[styles.skeleton, { width: 64, height: 24, borderRadius: 12 }]}
      />
    </View>
    <View style={styles.divider} />
    <View style={styles.detailsGrid}>
      <View style={[styles.skeletonLine, { width: "30%" }]} />
      <View style={[styles.skeletonLine, { width: "30%" }]} />
      <View style={[styles.skeletonLine, { width: "30%" }]} />
    </View>
  </View>
);

export default function UserManagementScreen({
  navigation,
}: {
  navigation: any;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const reqId = useRef(0);

  const [tab, setTab] = useState<TabKey>("client");
  const [perPage, setPerPage] = useState(20);
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [stateCounts, setStateCounts] = useState<Record<string, number>>({});

  // initialLoad = first time we have no data for this tab
  // refreshing = pull-to-refresh or background refetch (keep list visible)
  const [initialLoad, setInitialLoad] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<string>("all");

  const [perPageOpen, setPerPageOpen] = useState(false);
  const [viewUser, setViewUser] = useState<AppUser | null>(null);
  const [typeUser, setTypeUser] = useState<AppUser | null>(null);
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [confirmType, setConfirmType] = useState<{
    user: AppUser;
    to: (typeof TABS)[number];
  } | null>(null);
  const [changingType, setChangingType] = useState(false);
  const [formModal, setFormModal] = useState<{
    visible: boolean;
    user: AppUser | null;
  }>({ visible: false, user: null });

  const currentTab = TABS.find((t) => t.key === tab)!;

  // ─── API ───
  // silent = true  → keep current list visible (no blank screen)
  // silent = false → only show full skeletons when we have no data yet
  const fetchUsers = useCallback(
    async (
      which: TabKey,
      pageNo: number,
      size: number,
      stateKey: string,
      silent = false,
    ) => {
      const id = ++reqId.current;
      const endpoint = TABS.find((t) => t.key === which)!.endpoint;

      try {
        if (!silent) {
          // Only treat as "initial" if we currently have nothing to show
          setInitialLoad((prev) => (users.length === 0 ? true : prev));
        } else {
          setRefreshing(true);
        }
        setError(null);

        const token = await getAuthToken();
        const response = await fetch(
          `${BASE_URL}/admin/${endpoint}?page=${pageNo}&per_page=${size}&limit=${size}${
            stateKey !== "all" ? `&state=${stateKey}` : ""
          }`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          },
        );
        const json = await response.json();
        if (id !== reqId.current) return; // stale response — ignore

        const block = json?.data;
        if (!response.ok || !Array.isArray(block?.data)) {
          // Only clear list on hard failure if we had no data
          if (users.length === 0) {
            setUsers([]);
            setPagination(null);
          }
          setError(json?.message || "Failed to load users");
          return;
        }

        setUsers(block.data);
        setPagination({
          total: Number(block.total ?? block.data.length),
          per_page: Number(block.per_page ?? size),
          current_page: Number(block.current_page ?? pageNo),
          last_page: Number(block.last_page ?? 1),
          from: block.from ?? null,
          to: block.to ?? null,
        });
        if (stateKey === "all") setStateCounts(json?.state_counts || {});
        setPage(pageNo);
        setError(null);
      } catch (err) {
        if (id !== reqId.current) return;
        console.log("USER MANAGEMENT ERROR:", err);
        if (users.length === 0) {
          setUsers([]);
          setPagination(null);
        }
        setError("Failed to load users");
      } finally {
        if (id === reqId.current) {
          setInitialLoad(false);
          setRefreshing(false);
        }
      }
    },
    [users.length],
  );

  // Tab / page size / state change → page 1
  useEffect(() => {
    // When switching filters we still keep old cards until new data arrives
    // (only clear on explicit tab switch — see switchTab)
    fetchUsers(tab, 1, perPage, stateFilter, users.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, perPage, stateFilter]);

  const switchTab = (t: TabKey) => {
    if (t === tab) return;
    setSearch("");
    setStateFilter("all");
    // Clear so the next tab starts with skeletons (correct data, not old tab)
    setUsers([]);
    setPagination(null);
    setStateCounts({});
    setPage(1);
    setInitialLoad(true);
    setTab(t);
  };

  const goToPage = (n: number) => {
    if (!pagination || n < 1 || n > pagination.last_page || n === page) return;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    // Keep current page visible while next page loads
    fetchUsers(tab, n, perPage, stateFilter, true);
  };

  const onRefresh = () => {
    fetchUsers(tab, page, perPage, stateFilter, true);
  };

  const allCount = STATES.reduce(
    (sum, s) => sum + (stateCounts[s.key] || 0),
    0,
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return [u.name, u.email, userPhone(u)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [users, search]);

  // ─── Actions ───
  const handleAdd = () => setFormModal({ visible: true, user: null });
  const handleEdit = (u: AppUser) => setFormModal({ visible: true, user: u });
  const closeFormModal = () => setFormModal((f) => ({ ...f, visible: false }));
  const onFormChanged = (message?: string) => {
    if (message) Toast.show({ type: "success", text1: message });
    fetchUsers(tab, page, perPage, stateFilter, true);
  };

  const handleApproveToggle = async (u: AppUser, next: boolean) => {
    if (approvingId != null) return;
    const value = next ? 1 : 0;
    const apply = (v: number) =>
      setUsers((prev) =>
        prev.map((x) => (x.id === u.id ? { ...x, admin_approved: v } : x)),
      );

    try {
      setApprovingId(u.id);
      apply(value);
      const token = await getAuthToken();
      const init = {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ admin_approved: value }),
      };
      let response = await fetch(
        `${BASE_URL}/user-approved-status/${u.id}`,
        init,
      );
      if (response.status === 404) {
        response = await fetch(
          `${BASE_URL}/admin/user-approved-status/${u.id}`,
          init,
        );
      }
      const json = await response.json().catch(() => null);
      console.log(`user-approved-status/${u.id} response:`, json);

      if (!response.ok || json?.success === false) {
        apply(value === 1 ? 0 : 1);
        Toast.show({
          type: "error",
          text1: json?.message || "Failed to update status.",
        });
        return;
      }

      const d = json?.data;
      if (d) {
        setUsers((prev) =>
          prev.map((x) =>
            x.id === u.id
              ? {
                  ...x,
                  is_active: d.is_active ?? x.is_active,
                  admin_approved:
                    d.admin_approved === undefined
                      ? x.admin_approved
                      : d.admin_approved
                      ? 1
                      : 0,
                }
              : x,
          ),
        );
      }
      Toast.show({
        type: "success",
        text1:
          json?.message ||
          (value === 1
            ? "User activated successfully"
            : "User deactivated successfully"),
      });
    } catch (err) {
      console.log("APPROVE STATUS ERROR:", err);
      apply(value === 1 ? 0 : 1);
      Toast.show({ type: "error", text1: "Network error. Please try again." });
    } finally {
      setApprovingId(null);
    }
  };

  const handleChangeType = (u: AppUser, to: (typeof TABS)[number]) => {
    setTypeUser(null);
    setConfirmType({ user: u, to });
  };

  const submitChangeType = async () => {
    if (!confirmType) return;
    const { user, to } = confirmType;
    try {
      setChangingType(true);
      const token = await getAuthToken();
      const init = {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: user.id,
          user_type: USER_TYPE_VALUE[to.key],
        }),
      };
      let response = await fetch(`${BASE_URL}/change-user-type`, init);
      if (response.status === 404) {
        response = await fetch(`${BASE_URL}/admin/change-user-type`, init);
      }
      const json = await response.json().catch(() => null);
      console.log("change-user-type response:", json);

      if (!response.ok || json?.success === false) {
        Toast.show({
          type: "error",
          text1: json?.message || "Failed to change user type.",
        });
        return;
      }
      setConfirmType(null);
      Toast.show({
        type: "success",
        text1: json?.message || "User type changed successfully",
      });
      fetchUsers(tab, page, perPage, stateFilter, true);
    } catch (err) {
      console.log("CHANGE USER TYPE ERROR:", err);
      Toast.show({ type: "error", text1: "Network error. Please try again." });
    } finally {
      setChangingType(false);
    }
  };

  const DELETE_ENDPOINT: Record<TabKey, string> = {
    client: "customers-delete",
    partner: "contractors-delete",
    staff: "rp-staff-delete",
  };

  const handleDelete = (u: AppUser) => {
    Alert.alert(
      "Delete User",
      `Are you sure you want to delete ${u.name || "this user"}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await getAuthToken();
              const endpoint = DELETE_ENDPOINT[tab];
              const init = {
                method: "DELETE",
                headers: {
                  Authorization: `Bearer ${token}`,
                  Accept: "application/json",
                },
              };

              let response = await fetch(
                `${BASE_URL}/admin/${endpoint}/${u.id}`,
                init,
              );
              if (response.status === 404) {
                response = await fetch(`${BASE_URL}/${endpoint}/${u.id}`, init);
              }

              const json = await response.json().catch(() => null);
              console.log(`${endpoint}/${u.id} response:`, json);

              if (!response.ok || json?.success === false) {
                Toast.show({
                  type: "error",
                  text1: json?.message || "Failed to delete user.",
                });
                return;
              }

              Toast.show({
                type: "success",
                text1: json?.message || "Customer deleted successfully",
              });

              if (viewUser?.id === u.id) setViewUser(null);
              // Optimistic remove so UI updates instantly
              setUsers((prev) => prev.filter((x) => x.id !== u.id));
              fetchUsers(tab, page, perPage, stateFilter, true);
            } catch (err) {
              console.log("DELETE USER ERROR:", err);
              Toast.show({
                type: "error",
                text1: "Network error. Please try again.",
              });
            }
          },
        },
      ],
    );
  };

  const typeOptions = TABS.filter((t) => t.key !== tab);

  const renderUser = (u: AppUser) => {
    const active = u.is_active === true || u.is_active === 1;
    const approved = u.admin_approved === 1 || u.admin_approved === true;
    const img = userImage(u);

    return (
      <View key={u.id} style={styles.card}>
        <View style={styles.cardHeader}>
          {img ? (
            <Image source={{ uri: img }} style={styles.avatar} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(u.name)}</Text>
            </View>
          )}
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <Text style={styles.userName} numberOfLines={1}>
              {u.name || "-"}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {u.email || "—"}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: active ? COLORS.successBg : COLORS.dangerBg },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: active ? COLORS.success : COLORS.danger },
              ]}
            >
              {active ? "Active" : "Inactive"}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailsGrid}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Phone</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {userPhone(u)}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Location</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {userLocation(u)}
            </Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Created At</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {formatDate(u.created_at)}
            </Text>
          </View>
        </View>

        <View style={styles.rowBetween}>
          <View style={styles.approvedWrap}>
            <Text style={styles.detailLabelInline}>Approved</Text>
            <Switch
              value={approved}
              disabled={approvingId === u.id}
              onValueChange={(v) => handleApproveToggle(u, v)}
              trackColor={{ false: COLORS.surface2, true: COLORS.primary }}
              thumbColor="#fff"
              style={styles.switch}
            />
          </View>
          <TouchableOpacity
            style={styles.typeBtn}
            activeOpacity={0.8}
            onPress={() => setTypeUser(u)}
          >
            <Text style={styles.typeBtnText}>Change Type</Text>
            <ChevronDown size={14} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnPrimary]}
            activeOpacity={0.75}
            onPress={() => setViewUser(u)}
          >
            <Eye size={14} color="#fff" />
            <Text style={styles.actionPrimaryText}>View</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnOutline]}
            activeOpacity={0.75}
            onPress={() => handleEdit(u)}
          >
            <Pencil size={14} color={COLORS.primary} />
            <Text style={styles.actionOutlineText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnDanger]}
            activeOpacity={0.75}
            onPress={() => handleDelete(u)}
          >
            <Trash2 size={14} color={COLORS.danger} />
            <Text style={styles.actionDangerText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const pages = pagination ? buildPages(page, pagination.last_page) : [];

  // Show skeletons only on true first load (no data yet)
  const showSkeletons = initialLoad && users.length === 0 && !error;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <LinearGradient
        colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <ArrowLeft size={18} color={COLORS.text} />
          </TouchableOpacity>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrowText}>ADMIN</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>User Management</Text>
        <Text style={styles.heroSub}>
          Manage permissions and details for all account types.
        </Text>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabs}>
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.tab, active && styles.tabActive]}
              activeOpacity={0.85}
              onPress={() => switchTab(t.key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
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
        {/* Search + per page */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={`Search ${currentTab.label.toLowerCase()}s...`}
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
          <TouchableOpacity
            style={styles.perPageBtn}
            activeOpacity={0.85}
            onPress={() => setPerPageOpen(true)}
          >
            <Text style={styles.perPageText}>{perPage} / page</Text>
            <ChevronDown size={14} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* State filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.stateChip,
              stateFilter === "all" && styles.stateChipActive,
            ]}
            onPress={() => setStateFilter("all")}
          >
            <Text
              style={[
                styles.stateText,
                stateFilter === "all" && styles.stateTextActive,
              ]}
            >
              All
            </Text>
            <View style={styles.countPill}>
              <Text style={styles.countText}>{allCount}</Text>
            </View>
          </TouchableOpacity>
          {STATES.map((s) => {
            const active = stateFilter === s.key;
            return (
              <TouchableOpacity
                key={s.key}
                activeOpacity={0.85}
                style={[styles.stateChip, active && styles.stateChipActive]}
                onPress={() => setStateFilter(s.key)}
              >
                <Text
                  style={[styles.stateText, active && styles.stateTextActive]}
                >
                  {s.label}
                </Text>
                <View style={styles.countPill}>
                  <Text style={styles.countText}>
                    {stateCounts[s.key] || 0}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Body */}
        {showSkeletons ? (
          <View style={{ gap: 12 }}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : error && users.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: COLORS.danger }]}>
              {error}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => fetchUsers(tab, page, perPage, stateFilter, false)}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyTitle}>No users found</Text>
          </View>
        ) : (
          <>
            {/* Optional tiny indicator when refreshing with existing data */}
            {refreshing && (
              <View style={styles.refreshBar}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.refreshText}>Updating…</Text>
              </View>
            )}
            {filtered.map(renderUser)}
          </>
        )}

        {/* Pagination */}
        {!showSkeletons && !error && pagination && pagination.last_page > 0 && (
          <View style={styles.pager}>
            <Text style={styles.showing}>
              {`Showing ${pagination.from ?? 0} to ${pagination.to ?? 0} of ${
                pagination.total
              }`}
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

      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={handleAdd}
      >
        <Plus size={26} color="#fff" />
      </TouchableOpacity>

      <AdminUserFormModal
        visible={formModal.visible}
        mode={tab}
        user={formModal.user}
        onClose={closeFormModal}
        onChanged={onFormChanged}
      />

      {/* Per page picker */}
      <Modal
        visible={perPageOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPerPageOpen(false)}
      >
        <TouchableOpacity
          style={styles.centerOverlay}
          activeOpacity={1}
          onPress={() => setPerPageOpen(false)}
        >
          <View style={styles.pickerCard}>
            <Text style={styles.pickerTitle}>Items per page</Text>
            {PER_PAGE_OPTIONS.map((n) => (
              <TouchableOpacity
                key={n}
                style={styles.pickerRow}
                onPress={() => {
                  setPerPageOpen(false);
                  if (n !== perPage) setPerPage(n);
                }}
              >
                <Text
                  style={[
                    styles.pickerText,
                    n === perPage && {
                      color: COLORS.primaryLight,
                      fontWeight: "700",
                    },
                  ]}
                >
                  {n} / page
                </Text>
                {n === perPage && (
                  <Check size={16} color={COLORS.primaryLight} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Change type picker */}
      <Modal
        visible={!!typeUser}
        transparent
        animationType="fade"
        onRequestClose={() => setTypeUser(null)}
      >
        <TouchableOpacity
          style={styles.centerOverlay}
          activeOpacity={1}
          onPress={() => setTypeUser(null)}
        >
          <View style={styles.pickerCard}>
            <Text style={styles.pickerTitle}>Change Type</Text>
            <Text style={styles.pickerSub} numberOfLines={1}>
              {typeUser?.name}
            </Text>
            {typeOptions.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={styles.pickerRow}
                onPress={() => typeUser && handleChangeType(typeUser, opt)}
              >
                <Text style={styles.pickerText}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Confirm type change */}
      <Modal
        visible={!!confirmType}
        transparent
        animationType="fade"
        onRequestClose={() => !changingType && setConfirmType(null)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmHeader}>
              <View style={styles.confirmIcon}>
                <ArrowLeftRight size={20} color={COLORS.blue} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.confirmTitle}>Confirm Type Change</Text>
                <Text style={styles.confirmSub}>
                  This will move the user to a different record type.
                </Text>
              </View>
            </View>
            <View style={styles.confirmDivider} />
            <Text style={styles.confirmMessage}>
              {`Change ${confirmType?.user.name || "this user"}'s type to ${
                confirmType?.to.label
              }?`}
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={styles.confirmCancel}
                disabled={changingType}
                onPress={() => setConfirmType(null)}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmYes, changingType && { opacity: 0.6 }]}
                disabled={changingType}
                activeOpacity={0.85}
                onPress={submitChangeType}
              >
                {changingType ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.confirmYesText}>Yes, Change</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* View user */}
      <Modal
        visible={!!viewUser}
        transparent
        animationType="slide"
        onRequestClose={() => setViewUser(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              {viewUser && userImage(viewUser) ? (
                <Image
                  source={{ uri: userImage(viewUser)! }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {getInitials(viewUser?.name)}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {viewUser?.name}
                </Text>
                <Text style={styles.userEmail} numberOfLines={1}>
                  {viewUser?.staffo_id || currentTab.singular}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setViewUser(null)}
              >
                <X size={16} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.infoRow}>
              <Mail size={15} color={COLORS.textMuted} />
              <Text style={styles.infoText}>{viewUser?.email || "—"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Phone size={15} color={COLORS.textMuted} />
              <Text style={styles.infoText}>
                {viewUser ? userPhone(viewUser) : "—"}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <MapPin size={15} color={COLORS.textMuted} />
              <Text style={styles.infoText}>
                {viewUser?.address || (viewUser ? userLocation(viewUser) : "—")}
              </Text>
            </View>

            <View
              style={[
                styles.detailsGrid,
                { paddingHorizontal: 0, marginTop: 8 },
              ]}
            >
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Created At</Text>
                <Text style={styles.detailValue}>
                  {formatDate(viewUser?.created_at)}
                </Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Approved</Text>
                <Text style={styles.detailValue}>
                  {viewUser?.admin_approved === 1 ||
                  viewUser?.admin_approved === true
                    ? "Yes"
                    : "No"}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  hero: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 12 : 20,
    paddingBottom: 18,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primaryLight,
  },
  eyebrowText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },

  tabs: {
    flexDirection: "row",
    marginHorizontal: 12,
    marginTop: 12,
    padding: 4,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { color: COLORS.textMuted, fontSize: 12.5, fontWeight: "700" },
  tabTextActive: { color: COLORS.text },

  listContent: { paddingHorizontal: 12, paddingBottom: 100, paddingTop: 12 },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 11,
  },
  perPageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  perPageText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "600" },

  filterRow: { gap: 8, paddingBottom: 14 },
  stateChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  stateChipActive: {
    backgroundColor: COLORS.primaryGlow,
    borderColor: COLORS.primaryBorder,
  },
  stateText: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: "600" },
  stateTextActive: { color: COLORS.primaryLight },
  countPill: {
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  countText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },

  refreshBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    paddingVertical: 4,
  },
  refreshText: { color: COLORS.textMuted, fontSize: 12.5, fontWeight: "600" },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: "row", alignItems: "center" },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarText: { color: COLORS.primaryLight, fontWeight: "800", fontSize: 15 },
  userName: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  userEmail: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: { fontSize: 11.5, fontWeight: "800" },

  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.cardBorder,
    marginVertical: 12,
  },
  detailsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 12,
  },
  detailItem: { minWidth: 90, flex: 1 },
  detailLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 2,
  },
  detailValue: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  detailLabelInline: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "700",
    marginRight: 8,
  },

  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  approvedWrap: { flexDirection: "row", alignItems: "center" },
  switch: { transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] },
  typeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  typeBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },

  actionRow: { flexDirection: "row", gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnPrimary: { backgroundColor: COLORS.primary },
  actionBtnOutline: {
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  actionBtnDanger: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.35)",
  },
  actionPrimaryText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  actionOutlineText: { color: COLORS.primary, fontWeight: "700", fontSize: 13 },
  actionDangerText: { color: COLORS.danger, fontWeight: "700", fontSize: 13 },

  // Skeleton
  skeleton: { backgroundColor: "rgba(255,255,255,0.06)" },
  skeletonLine: {
    height: 14,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.06)",
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyIcon: { fontSize: 36, marginBottom: 8 },
  emptyTitle: {
    color: COLORS.textSecondary,
    fontSize: 15,
    fontWeight: "700",
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  retryText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },

  pager: { marginTop: 8, marginBottom: 16 },
  showing: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    marginBottom: 10,
    textAlign: "center",
  },
  pagerBtns: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  pageBtn: {
    minWidth: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  pageBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pageBtnDisabled: { opacity: 0.35 },
  pageBtnText: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
  gap: { color: COLORS.textMuted, paddingHorizontal: 4 },

  fab: {
    position: "absolute",
    right: 18,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },

  centerOverlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.75)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  pickerCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  pickerTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  pickerSub: {
    color: COLORS.textMuted,
    fontSize: 13,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.cardBorder,
  },
  pickerText: { color: COLORS.text, fontSize: 14.5 },

  confirmCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 18,
  },
  confirmHeader: { flexDirection: "row", alignItems: "center" },
  confirmIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(75,158,245,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  confirmSub: { color: COLORS.textMuted, fontSize: 12.5, marginTop: 2 },
  confirmDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.cardBorder,
    marginVertical: 14,
  },
  confirmMessage: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  confirmButtons: { flexDirection: "row", gap: 10 },
  confirmCancel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  confirmCancelText: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 14,
  },
  confirmYes: {
    flex: 1.2,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  confirmYesText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.75)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.cardElevated,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 18,
    paddingBottom: Platform.OS === "ios" ? 34 : 20,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    alignItems: "center",
    justifyContent: "center",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  infoText: { color: COLORS.textSecondary, fontSize: 14, flex: 1 },
});
