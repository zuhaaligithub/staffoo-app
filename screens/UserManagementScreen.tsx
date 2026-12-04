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
//   FlatList,
//   TouchableOpacity,
//   StatusBar,
//   SafeAreaView,
//   Linking,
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
//   User as UserIcon,
//   AlertTriangle,
// } from "lucide-react-native";
// import LinearGradient from "react-native-linear-gradient";
// import Toast from "react-native-toast-message";
// import { BASE_URL, getAuthToken } from "../services/authApi";
// import AdminUserFormModal from "./AdminUserFormModal";

// // ─── Theme ───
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

// const USER_TYPE_VALUE: Record<TabKey, string> = {
//   client: "customer",
//   partner: "contractor",
//   staff: "staff",
// };

// const DELETE_ENDPOINT: Record<TabKey, string> = {
//   client: "customers-delete",
//   partner: "contractors-delete",
//   staff: "rp-staff-delete",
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

// const SkeletonCard = () => (
//   <View style={styles.card}>
//     <View style={styles.cardHeader}>
//       <View style={[styles.avatar, styles.skeleton]} />
//       <View style={{ flex: 1, marginHorizontal: 12, gap: 8 }}>
//         <View style={[styles.skeletonLine, { width: "55%" }]} />
//         <View style={[styles.skeletonLine, { width: "75%", height: 12 }]} />
//       </View>
//       <View
//         style={[styles.skeleton, { width: 64, height: 24, borderRadius: 12 }]}
//       />
//     </View>
//     <View style={styles.divider} />
//     <View style={styles.detailsGrid}>
//       <View style={[styles.skeletonLine, { width: "30%" }]} />
//       <View style={[styles.skeletonLine, { width: "30%" }]} />
//       <View style={[styles.skeletonLine, { width: "30%" }]} />
//     </View>
//   </View>
// );

// type UserCardProps = {
//   user: AppUser;
//   isApproving: boolean;
//   onToggleApprove: (user: AppUser, next: boolean) => void;
//   onOpenTypeModal: (user: AppUser) => void;
//   onView: (user: AppUser) => void;
//   onEdit: (user: AppUser) => void;
//   onDelete: (user: AppUser) => void;
// };

// const UserCard = React.memo(function UserCard({
//   user: u,
//   isApproving,
//   onToggleApprove,
//   onOpenTypeModal,
//   onView,
//   onEdit,
//   onDelete,
// }: UserCardProps) {
//   const active = u.is_active === true || u.is_active === 1;
//   const approved = u.admin_approved === 1 || u.admin_approved === true;
//   const img = userImage(u);

//   return (
//     <View style={styles.card}>
//       <View style={styles.cardHeader}>
//         {img ? (
//           <Image source={{ uri: img }} style={styles.avatar} />
//         ) : (
//           <View style={styles.avatar}>
//             <Text style={styles.avatarText}>{getInitials(u.name)}</Text>
//           </View>
//         )}
//         <View style={{ flex: 1, marginHorizontal: 12 }}>
//           <Text style={styles.userName} numberOfLines={1}>
//             {u.name || "-"}
//           </Text>
//           <Text style={styles.userEmail} numberOfLines={1}>
//             {u.email || "—"}
//           </Text>
//         </View>
//         <View
//           style={[
//             styles.statusBadge,
//             { backgroundColor: active ? COLORS.successBg : COLORS.dangerBg },
//           ]}
//         >
//           <Text
//             style={[
//               styles.statusText,
//               { color: active ? COLORS.success : COLORS.danger },
//             ]}
//           >
//             {active ? "Active" : "Inactive"}
//           </Text>
//         </View>
//       </View>

//       <View style={styles.divider} />

//       <View style={styles.detailsGrid}>
//         <View style={styles.detailItem}>
//           <Text style={styles.detailLabel}>Phone</Text>
//           <Text style={styles.detailValue} numberOfLines={1}>
//             {userPhone(u)}
//           </Text>
//         </View>
//         <View style={styles.detailItem}>
//           <Text style={styles.detailLabel}>Location</Text>
//           <Text style={styles.detailValue} numberOfLines={1}>
//             {userLocation(u)}
//           </Text>
//         </View>
//         <View style={styles.detailItem}>
//           <Text style={styles.detailLabel}>Created At</Text>
//           <Text style={styles.detailValue} numberOfLines={1}>
//             {formatDate(u.created_at)}
//           </Text>
//         </View>
//       </View>

//       <View style={styles.rowBetween}>
//         <View style={styles.approvedWrap}>
//           <Text style={styles.detailLabelInline}>Approved</Text>
//           <Switch
//             value={approved}
//             disabled={isApproving}
//             onValueChange={(v) => onToggleApprove(u, v)}
//             trackColor={{ false: COLORS.surface2, true: COLORS.primary }}
//             thumbColor="#fff"
//             style={styles.switch}
//           />
//         </View>
//         <TouchableOpacity
//           style={styles.typeBtn}
//           activeOpacity={0.8}
//           onPress={() => onOpenTypeModal(u)}
//         >
//           <Text style={styles.typeBtnText}>Change Type</Text>
//           <ChevronDown size={14} color={COLORS.textSecondary} />
//         </TouchableOpacity>
//       </View>

//       <View style={styles.actionRow}>
//         <TouchableOpacity
//           style={[styles.actionBtn, styles.actionBtnPrimary]}
//           activeOpacity={0.75}
//           onPress={() => onView(u)}
//         >
//           <Eye size={14} color="#fff" />
//           <Text style={styles.actionPrimaryText}>View</Text>
//         </TouchableOpacity>
//         <TouchableOpacity
//           style={[styles.actionBtn, styles.actionBtnOutline]}
//           activeOpacity={0.75}
//           onPress={() => onEdit(u)}
//         >
//           <Pencil size={14} color={COLORS.primary} />
//           <Text style={styles.actionOutlineText}>Edit</Text>
//         </TouchableOpacity>
//         <TouchableOpacity
//           style={[styles.actionBtn, styles.actionBtnDanger]}
//           activeOpacity={0.75}
//           onPress={() => onDelete(u)}
//         >
//           <Trash2 size={14} color={COLORS.danger} />
//           <Text style={styles.actionDangerText}>Delete</Text>
//         </TouchableOpacity>
//       </View>
//     </View>
//   );
// });

// export default function UserManagementScreen({
//   navigation,
// }: {
//   navigation: any;
// }) {
//   const listRef = useRef<FlatList<AppUser>>(null);
//   const reqId = useRef(0);
//   const hasUsersRef = useRef(false);

//   const [tab, setTab] = useState<TabKey>("client");
//   const [perPage, setPerPage] = useState(20);
//   const [page, setPage] = useState(1);
//   const [users, setUsers] = useState<AppUser[]>([]);
//   const [pagination, setPagination] = useState<Pagination | null>(null);
//   const [stateCounts, setStateCounts] = useState<Record<string, number>>({});

//   const [initialLoad, setInitialLoad] = useState(true);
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
//   const [deleteTarget, setDeleteTarget] = useState<AppUser | null>(null);
//   const [deleting, setDeleting] = useState(false);
//   const [formModal, setFormModal] = useState<{
//     visible: boolean;
//     user: AppUser | null;
//   }>({ visible: false, user: null });

//   hasUsersRef.current = users.length > 0;

//   const currentTab = useMemo(() => TABS.find((t) => t.key === tab)!, [tab]);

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
//       const hadUsers = hasUsersRef.current;
//       const tStart = Date.now();

//       try {
//         if (!silent) {
//           setInitialLoad(hadUsers ? false : true);
//         } else {
//           setRefreshing(true);
//         }
//         setError(null);

//         const token = await getAuthToken();
//         const tFetchStart = Date.now();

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
//         const tJsonStart = Date.now();
//         const json = await response.json();
//         if (id !== reqId.current) return;

//         console.log(
//           `[UserMgmt] token=${tFetchStart - tStart}ms | net=${
//             tJsonStart - tFetchStart
//           }ms | parse=${Date.now() - tJsonStart}ms | items=${
//             json?.data?.data?.length ?? 0
//           }`,
//         );

//         const block = json?.data;
//         if (!response.ok || !Array.isArray(block?.data)) {
//           if (!hadUsers) {
//             setUsers([]);
//             setPagination(null);
//           }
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
//         if (stateKey === "all") setStateCounts(json?.state_counts || {});
//         setPage(pageNo);
//         setError(null);
//       } catch (err) {
//         if (id !== reqId.current) return;
//         console.log("USER MANAGEMENT ERROR:", err);
//         if (!hadUsers) {
//           setUsers([]);
//           setPagination(null);
//         }
//         setError("Failed to load users");
//       } finally {
//         if (id === reqId.current) {
//           setInitialLoad(false);
//           setRefreshing(false);
//         }
//       }
//     },
//     [],
//   );

//   useEffect(() => {
//     fetchUsers(tab, 1, perPage, stateFilter, hasUsersRef.current);
//   }, [tab, perPage, stateFilter, fetchUsers]);

//   const switchTab = (t: TabKey) => {
//     if (t === tab) return;
//     setSearch("");
//     setStateFilter("all");
//     setUsers([]);
//     setPagination(null);
//     setStateCounts({});
//     setPage(1);
//     setInitialLoad(true);
//     setTab(t);
//   };

//   const goToPage = useCallback(
//     (n: number) => {
//       if (!pagination || n < 1 || n > pagination.last_page || n === page)
//         return;
//       listRef.current?.scrollToOffset({ offset: 0, animated: true });
//       fetchUsers(tab, n, perPage, stateFilter, true);
//     },
//     [pagination, page, fetchUsers, tab, perPage, stateFilter],
//   );

//   const onRefresh = useCallback(() => {
//     fetchUsers(tab, page, perPage, stateFilter, true);
//   }, [fetchUsers, tab, page, perPage, stateFilter]);

//   const allCount = useMemo(
//     () => STATES.reduce((sum, s) => sum + (stateCounts[s.key] || 0), 0),
//     [stateCounts],
//   );

//   const filtered = useMemo(() => {
//     const q = search.trim().toLowerCase();
//     if (!q) return users;
//     return users.filter((u) =>
//       [u.name, u.email, userPhone(u)]
//         .filter(Boolean)
//         .some((v) => String(v).toLowerCase().includes(q)),
//     );
//   }, [users, search]);

//   const handleAdd = useCallback(
//     () => setFormModal({ visible: true, user: null }),
//     [],
//   );
//   const handleEdit = useCallback(
//     (u: AppUser) => setFormModal({ visible: true, user: u }),
//     [],
//   );
//   const closeFormModal = useCallback(
//     () => setFormModal((f) => ({ ...f, visible: false })),
//     [],
//   );
//   const onFormChanged = useCallback(
//     (message?: string) => {
//       if (message) Toast.show({ type: "success", text1: message });
//       fetchUsers(tab, page, perPage, stateFilter, true);
//     },
//     [fetchUsers, tab, page, perPage, stateFilter],
//   );

//   const handleApproveToggle = useCallback(
//     async (u: AppUser, next: boolean) => {
//       if (approvingId != null) return;
//       const value = next ? 1 : 0;
//       const apply = (v: number) =>
//         setUsers((prev) =>
//           prev.map((x) => (x.id === u.id ? { ...x, admin_approved: v } : x)),
//         );

//       try {
//         setApprovingId(u.id);
//         apply(value);
//         const token = await getAuthToken();
//         const init = {
//           method: "POST",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             Accept: "application/json",
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({ admin_approved: value }),
//         };
//         let response = await fetch(
//           `${BASE_URL}/user-approved-status/${u.id}`,
//           init,
//         );
//         if (response.status === 404) {
//           response = await fetch(
//             `${BASE_URL}/admin/user-approved-status/${u.id}`,
//             init,
//           );
//         }
//         const json = await response.json().catch(() => null);

//         if (!response.ok || json?.success === false) {
//           apply(value === 1 ? 0 : 1);
//           Toast.show({
//             type: "error",
//             text1: json?.message || "Failed to update status.",
//           });
//           return;
//         }

//         const d = json?.data;
//         if (d) {
//           setUsers((prev) =>
//             prev.map((x) =>
//               x.id === u.id
//                 ? {
//                     ...x,
//                     is_active: d.is_active ?? x.is_active,
//                     admin_approved:
//                       d.admin_approved === undefined
//                         ? x.admin_approved
//                         : d.admin_approved
//                         ? 1
//                         : 0,
//                   }
//                 : x,
//             ),
//           );
//         }
//         Toast.show({
//           type: "success",
//           text1:
//             json?.message ||
//             (value === 1
//               ? "User activated successfully"
//               : "User deactivated successfully"),
//         });
//       } catch (err) {
//         console.log("APPROVE STATUS ERROR:", err);
//         apply(value === 1 ? 0 : 1);
//         Toast.show({
//           type: "error",
//           text1: "Network error. Please try again.",
//         });
//       } finally {
//         setApprovingId(null);
//       }
//     },
//     [approvingId],
//   );

//   const handleChangeType = (u: AppUser, to: (typeof TABS)[number]) => {
//     setTypeUser(null);
//     setConfirmType({ user: u, to });
//   };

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
//       fetchUsers(tab, page, perPage, stateFilter, true);
//     } catch (err) {
//       console.log("CHANGE USER TYPE ERROR:", err);
//       Toast.show({ type: "error", text1: "Network error. Please try again." });
//     } finally {
//       setChangingType(false);
//     }
//   };

//   const submitDelete = async () => {
//     if (!deleteTarget) return;
//     const u = deleteTarget;
//     try {
//       setDeleting(true);
//       const token = await getAuthToken();
//       const endpoint = DELETE_ENDPOINT[tab];
//       const init = {
//         method: "DELETE",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           Accept: "application/json",
//         },
//       };

//       let response = await fetch(`${BASE_URL}/admin/${endpoint}/${u.id}`, init);
//       if (response.status === 404) {
//         response = await fetch(`${BASE_URL}/${endpoint}/${u.id}`, init);
//       }

//       const json = await response.json().catch(() => null);

//       if (!response.ok || json?.success === false) {
//         Toast.show({
//           type: "error",
//           text1: json?.message || "Failed to delete user.",
//         });
//         return;
//       }

//       Toast.show({
//         type: "success",
//         text1: json?.message || "User deleted successfully",
//       });

//       setDeleteTarget(null);
//       if (viewUser?.id === u.id) setViewUser(null);
//       setUsers((prev) => prev.filter((x) => x.id !== u.id));
//       fetchUsers(tab, page, perPage, stateFilter, true);
//     } catch (err) {
//       console.log("DELETE USER ERROR:", err);
//       Toast.show({
//         type: "error",
//         text1: "Network error. Please try again.",
//       });
//     } finally {
//       setDeleting(false);
//     }
//   };

//   const openInMaps = (u: AppUser) => {
//     const coords = String(u.coordinates || "").trim();
//     const query = coords || u.address || userLocation(u);
//     if (!query || query === "—") {
//       Toast.show({ type: "info", text1: "No location available" });
//       return;
//     }
//     Linking.openURL(
//       `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
//         query,
//       )}`,
//     ).catch(() => Toast.show({ type: "error", text1: "Could not open Maps." }));
//   };

//   const typeOptions = useMemo(() => TABS.filter((t) => t.key !== tab), [tab]);

//   const pages = useMemo(
//     () => (pagination ? buildPages(page, pagination.last_page) : []),
//     [pagination, page],
//   );

//   const showSkeletons = initialLoad && users.length === 0 && !error;

//   const renderItem = useCallback(
//     ({ item }: { item: AppUser }) => (
//       <UserCard
//         user={item}
//         isApproving={approvingId === item.id}
//         onToggleApprove={handleApproveToggle}
//         onOpenTypeModal={setTypeUser}
//         onView={setViewUser}
//         onEdit={handleEdit}
//         onDelete={setDeleteTarget}
//       />
//     ),
//     [approvingId, handleApproveToggle, handleEdit],
//   );

//   const keyExtractor = useCallback((item: AppUser) => String(item.id), []);

//   const listHeader = useMemo(
//     () => (
//       <>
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

//         {refreshing && !showSkeletons && (
//           <View style={styles.refreshBar}>
//             <ActivityIndicator size="small" color={COLORS.primary} />
//             <Text style={styles.refreshText}>Updating…</Text>
//           </View>
//         )}
//       </>
//     ),
//     [
//       search,
//       currentTab.label,
//       perPage,
//       stateFilter,
//       allCount,
//       stateCounts,
//       refreshing,
//       showSkeletons,
//     ],
//   );

//   const listEmpty = useMemo(() => {
//     if (showSkeletons) {
//       return (
//         <View style={{ gap: 12 }}>
//           <SkeletonCard />
//           <SkeletonCard />
//           <SkeletonCard />
//         </View>
//       );
//     }
//     if (error && users.length === 0) {
//       return (
//         <View style={styles.emptyContainer}>
//           <Text style={[styles.emptyText, { color: COLORS.danger }]}>
//             {error}
//           </Text>
//           <TouchableOpacity
//             style={styles.retryBtn}
//             onPress={() => fetchUsers(tab, page, perPage, stateFilter, false)}
//           >
//             <Text style={styles.retryText}>Retry</Text>
//           </TouchableOpacity>
//         </View>
//       );
//     }
//     return (
//       <View style={styles.emptyContainer}>
//         <Text style={styles.emptyIcon}>👥</Text>
//         <Text style={styles.emptyTitle}>No users found</Text>
//       </View>
//     );
//   }, [
//     showSkeletons,
//     error,
//     users.length,
//     fetchUsers,
//     tab,
//     page,
//     perPage,
//     stateFilter,
//   ]);

//   const listFooter = useMemo(() => {
//     if (showSkeletons || error || !pagination || pagination.last_page <= 0) {
//       return null;
//     }
//     return (
//       <View style={styles.pager}>
//         <Text style={styles.showing}>
//           {`Showing ${pagination.from ?? 0} to ${pagination.to ?? 0} of ${
//             pagination.total
//           }`}
//         </Text>
//         <View style={styles.pagerBtns}>
//           <TouchableOpacity
//             style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
//             disabled={page <= 1}
//             onPress={() => goToPage(page - 1)}
//           >
//             <ChevronLeft size={16} color={COLORS.text} />
//           </TouchableOpacity>
//           {pages.map((p) =>
//             typeof p === "string" ? (
//               <Text key={p} style={styles.gap}>
//                 …
//               </Text>
//             ) : (
//               <TouchableOpacity
//                 key={p}
//                 style={[styles.pageBtn, p === page && styles.pageBtnActive]}
//                 onPress={() => goToPage(p)}
//               >
//                 <Text style={styles.pageBtnText}>{p}</Text>
//               </TouchableOpacity>
//             ),
//           )}
//           <TouchableOpacity
//             style={[
//               styles.pageBtn,
//               page >= pagination.last_page && styles.pageBtnDisabled,
//             ]}
//             disabled={page >= pagination.last_page}
//             onPress={() => goToPage(page + 1)}
//           >
//             <ChevronRight size={16} color={COLORS.text} />
//           </TouchableOpacity>
//         </View>
//       </View>
//     );
//   }, [showSkeletons, error, pagination, page, goToPage, pages]);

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

//       <FlatList
//         ref={listRef}
//         data={showSkeletons ? [] : filtered}
//         renderItem={renderItem}
//         keyExtractor={keyExtractor}
//         ListHeaderComponent={listHeader}
//         ListEmptyComponent={listEmpty}
//         ListFooterComponent={listFooter}
//         contentContainerStyle={styles.listContent}
//         showsVerticalScrollIndicator={false}
//         keyboardShouldPersistTaps="handled"
//         initialNumToRender={8}
//         maxToRenderPerBatch={8}
//         windowSize={7}
//         removeClippedSubviews={Platform.OS === "android"}
//         refreshControl={
//           <RefreshControl
//             refreshing={refreshing}
//             onRefresh={onRefresh}
//             tintColor={COLORS.primary}
//             colors={[COLORS.primary]}
//           />
//         }
//       />

//       <TouchableOpacity
//         style={styles.fab}
//         activeOpacity={0.85}
//         onPress={handleAdd}
//       >
//         <Plus size={26} color="#fff" />
//       </TouchableOpacity>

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

//       {/* Delete user */}
//       <Modal
//         visible={!!deleteTarget}
//         transparent
//         animationType="fade"
//         onRequestClose={() => !deleting && setDeleteTarget(null)}
//       >
//         <View style={styles.centerOverlay}>
//           <View style={styles.confirmCard}>
//             <View style={styles.confirmHeader}>
//               <View style={[styles.confirmIcon, styles.confirmIconDanger]}>
//                 <AlertTriangle size={20} color={COLORS.danger} />
//               </View>
//               <View style={{ flex: 1, marginLeft: 12 }}>
//                 <Text style={styles.confirmTitle}>Delete User</Text>
//                 <Text style={styles.confirmSub}>
//                   This action cannot be undone.
//                 </Text>
//               </View>
//             </View>
//             <View style={styles.confirmDivider} />
//             <Text style={styles.confirmMessage}>
//               {`Are you sure you want to delete ${
//                 deleteTarget?.name || "this user"
//               }?`}
//             </Text>
//             <View style={styles.confirmButtons}>
//               <TouchableOpacity
//                 style={styles.confirmCancel}
//                 disabled={deleting}
//                 onPress={() => setDeleteTarget(null)}
//               >
//                 <Text style={styles.confirmCancelText}>Cancel</Text>
//               </TouchableOpacity>
//               <TouchableOpacity
//                 style={[
//                   styles.confirmYes,
//                   styles.confirmYesDanger,
//                   deleting && { opacity: 0.6 },
//                 ]}
//                 disabled={deleting}
//                 activeOpacity={0.85}
//                 onPress={submitDelete}
//               >
//                 {deleting ? (
//                   <ActivityIndicator color="#fff" />
//                 ) : (
//                   <Text style={styles.confirmYesText}>Yes, Delete</Text>
//                 )}
//               </TouchableOpacity>
//             </View>
//           </View>
//         </View>
//       </Modal>

//       {/* View user profile */}
//       <Modal
//         visible={!!viewUser}
//         animationType="slide"
//         onRequestClose={() => setViewUser(null)}
//       >
//         <SafeAreaView style={styles.profileSafe}>
//           <View style={styles.profileTopBar}>
//             <View style={{ flex: 1 }}>
//               <Text style={styles.profileTopTitle} numberOfLines={1}>
//                 {viewUser?.name || "User"} Profile
//               </Text>
//               <Text style={styles.profileTopRole}>
//                 Role:{" "}
//                 <Text style={styles.profileTopRoleBold}>
//                   {currentTab.singular}
//                 </Text>
//               </Text>
//             </View>
//             <TouchableOpacity
//               style={styles.closeBtn}
//               onPress={() => setViewUser(null)}
//               hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
//             >
//               <X size={16} color={COLORS.textSecondary} />
//             </TouchableOpacity>
//           </View>

//           {viewUser && (
//             <ScrollView
//               contentContainerStyle={styles.profileScroll}
//               showsVerticalScrollIndicator={false}
//             >
//               <View style={styles.profileHero}>
//                 {userImage(viewUser) ? (
//                   <Image
//                     source={{ uri: userImage(viewUser)! }}
//                     style={styles.profileAvatar}
//                   />
//                 ) : (
//                   <View style={styles.profileAvatar}>
//                     <Text style={styles.profileAvatarText}>
//                       {getInitials(viewUser.name)}
//                     </Text>
//                   </View>
//                 )}
//                 <View style={styles.profileNameRow}>
//                   <Text style={styles.profileName} numberOfLines={2}>
//                     {viewUser.name || "-"}
//                   </Text>
//                   {!!viewUser.staffo_id && (
//                     <View style={styles.idChip}>
//                       <Text style={styles.idChipText}>
//                         {viewUser.staffo_id}
//                       </Text>
//                     </View>
//                   )}
//                 </View>
//                 <View style={styles.chipRow}>
//                   <View style={styles.roleChip}>
//                     <UserIcon size={13} color={COLORS.textSecondary} />
//                     <Text style={styles.roleChipText}>
//                       {currentTab.singular} Account
//                     </Text>
//                   </View>
//                   {(() => {
//                     const act =
//                       viewUser.is_active === true || viewUser.is_active === 1;
//                     return (
//                       <View
//                         style={[
//                           styles.activeChip,
//                           {
//                             backgroundColor: act
//                               ? COLORS.successBg
//                               : COLORS.dangerBg,
//                           },
//                         ]}
//                       >
//                         <Text
//                           style={[
//                             styles.activeChipText,
//                             { color: act ? COLORS.success : COLORS.danger },
//                           ]}
//                         >
//                           {act ? "Active" : "Inactive"}
//                         </Text>
//                       </View>
//                     );
//                   })()}
//                 </View>
//                 <View style={styles.contactCol}>
//                   <View style={styles.infoRow}>
//                     <Mail size={14} color={COLORS.primaryLight} />
//                     <Text style={styles.infoText}>{viewUser.email || "—"}</Text>
//                   </View>
//                   <View style={styles.infoRow}>
//                     <Phone size={14} color={COLORS.success} />
//                     <Text style={styles.infoText}>{userPhone(viewUser)}</Text>
//                   </View>
//                   <View style={styles.infoRow}>
//                     <MapPin size={14} color={COLORS.danger} />
//                     <Text style={styles.infoText}>
//                       {[
//                         viewUser.city,
//                         STATES.find(
//                           (s) =>
//                             s.key ===
//                             String(viewUser.state || "").toLowerCase(),
//                         )?.label || viewUser.state,
//                       ]
//                         .filter(Boolean)
//                         .join(", ") || "—"}
//                     </Text>
//                   </View>
//                 </View>
//               </View>

//               <View style={styles.sectionCard}>
//                 <View style={styles.sectionHead}>
//                   <View style={styles.sectionIcon}>
//                     <UserIcon size={18} color={COLORS.primaryLight} />
//                   </View>
//                   <Text style={styles.sectionTitle}>Profile & Location</Text>
//                   <TouchableOpacity
//                     style={styles.mapsBtn}
//                     onPress={() => openInMaps(viewUser)}
//                   >
//                     <MapPin size={13} color={COLORS.textSecondary} />
//                     <Text style={styles.mapsBtnText}>Maps</Text>
//                   </TouchableOpacity>
//                 </View>

//                 {[
//                   ["Full Name", viewUser.name || "—"],
//                   ["Email Address", viewUser.email || "—"],
//                   ["Phone Number", userPhone(viewUser)],
//                   ["Street Address", viewUser.address || "—"],
//                 ].map(([label, value]) => (
//                   <View key={label} style={styles.profileRow}>
//                     <Text style={styles.profileLabel}>{label}</Text>
//                     <Text style={styles.profileValue}>{value}</Text>
//                   </View>
//                 ))}
//                 <View style={styles.profileRow}>
//                   <Text style={styles.profileLabel}>City & State</Text>
//                   <View style={styles.cityStateWrap}>
//                     <Text style={styles.profileValue}>
//                       {viewUser.city || "—"}
//                     </Text>
//                     {!!viewUser.state && (
//                       <View style={styles.stateTag}>
//                         <Text style={styles.stateTagText}>
//                           {STATES.find(
//                             (s) =>
//                               s.key === String(viewUser.state).toLowerCase(),
//                           )?.label || viewUser.state}
//                         </Text>
//                       </View>
//                     )}
//                   </View>
//                 </View>
//                 <View style={[styles.profileRow, { borderBottomWidth: 0 }]}>
//                   <Text style={styles.profileLabel}>Member Since</Text>
//                   <Text style={styles.profileValue}>
//                     {formatDate(viewUser.created_at)}
//                   </Text>
//                 </View>
//               </View>
//             </ScrollView>
//           )}
//         </SafeAreaView>
//       </Modal>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: { flex: 1, backgroundColor: COLORS.background },

//   hero: {
//     paddingHorizontal: 16,
//     paddingTop: Platform.OS === "ios" ? 12 : 20,
//     paddingBottom: 18,
//   },
//   heroTop: {
//     flexDirection: "row",
//     alignItems: "center",
//     marginBottom: 10,
//   },
//   iconBtn: {
//     width: 36,
//     height: 36,
//     borderRadius: 18,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     alignItems: "center",
//     justifyContent: "center",
//     marginRight: 12,
//   },
//   eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 6 },
//   eyebrowDot: {
//     width: 6,
//     height: 6,
//     borderRadius: 3,
//     backgroundColor: COLORS.primaryLight,
//   },
//   eyebrowText: {
//     color: COLORS.textMuted,
//     fontSize: 11,
//     fontWeight: "700",
//     letterSpacing: 1,
//   },
//   heroTitle: {
//     color: COLORS.text,
//     fontSize: 22,
//     fontWeight: "800",
//     letterSpacing: -0.3,
//   },
//   heroSub: {
//     color: COLORS.textSecondary,
//     fontSize: 13,
//     marginTop: 4,
//     lineHeight: 18,
//   },

//   tabs: {
//     flexDirection: "row",
//     marginHorizontal: 12,
//     marginTop: 12,
//     padding: 4,
//     borderRadius: 14,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   tab: {
//     flex: 1,
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 10,
//     borderRadius: 10,
//   },
//   tabActive: { backgroundColor: COLORS.primary },
//   tabText: { color: COLORS.textMuted, fontSize: 12.5, fontWeight: "700" },
//   tabTextActive: { color: COLORS.text },

//   listContent: { paddingHorizontal: 12, paddingBottom: 100, paddingTop: 12 },

//   searchRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 10,
//     marginBottom: 12,
//   },
//   searchBox: {
//     flex: 1,
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 8,
//     paddingHorizontal: 12,
//     borderRadius: 12,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   searchInput: {
//     flex: 1,
//     color: COLORS.text,
//     fontSize: 14,
//     paddingVertical: 11,
//   },
//   perPageBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     paddingHorizontal: 12,
//     paddingVertical: 11,
//     borderRadius: 12,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   perPageText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "600" },

//   filterRow: { gap: 8, paddingBottom: 14 },
//   stateChip: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 999,
//     backgroundColor: COLORS.card,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   stateChipActive: {
//     backgroundColor: COLORS.primaryGlow,
//     borderColor: COLORS.primaryBorder,
//   },
//   stateText: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: "600" },
//   stateTextActive: { color: COLORS.primaryLight },
//   countPill: {
//     minWidth: 20,
//     paddingHorizontal: 5,
//     paddingVertical: 1,
//     borderRadius: 999,
//     backgroundColor: "rgba(255,255,255,0.08)",
//     alignItems: "center",
//   },
//   countText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },

//   refreshBar: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 8,
//     marginBottom: 10,
//     paddingVertical: 4,
//   },
//   refreshText: { color: COLORS.textMuted, fontSize: 12.5, fontWeight: "600" },

//   card: {
//     backgroundColor: COLORS.card,
//     borderRadius: 18,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     padding: 14,
//     marginBottom: 12,
//   },
//   cardHeader: { flexDirection: "row", alignItems: "center" },
//   avatar: {
//     width: 44,
//     height: 44,
//     borderRadius: 22,
//     backgroundColor: COLORS.primaryGlow,
//     alignItems: "center",
//     justifyContent: "center",
//     overflow: "hidden",
//   },
//   avatarText: { color: COLORS.primaryLight, fontWeight: "800", fontSize: 15 },
//   userName: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
//   userEmail: { color: COLORS.textSecondary, fontSize: 12.5, marginTop: 2 },
//   statusBadge: {
//     paddingHorizontal: 10,
//     paddingVertical: 4,
//     borderRadius: 999,
//   },
//   statusText: { fontSize: 11.5, fontWeight: "800" },

//   divider: {
//     height: StyleSheet.hairlineWidth,
//     backgroundColor: COLORS.cardBorder,
//     marginVertical: 12,
//   },
//   detailsGrid: {
//     flexDirection: "row",
//     flexWrap: "wrap",
//     gap: 12,
//     marginBottom: 12,
//   },
//   detailItem: { minWidth: 90, flex: 1 },
//   detailLabel: {
//     color: COLORS.textMuted,
//     fontSize: 11,
//     fontWeight: "700",
//     marginBottom: 2,
//   },
//   detailValue: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
//   detailLabelInline: {
//     color: COLORS.textMuted,
//     fontSize: 12,
//     fontWeight: "700",
//     marginRight: 8,
//   },

//   rowBetween: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     marginBottom: 12,
//   },
//   approvedWrap: { flexDirection: "row", alignItems: "center" },
//   switch: { transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] },
//   typeBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 4,
//     paddingHorizontal: 10,
//     paddingVertical: 6,
//     borderRadius: 8,
//     backgroundColor: COLORS.surface2,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   typeBtnText: {
//     color: COLORS.textSecondary,
//     fontSize: 12.5,
//     fontWeight: "600",
//   },

//   actionRow: { flexDirection: "row", gap: 8 },
//   actionBtn: {
//     flex: 1,
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 6,
//     paddingVertical: 10,
//     borderRadius: 10,
//   },
//   actionBtnPrimary: { backgroundColor: COLORS.primary },
//   actionBtnOutline: {
//     backgroundColor: COLORS.primaryGlow,
//     borderWidth: 1,
//     borderColor: COLORS.primaryBorder,
//   },
//   actionBtnDanger: {
//     backgroundColor: COLORS.dangerBg,
//     borderWidth: 1,
//     borderColor: "rgba(248,113,113,0.35)",
//   },
//   actionPrimaryText: { color: "#fff", fontWeight: "700", fontSize: 13 },
//   actionOutlineText: { color: COLORS.primary, fontWeight: "700", fontSize: 13 },
//   actionDangerText: { color: COLORS.danger, fontWeight: "700", fontSize: 13 },

//   skeleton: { backgroundColor: "rgba(255,255,255,0.06)" },
//   skeletonLine: {
//     height: 14,
//     borderRadius: 6,
//     backgroundColor: "rgba(255,255,255,0.06)",
//   },

//   emptyContainer: {
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 60,
//   },
//   emptyIcon: { fontSize: 36, marginBottom: 8 },
//   emptyTitle: {
//     color: COLORS.textSecondary,
//     fontSize: 15,
//     fontWeight: "700",
//   },
//   emptyText: {
//     color: COLORS.textSecondary,
//     fontSize: 14,
//     fontWeight: "600",
//     textAlign: "center",
//   },
//   retryBtn: {
//     marginTop: 14,
//     paddingHorizontal: 20,
//     paddingVertical: 10,
//     borderRadius: 12,
//     backgroundColor: COLORS.primary,
//   },
//   retryText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },

//   pager: { marginTop: 8, marginBottom: 16 },
//   showing: {
//     color: COLORS.textMuted,
//     fontSize: 12.5,
//     marginBottom: 10,
//     textAlign: "center",
//   },
//   pagerBtns: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 6,
//   },
//   pageBtn: {
//     minWidth: 36,
//     height: 36,
//     borderRadius: 10,
//     borderWidth: 1,
//     borderColor: COLORS.primaryBorder,
//     alignItems: "center",
//     justifyContent: "center",
//     paddingHorizontal: 8,
//   },
//   pageBtnActive: {
//     backgroundColor: COLORS.primary,
//     borderColor: COLORS.primary,
//   },
//   pageBtnDisabled: { opacity: 0.35 },
//   pageBtnText: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
//   gap: { color: COLORS.textMuted, paddingHorizontal: 4 },

//   fab: {
//     position: "absolute",
//     right: 18,
//     bottom: 24,
//     width: 56,
//     height: 56,
//     borderRadius: 28,
//     backgroundColor: COLORS.primary,
//     alignItems: "center",
//     justifyContent: "center",
//     elevation: 6,
//     shadowColor: "#000",
//     shadowOffset: { width: 0, height: 4 },
//     shadowOpacity: 0.3,
//     shadowRadius: 6,
//   },

//   centerOverlay: {
//     flex: 1,
//     backgroundColor: "rgba(5,8,7,0.75)",
//     justifyContent: "center",
//     alignItems: "center",
//     paddingHorizontal: 24,
//   },
//   pickerCard: {
//     width: "100%",
//     maxWidth: 340,
//     backgroundColor: COLORS.cardElevated,
//     borderRadius: 16,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     overflow: "hidden",
//   },
//   pickerTitle: {
//     color: COLORS.text,
//     fontSize: 15,
//     fontWeight: "800",
//     paddingHorizontal: 16,
//     paddingTop: 16,
//     paddingBottom: 8,
//   },
//   pickerSub: {
//     color: COLORS.textMuted,
//     fontSize: 13,
//     paddingHorizontal: 16,
//     marginBottom: 8,
//   },
//   pickerRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "space-between",
//     paddingHorizontal: 16,
//     paddingVertical: 14,
//     borderTopWidth: StyleSheet.hairlineWidth,
//     borderTopColor: COLORS.cardBorder,
//   },
//   pickerText: { color: COLORS.text, fontSize: 14.5 },

//   confirmCard: {
//     width: "100%",
//     maxWidth: 360,
//     backgroundColor: COLORS.cardElevated,
//     borderRadius: 18,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     padding: 18,
//   },
//   confirmHeader: { flexDirection: "row", alignItems: "center" },
//   confirmIcon: {
//     width: 40,
//     height: 40,
//     borderRadius: 12,
//     backgroundColor: "rgba(75,158,245,0.15)",
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   confirmTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
//   confirmSub: { color: COLORS.textMuted, fontSize: 12.5, marginTop: 2 },
//   confirmDivider: {
//     height: StyleSheet.hairlineWidth,
//     backgroundColor: COLORS.cardBorder,
//     marginVertical: 14,
//   },
//   confirmMessage: {
//     color: COLORS.textSecondary,
//     fontSize: 14,
//     lineHeight: 20,
//     marginBottom: 16,
//   },
//   confirmButtons: { flexDirection: "row", gap: 10 },
//   confirmCancel: {
//     flex: 1,
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 12,
//     borderRadius: 12,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//   },
//   confirmCancelText: {
//     color: COLORS.textSecondary,
//     fontWeight: "700",
//     fontSize: 14,
//   },
//   confirmYes: {
//     flex: 1.2,
//     alignItems: "center",
//     justifyContent: "center",
//     paddingVertical: 12,
//     borderRadius: 12,
//     backgroundColor: COLORS.primary,
//   },
//   confirmYesText: { color: "#fff", fontWeight: "800", fontSize: 14 },

//   closeBtn: {
//     width: 32,
//     height: 32,
//     borderRadius: 16,
//     backgroundColor: COLORS.card,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   infoRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 10,
//     marginBottom: 10,
//   },
//   infoText: { color: COLORS.textSecondary, fontSize: 12, flex: 1 },

//   confirmIconDanger: { backgroundColor: COLORS.dangerBg },
//   confirmYesDanger: { backgroundColor: "#DC2626" },

//   profileSafe: { flex: 1, backgroundColor: COLORS.background },
//   profileTopBar: {
//     flexDirection: "row",
//     alignItems: "center",
//     paddingHorizontal: 16,
//     paddingTop: Platform.OS === "android" ? 18 : 8,
//     paddingBottom: 14,
//     borderBottomWidth: StyleSheet.hairlineWidth,
//     borderBottomColor: COLORS.cardBorder,
//   },
//   profileTopTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
//   profileTopRole: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
//   profileTopRoleBold: { color: COLORS.text, fontWeight: "800" },
//   profileScroll: { padding: 14, paddingBottom: 20, gap: 14 },
//   profileHero: {
//     backgroundColor: COLORS.card,
//     borderRadius: 16,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     padding: 18,
//     alignItems: "center",
//   },
//   profileAvatar: {
//     width: 64,
//     height: 64,
//     borderRadius: 32,
//     backgroundColor: COLORS.cardElevated,
//     borderWidth: 2,
//     borderColor: COLORS.primaryBorder,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   profileAvatarText: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
//   profileNameRow: {
//     flexDirection: "row",
//     alignItems: "center",
//     justifyContent: "center",
//     flexWrap: "wrap",
//     gap: 8,
//     marginTop: 5,
//   },
//   profileName: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
//   idChip: {
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 999,
//     paddingHorizontal: 10,
//     paddingVertical: 3,
//     backgroundColor: COLORS.cardElevated,
//   },
//   idChipText: {
//     color: COLORS.textSecondary,
//     fontSize: 10,
//     fontWeight: "700",
//     letterSpacing: 0.5,
//   },
//   chipRow: { flexDirection: "row", gap: 8, marginTop: 5 },
//   roleChip: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     backgroundColor: COLORS.cardElevated,
//     borderRadius: 999,
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//   },
//   roleChipText: {
//     color: COLORS.textSecondary,
//     fontSize: 10.5,
//     fontWeight: "600",
//   },
//   activeChip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
//   activeChipText: { fontSize: 10.5, fontWeight: "700" },
//   contactCol: { alignSelf: "stretch", marginTop: 16, gap: 2 },
//   sectionCard: {
//     backgroundColor: COLORS.card,
//     borderRadius: 20,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     paddingHorizontal: 16,
//     paddingBottom: 4,
//   },
//   sectionHead: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 10,
//     paddingVertical: 14,
//     borderBottomWidth: StyleSheet.hairlineWidth,
//     borderBottomColor: COLORS.cardBorder,
//   },
//   sectionIcon: {
//     width: 30,
//     height: 30,
//     borderRadius: 15,
//     backgroundColor: COLORS.primaryGlow,
//     alignItems: "center",
//     justifyContent: "center",
//   },
//   sectionTitle: {
//     flex: 1,
//     color: COLORS.text,
//     fontSize: 14,
//     fontWeight: "800",
//   },
//   mapsBtn: {
//     flexDirection: "row",
//     alignItems: "center",
//     gap: 6,
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 999,
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//   },
//   mapsBtnText: {
//     color: COLORS.textSecondary,
//     fontSize: 12.5,
//     fontWeight: "600",
//   },
//   profileRow: {
//     paddingVertical: 10,
//     borderBottomWidth: StyleSheet.hairlineWidth,
//     borderBottomColor: COLORS.cardBorder,
//     gap: 4,
//   },
//   profileLabel: { color: COLORS.textMuted, fontSize: 10.5 },
//   profileValue: { color: COLORS.text, fontSize: 12, fontWeight: "500" },
//   cityStateWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
//   stateTag: {
//     borderWidth: 1,
//     borderColor: COLORS.cardBorder,
//     borderRadius: 999,
//     paddingHorizontal: 10,
//     paddingVertical: 2,
//   },
//   stateTagText: {
//     color: COLORS.textSecondary,
//     fontSize: 10,
//     fontWeight: "700",
//   },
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
  Linking,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Modal,
  Image,
  Switch,
  Platform,
  Alert,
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
  User as UserIcon,
  AlertTriangle,
  Users,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import { SafeAreaView as TopSafeArea } from "react-native-safe-area-context";
import GradientBox from "./GradientBox";
import SafeModalView from "./SafeModalView";
import Toast from "react-native-toast-message";
import { BASE_URL, getAuthToken } from "../services/authApi";
import AdminUserFormModal from "./AdminUserFormModal";
import type { FormMode } from "./AdminUserFormModal";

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

type TabKey = "client" | "partner" | "staffoo";
// user_type groups used by "Change Type" (staffoo + rp staff are both "staff")
type TypeKey = "client" | "partner" | "staff";

/** Staffoo's own account - its staff are listed under this id */
const STAFFOO_OWNER_ID = 1;

const TABS: {
  key: TabKey;
  label: string;
  singular: string;
  plural: string;
  endpoint: string;
  deleteEndpoint: string;
  typeKey: TypeKey;
  formMode: FormMode;
}[] = [
  {
    key: "client",
    label: "Client",
    singular: "Client",
    plural: "clients",
    endpoint: "get-customers",
    deleteEndpoint: "customers-delete",
    typeKey: "client",
    formMode: "client",
  },
  {
    key: "partner",
    label: "Resource Partner",
    singular: "Resource Partner",
    plural: "resource partners",
    endpoint: "get-contractors",
    deleteEndpoint: "contractors-delete",
    typeKey: "partner",
    formMode: "partner",
  },
  {
    // Staffoo's own staff: GET get-contractor-staff/1 -> { guards, total, state_counts }
    key: "staffoo",
    label: "Staffoo Staff",
    singular: "Staffoo Staff",
    plural: "staffoo staff",
    endpoint: `get-contractor-staff/${STAFFOO_OWNER_ID}`,
    deleteEndpoint: "staff-delete",
    typeKey: "staff",
    formMode: "staffoo",
  },
];

const TYPE_OPTIONS: { key: TypeKey; label: string }[] = [
  { key: "client", label: "Client" },
  { key: "partner", label: "Resource Partner" },
  { key: "staff", label: "Staff" },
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

const USER_TYPE_VALUE: Record<TypeKey, string> = {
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

// get-contractor-staff/{id} returns { guards, total, state_counts } (not the
// paginated { data: { data } } shape) - normalise it to list + pagination
const parseGuards = (
  json: any,
  ok: boolean,
  pageNo: number,
  size: number,
): { list: AppUser[]; pag: Pagination } | null => {
  const guards = Array.isArray(json?.guards) ? json.guards : ok ? [] : null;
  if (!ok || !guards) return null;
  const total = Number(json?.total ?? guards.length);
  const from = guards.length ? (pageNo - 1) * size + 1 : 0;
  return {
    list: guards,
    pag: {
      total,
      per_page: size,
      current_page: pageNo,
      last_page: Math.max(1, Math.ceil(total / size)),
      from,
      to: guards.length ? from + guards.length - 1 : 0,
    },
  };
};

const RP_PER_PAGE = 20;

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
    to: (typeof TYPE_OPTIONS)[number];
  } | null>(null);
  const [changingType, setChangingType] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formModal, setFormModal] = useState<{
    visible: boolean;
    user: AppUser | null;
  }>({ visible: false, user: null });

  // Resource partner staff modal (opened from the "RP Staff" button on a
  // Resource Partner card): get-contractor-staff/{partnerId}
  const rpReq = useRef(0);
  const [rpModal, setRpModal] = useState<{ id: number; name: string } | null>(
    null,
  );
  const [rpStaff, setRpStaff] = useState<AppUser[]>([]);
  const [rpPag, setRpPag] = useState<Pagination | null>(null);
  const [rpCounts, setRpCounts] = useState<Record<string, number>>({});
  const [rpState, setRpState] = useState("all");
  const [rpPage, setRpPage] = useState(1);
  const [rpSearch, setRpSearch] = useState("");
  const [rpLoading, setRpLoading] = useState(false);
  const [rpError, setRpError] = useState<string | null>(null);
  const [rpApprovingId, setRpApprovingId] = useState<number | null>(null);
  const [rpForm, setRpForm] = useState<{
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
      const tabDef = TABS.find((t) => t.key === which)!;
      // Staffoo staff comes from get-contractor-staff/{id}
      // ({ guards, total, state_counts }); the rest use the paginated admin APIs
      const guardsShape = which === "staffoo";
      const path = guardsShape ? tabDef.endpoint : `admin/${tabDef.endpoint}`;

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
          `${BASE_URL}/${path}?page=${pageNo}&per_page=${size}&limit=${size}${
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

        let list: AppUser[] | null = null;
        let pag: Pagination | null = null;

        if (guardsShape) {
          const parsed = parseGuards(json, response.ok, pageNo, size);
          if (parsed) {
            list = parsed.list;
            pag = parsed.pag;
          }
        } else {
          const block = json?.data;
          if (response.ok && Array.isArray(block?.data)) {
            list = block.data;
            pag = {
              total: Number(block.total ?? block.data.length),
              per_page: Number(block.per_page ?? size),
              current_page: Number(block.current_page ?? pageNo),
              last_page: Number(block.last_page ?? 1),
              from: block.from ?? null,
              to: block.to ?? null,
            };
          }
        }

        if (!list || !pag) {
          // Only clear list on hard failure if we had no data
          if (users.length === 0) {
            setUsers([]);
            setPagination(null);
          }
          setError(json?.message || "Failed to load users");
          return;
        }

        setUsers(list);
        setPagination(pag);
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

  // ─── Resource partner staff modal ───
  const fetchRpStaff = async (
    partnerId: number,
    pageNo: number,
    stateKey: string,
    silent = false,
  ) => {
    const id = ++rpReq.current;
    if (!silent) setRpLoading(true);
    setRpError(null);
    try {
      const token = await getAuthToken();
      const response = await fetch(
        `${BASE_URL}/get-contractor-staff/${partnerId}?page=${pageNo}&per_page=${RP_PER_PAGE}&limit=${RP_PER_PAGE}${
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
      if (id !== rpReq.current) return; // stale / modal closed

      const parsed = parseGuards(json, response.ok, pageNo, RP_PER_PAGE);
      if (!parsed) {
        setRpStaff([]);
        setRpPag(null);
        setRpError(json?.message || "Failed to load staff");
        return;
      }
      setRpStaff(parsed.list);
      setRpPag(parsed.pag);
      if (json?.state_counts) setRpCounts(json.state_counts);
      setRpPage(pageNo);
    } catch (err) {
      if (id !== rpReq.current) return;
      console.log("RP STAFF ERROR:", err);
      setRpError("Failed to load staff");
    } finally {
      if (id === rpReq.current) setRpLoading(false);
    }
  };

  // "RP Staff" button on a Resource Partner card
  const openPartnerStaff = (u: AppUser) => {
    setRpModal({ id: u.id, name: u.name || "Resource Partner" });
    setRpStaff([]);
    setRpPag(null);
    setRpCounts({});
    setRpState("all");
    setRpPage(1);
    setRpSearch("");
    setRpError(null);
    fetchRpStaff(u.id, 1, "all");
  };

  const closeRpModal = () => {
    rpReq.current++; // ignore any in-flight response
    setRpLoading(false);
    setRpForm({ visible: false, user: null });
    setRpModal(null);
  };

  const goToRpPage = (n: number) => {
    if (!rpModal || !rpPag || n < 1 || n > rpPag.last_page || n === rpPage)
      return;
    fetchRpStaff(rpModal.id, n, rpState, true);
  };

  const selectRpState = (key: string) => {
    if (!rpModal || key === rpState) return;
    setRpState(key);
    fetchRpStaff(rpModal.id, 1, key);
  };

  const handleRpApprove = async (u: AppUser, next: boolean) => {
    if (rpApprovingId != null) return;
    const value = next ? 1 : 0;
    const apply = (v: number) =>
      setRpStaff((prev) =>
        prev.map((x) => (x.id === u.id ? { ...x, admin_approved: v } : x)),
      );
    try {
      setRpApprovingId(u.id);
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
      if (!response.ok || json?.success === false) {
        apply(value === 1 ? 0 : 1);
        Alert.alert("Error", json?.message || "Failed to update status.");
        return;
      }
      const d = json?.data;
      if (d) {
        setRpStaff((prev) =>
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
    } catch (err) {
      console.log("RP APPROVE ERROR:", err);
      apply(value === 1 ? 0 : 1);
      Alert.alert("Error", "Network error. Please try again.");
    } finally {
      setRpApprovingId(null);
    }
  };

  const deleteRpStaff = (u: AppUser) => {
    Alert.alert(
      "Delete staff",
      `Delete ${u.name || "this staff member"}? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await getAuthToken();
              const init = {
                method: "DELETE",
                headers: {
                  Authorization: `Bearer ${token}`,
                  Accept: "application/json",
                },
              };
              let response = await fetch(
                `${BASE_URL}/admin/rp-staff-delete/${u.id}`,
                init,
              );
              if (response.status === 404) {
                response = await fetch(
                  `${BASE_URL}/rp-staff-delete/${u.id}`,
                  init,
                );
              }
              const json = await response.json().catch(() => null);
              if (!response.ok || json?.success === false) {
                Alert.alert(
                  "Error",
                  json?.message || "Failed to delete staff.",
                );
                return;
              }
              setRpStaff((prev) => prev.filter((x) => x.id !== u.id));
              if (rpModal) fetchRpStaff(rpModal.id, rpPage, rpState, true);
            } catch (err) {
              console.log("RP DELETE ERROR:", err);
              Alert.alert("Error", "Network error. Please try again.");
            }
          },
        },
      ],
    );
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

  const handleChangeType = (u: AppUser, to: (typeof TYPE_OPTIONS)[number]) => {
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

  const handleDelete = (u: AppUser) => setDeleteTarget(u);

  const submitDelete = async () => {
    if (!deleteTarget) return;
    const u = deleteTarget;
    try {
      setDeleting(true);
      const token = await getAuthToken();
      const endpoint = currentTab.deleteEndpoint;
      const init = {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      };

      let response = await fetch(`${BASE_URL}/admin/${endpoint}/${u.id}`, init);
      if (response.status === 404) {
        response = await fetch(`${BASE_URL}/${endpoint}/${u.id}`, init);
      }

      const json = await response.json().catch(() => null);

      if (!response.ok || json?.success === false) {
        Toast.show({
          type: "error",
          text1: json?.message || "Failed to delete user.",
        });
        return;
      }

      Toast.show({
        type: "success",
        text1: json?.message || "User deleted successfully",
      });

      setDeleteTarget(null);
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
    } finally {
      setDeleting(false);
    }
  };

  const openInMaps = (u: AppUser) => {
    const coords = String(u.coordinates || "").trim();
    const query = coords || u.address || userLocation(u);
    if (!query || query === "—") {
      Toast.show({ type: "info", text1: "No location available" });
      return;
    }
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        query,
      )}`,
    ).catch(() => Toast.show({ type: "error", text1: "Could not open Maps." }));
  };

  const typeOptions = TYPE_OPTIONS.filter((t) => t.key !== currentTab.typeKey);

  const renderUser = (u: AppUser) => {
    const active = u.is_active === true || u.is_active === 1;
    const approved = u.admin_approved === 1 || u.admin_approved === true;
    const img = userImage(u);
    // Resource Partner cards carry 4 buttons in one row
    const compact = tab === "partner";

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

        <View style={[styles.actionRow, compact && styles.actionRowCompact]}>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.actionBtnPrimary,
              compact && styles.actionBtnCompact,
            ]}
            activeOpacity={0.75}
            onPress={() => setViewUser(u)}
          >
            <Eye size={14} color="#fff" />
            <Text
              numberOfLines={1}
              style={[
                styles.actionPrimaryText,
                compact && styles.actionTextCompact,
              ]}
            >
              View
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.actionBtnOutline,
              compact && styles.actionBtnCompact,
            ]}
            activeOpacity={0.75}
            onPress={() => handleEdit(u)}
          >
            <Pencil size={14} color={COLORS.primary} />
            <Text
              numberOfLines={1}
              style={[
                styles.actionOutlineText,
                compact && styles.actionTextCompact,
              ]}
            >
              Edit
            </Text>
          </TouchableOpacity>
          {tab === "partner" && (
            <TouchableOpacity
              style={[
                styles.actionBtn,
                styles.actionBtnLime,
                compact && styles.actionBtnCompact,
              ]}
              activeOpacity={0.75}
              onPress={() => openPartnerStaff(u)}
            >
              <Users size={14} color={COLORS.lime} />
              <Text
                numberOfLines={1}
                style={[
                  styles.actionLimeText,
                  compact && styles.actionTextCompact,
                ]}
              >
                RP Staff
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.actionBtnDanger,
              compact && styles.actionBtnCompact,
            ]}
            activeOpacity={0.75}
            onPress={() => handleDelete(u)}
          >
            <Trash2 size={14} color={COLORS.danger} />
            <Text
              numberOfLines={1}
              style={[
                styles.actionDangerText,
                compact && styles.actionTextCompact,
              ]}
            >
              Delete
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Card used inside the resource partner staff modal
  const renderRpCard = (u: AppUser) => {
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
              disabled={rpApprovingId === u.id}
              onValueChange={(v) => handleRpApprove(u, v)}
              trackColor={{ false: COLORS.surface2, true: COLORS.primary }}
              thumbColor="#fff"
              style={styles.switch}
            />
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnOutline]}
            activeOpacity={0.75}
            onPress={() => setRpForm({ visible: true, user: u })}
          >
            <Pencil size={14} color={COLORS.primary} />
            <Text style={styles.actionOutlineText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnDanger]}
            activeOpacity={0.75}
            onPress={() => deleteRpStaff(u)}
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
    <TopSafeArea style={styles.container} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <GradientBox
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
      </GradientBox>

      {/* Tabs */}
      <View style={styles.tabs}>
        <ScrollView
          horizontal
          style={{ flex: 1 }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tab, active && styles.tabActive]}
                activeOpacity={0.85}
                onPress={() => switchTab(t.key)}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.tabText, active && styles.tabTextActive]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
              placeholder={`Search ${currentTab.plural}...`}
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
        mode={currentTab.formMode}
        user={formModal.user}
        onClose={closeFormModal}
        onChanged={onFormChanged}
      />

      {/* Resource partner staff */}
      <Modal
        visible={!!rpModal}
        animationType="slide"
        onRequestClose={closeRpModal}
      >
        <SafeModalView style={styles.profileSafe}>
          <View style={styles.profileTopBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileTopTitle} numberOfLines={1}>
                {rpModal?.name || "Resource Partner"}
              </Text>
              <Text style={styles.profileTopRole}>
                Role: <Text style={styles.profileTopRoleBold}>RP Staff</Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={closeRpModal}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Search size={16} color={COLORS.textMuted} />
                <TextInput
                  value={rpSearch}
                  onChangeText={setRpSearch}
                  placeholder="Search RP staff..."
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.searchInput}
                />
                {!!rpSearch && (
                  <TouchableOpacity
                    onPress={() => setRpSearch("")}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>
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
                  rpState === "all" && styles.stateChipActive,
                ]}
                onPress={() => selectRpState("all")}
              >
                <Text
                  style={[
                    styles.stateText,
                    rpState === "all" && styles.stateTextActive,
                  ]}
                >
                  All
                </Text>
                <View style={styles.countPill}>
                  <Text style={styles.countText}>
                    {STATES.reduce((sum, s) => sum + (rpCounts[s.key] || 0), 0)}
                  </Text>
                </View>
              </TouchableOpacity>
              {STATES.map((s) => {
                const active = rpState === s.key;
                return (
                  <TouchableOpacity
                    key={s.key}
                    activeOpacity={0.85}
                    style={[styles.stateChip, active && styles.stateChipActive]}
                    onPress={() => selectRpState(s.key)}
                  >
                    <Text
                      style={[
                        styles.stateText,
                        active && styles.stateTextActive,
                      ]}
                    >
                      {s.label}
                    </Text>
                    <View style={styles.countPill}>
                      <Text style={styles.countText}>
                        {rpCounts[s.key] || 0}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {(() => {
              const q = rpSearch.trim().toLowerCase();
              const list = rpStaff.filter((u) =>
                !q
                  ? true
                  : [u.name, u.email, userPhone(u)]
                      .filter(Boolean)
                      .some((v) => String(v).toLowerCase().includes(q)),
              );

              if (rpLoading && rpStaff.length === 0 && !rpError) {
                return (
                  <View style={{ gap: 12 }}>
                    <SkeletonCard />
                    <SkeletonCard />
                  </View>
                );
              }
              if (rpError && rpStaff.length === 0) {
                return (
                  <View style={styles.emptyContainer}>
                    <Text style={[styles.emptyText, { color: COLORS.danger }]}>
                      {rpError}
                    </Text>
                    <TouchableOpacity
                      style={styles.retryBtn}
                      onPress={() =>
                        rpModal && fetchRpStaff(rpModal.id, rpPage, rpState)
                      }
                    >
                      <Text style={styles.retryText}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                );
              }
              if (list.length === 0) {
                return (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyIcon}>👥</Text>
                    <Text style={styles.emptyTitle}>No staff found</Text>
                  </View>
                );
              }
              return (
                <>
                  {rpLoading && (
                    <View style={styles.refreshBar}>
                      <ActivityIndicator size="small" color={COLORS.primary} />
                      <Text style={styles.refreshText}>Updating…</Text>
                    </View>
                  )}
                  {list.map(renderRpCard)}
                </>
              );
            })()}

            {/* Pagination */}
            {!rpError && rpPag && rpPag.last_page > 0 && rpStaff.length > 0 && (
              <View style={styles.pager}>
                <Text style={styles.showing}>
                  {`Showing ${rpPag.from ?? 0} to ${rpPag.to ?? 0} of ${
                    rpPag.total
                  }`}
                </Text>
                <View style={styles.pagerBtns}>
                  <TouchableOpacity
                    style={[
                      styles.pageBtn,
                      rpPage <= 1 && styles.pageBtnDisabled,
                    ]}
                    disabled={rpPage <= 1}
                    onPress={() => goToRpPage(rpPage - 1)}
                  >
                    <ChevronLeft size={16} color={COLORS.text} />
                  </TouchableOpacity>
                  {buildPages(rpPage, rpPag.last_page).map((pg) =>
                    typeof pg === "string" ? (
                      <Text key={pg} style={styles.gap}>
                        …
                      </Text>
                    ) : (
                      <TouchableOpacity
                        key={pg}
                        style={[
                          styles.pageBtn,
                          pg === rpPage && styles.pageBtnActive,
                        ]}
                        onPress={() => goToRpPage(pg)}
                      >
                        <Text style={styles.pageBtnText}>{pg}</Text>
                      </TouchableOpacity>
                    ),
                  )}
                  <TouchableOpacity
                    style={[
                      styles.pageBtn,
                      rpPage >= rpPag.last_page && styles.pageBtnDisabled,
                    ]}
                    disabled={rpPage >= rpPag.last_page}
                    onPress={() => goToRpPage(rpPage + 1)}
                  >
                    <ChevronRight size={16} color={COLORS.text} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Edit RP staff (inside this modal so it opens on top of it) */}
          <AdminUserFormModal
            visible={rpForm.visible}
            mode="staff"
            user={rpForm.user}
            onClose={() => setRpForm((f) => ({ ...f, visible: false }))}
            onChanged={() => {
              if (rpModal) fetchRpStaff(rpModal.id, rpPage, rpState, true);
            }}
          />
        </SafeModalView>
      </Modal>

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

      {/* Delete user */}
      <Modal
        visible={!!deleteTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setDeleteTarget(null)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmHeader}>
              <View style={[styles.confirmIcon, styles.confirmIconDanger]}>
                <AlertTriangle size={20} color={COLORS.danger} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.confirmTitle}>Delete User</Text>
                <Text style={styles.confirmSub}>
                  This action cannot be undone.
                </Text>
              </View>
            </View>
            <View style={styles.confirmDivider} />
            <Text style={styles.confirmMessage}>
              {`Are you sure you want to delete ${
                deleteTarget?.name || "this user"
              }?`}
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={styles.confirmCancel}
                disabled={deleting}
                onPress={() => setDeleteTarget(null)}
              >
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.confirmYes,
                  styles.confirmYesDanger,
                  deleting && { opacity: 0.6 },
                ]}
                disabled={deleting}
                activeOpacity={0.85}
                onPress={submitDelete}
              >
                {deleting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.confirmYesText}>Yes, Delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* View user profile */}
      <Modal
        visible={!!viewUser}
        animationType="slide"
        onRequestClose={() => setViewUser(null)}
      >
        <SafeModalView style={styles.profileSafe}>
          <View style={styles.profileTopBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileTopTitle} numberOfLines={1}>
                {viewUser?.name || "User"} Profile
              </Text>
              <Text style={styles.profileTopRole}>
                Role:{" "}
                <Text style={styles.profileTopRoleBold}>
                  {currentTab.singular}
                </Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setViewUser(null)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {viewUser && (
            <ScrollView
              contentContainerStyle={styles.profileScroll}
              showsVerticalScrollIndicator={false}
            >
              {/* Identity card */}
              <View style={styles.profileHero}>
                {userImage(viewUser) ? (
                  <Image
                    source={{ uri: userImage(viewUser)! }}
                    style={styles.profileAvatar}
                  />
                ) : (
                  <View style={styles.profileAvatar}>
                    <Text style={styles.profileAvatarText}>
                      {getInitials(viewUser.name)}
                    </Text>
                  </View>
                )}
                <View style={styles.profileNameRow}>
                  <Text style={styles.profileName} numberOfLines={2}>
                    {viewUser.name || "-"}
                  </Text>
                  {!!viewUser.staffo_id && (
                    <View style={styles.idChip}>
                      <Text style={styles.idChipText}>
                        {viewUser.staffo_id}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={styles.chipRow}>
                  <View style={styles.roleChip}>
                    <UserIcon size={13} color={COLORS.textSecondary} />
                    <Text style={styles.roleChipText}>
                      {currentTab.singular} Account
                    </Text>
                  </View>
                  {(() => {
                    const act =
                      viewUser.is_active === true || viewUser.is_active === 1;
                    return (
                      <View
                        style={[
                          styles.activeChip,
                          {
                            backgroundColor: act
                              ? COLORS.successBg
                              : COLORS.dangerBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.activeChipText,
                            { color: act ? COLORS.success : COLORS.danger },
                          ]}
                        >
                          {act ? "Active" : "Inactive"}
                        </Text>
                      </View>
                    );
                  })()}
                </View>
                <View style={styles.contactCol}>
                  <View style={styles.infoRow}>
                    <Mail size={14} color={COLORS.primaryLight} />
                    <Text style={styles.infoText}>{viewUser.email || "—"}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Phone size={14} color={COLORS.success} />
                    <Text style={styles.infoText}>{userPhone(viewUser)}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <MapPin size={14} color={COLORS.danger} />
                    <Text style={styles.infoText}>
                      {[
                        viewUser.city,
                        STATES.find(
                          (s) =>
                            s.key ===
                            String(viewUser.state || "").toLowerCase(),
                        )?.label || viewUser.state,
                      ]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Profile & Location */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHead}>
                  <View style={styles.sectionIcon}>
                    <UserIcon size={18} color={COLORS.primaryLight} />
                  </View>
                  <Text style={styles.sectionTitle}>Profile & Location</Text>
                </View>

                {[
                  ["Full Name", viewUser.name || "—"],
                  ["Email Address", viewUser.email || "—"],
                  ["Phone Number", userPhone(viewUser)],
                  ["Street Address", viewUser.address || "—"],
                ].map(([label, value]) => (
                  <View key={label} style={styles.profileRow}>
                    <Text style={styles.profileLabel}>{label}</Text>
                    <Text style={styles.profileValue}>{value}</Text>
                  </View>
                ))}
                <View style={styles.profileRow}>
                  <Text style={styles.profileLabel}>City & State</Text>
                  <View style={styles.cityStateWrap}>
                    <Text style={styles.profileValue}>
                      {viewUser.city || "—"}
                    </Text>
                    {!!viewUser.state && (
                      <View style={styles.stateTag}>
                        <Text style={styles.stateTagText}>
                          {STATES.find(
                            (s) =>
                              s.key === String(viewUser.state).toLowerCase(),
                          )?.label || viewUser.state}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
                <View style={[styles.profileRow, { borderBottomWidth: 0 }]}>
                  <Text style={styles.profileLabel}>Member Since</Text>
                  <Text style={styles.profileValue}>
                    {formatDate(viewUser.created_at)}
                  </Text>
                </View>
              </View>
            </ScrollView>
          )}
        </SafeModalView>
      </Modal>
    </TopSafeArea>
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
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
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
  // Resource Partner cards: 4 buttons in one row
  actionRowCompact: { gap: 6 },
  actionBtnCompact: { gap: 4, paddingHorizontal: 4 },
  actionTextCompact: { fontSize: 10 },
  actionBtnLime: {
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
  },
  actionLimeText: { color: COLORS.lime, fontWeight: "700", fontSize: 13 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8.5,
    borderRadius: 7,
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
  infoText: { color: COLORS.textSecondary, fontSize: 12, flex: 1 },

  confirmIconDanger: { backgroundColor: COLORS.dangerBg },
  confirmYesDanger: { backgroundColor: "#DC2626" },

  // ── Profile modal ──
  profileSafe: { flex: 1, backgroundColor: COLORS.background },
  profileTopBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 18 : 8,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.cardBorder,
  },
  profileTopTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  profileTopRole: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  profileTopRoleBold: { color: COLORS.text, fontWeight: "800" },
  profileScroll: { padding: 14, paddingBottom: 20, gap: 14 },
  profileHero: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    padding: 18,
    alignItems: "center",
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 2,
    borderColor: COLORS.primaryBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarText: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  profileNameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 5,
  },
  profileName: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  idChip: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: COLORS.cardElevated,
  },
  idChipText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 5 },
  roleChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  roleChipText: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: "600",
  },
  activeChip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  activeChipText: { fontSize: 10.5, fontWeight: "700" },
  contactCol: { alignSelf: "stretch", marginTop: 16, gap: 2 },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.cardBorder,
  },
  sectionIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  mapsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  mapsBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "600",
  },
  profileRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.cardBorder,
    gap: 4,
  },
  profileLabel: { color: COLORS.textMuted, fontSize: 10.5 },
  profileValue: { color: COLORS.text, fontSize: 12, fontWeight: "500" },
  cityStateWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  stateTag: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  stateTagText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
  },
  profileFooter: {
    padding: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.cardBorder,
    alignItems: "flex-end",
  },
  profileCloseBtn: {
    backgroundColor: "#1B2321",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 999,
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  profileCloseText: { color: COLORS.text, fontWeight: "800", fontSize: 15 },
});
