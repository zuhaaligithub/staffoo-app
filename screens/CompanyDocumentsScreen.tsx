import React, { useCallback, useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import {
  ArrowLeft,
  Folder,
  FolderPlus,
  Upload,
  Plus,
  X,
  Pencil,
  Trash2,
  FolderOpen,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
import { BASE_URL, getAuthToken } from "../services/authApi";

// ─── Theme (matches the rest of the dark app) ───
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
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  folder: "#F2D66B",
  folderDark: "#D9B84A",
  edit: "#6590D9",
  editBg: "rgba(101,144,217,0.15)",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type BusinessFolder = {
  id: number;
  folder: string;
  parent_id: number | null;
  created_at: string | null;
};
type Picked = { uri: string; name: string; type: string };

const defaultExpiry = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 15);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function CompanyDocumentsScreen({
  navigation,
}: {
  navigation: any;
}) {
  const { width } = useWindowDimensions();
  const numColumns = width >= 900 ? 4 : width >= 600 ? 3 : 2;

  const [folders, setFolders] = useState<BusinessFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // create / rename dialog
  const [dialogMode, setDialogMode] = useState<"create" | "rename" | null>(
    null,
  );
  const [dialogTarget, setDialogTarget] = useState<BusinessFolder | null>(null);
  const [folderName, setFolderName] = useState("");
  const [saving, setSaving] = useState(false);

  // delete dialog
  const [deleteTarget, setDeleteTarget] = useState<BusinessFolder | null>(null);
  const [deleting, setDeleting] = useState(false);

  // FAB menu + upload
  const [fabOpen, setFabOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [uploading, setUploading] = useState(false);

  const fetchFolders = useCallback(async () => {
    try {
      setError(null);
      const token = await getAuthToken();
      if (!token) {
        setError("Session expired. Please login again.");
        return;
      }
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };

      // Route lives under /admin; fall back to the plain path on a 404
      let response = await fetch(`${BASE_URL}/admin/business-folder/list`, {
        method: "GET",
        headers,
      });
      if (response.status === 404) {
        response = await fetch(`${BASE_URL}/business-folder/list`, {
          method: "GET",
          headers,
        });
      }
      const json = await response.json();

      if (!json?.success || !Array.isArray(json?.data)) {
        setFolders([]);
        if (json?.success === false) {
          setError(json?.message || "Failed to load folders");
        }
        return;
      }
      // top-level folders only (sub folders have a parent_id)
      setFolders(json.data.filter((f: BusinessFolder) => !f.parent_id));
    } catch (err) {
      console.log("BUSINESS FOLDER LIST ERROR:", err);
      setError("Failed to load company documents");
      setFolders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchFolders();
  }, [fetchFolders]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", fetchFolders);
    return unsubscribe;
  }, [navigation, fetchFolders]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFolders();
  };

  // POST to admin/business-folder/<action>; falls back to the plain path on 404
  const postFolderApi = async (action: string, body: object) => {
    const token = await getAuthToken();
    const init = {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    };
    let response = await fetch(
      `${BASE_URL}/admin/business-folder/${action}`,
      init,
    );
    if (response.status === 404) {
      response = await fetch(`${BASE_URL}/business-folder/${action}`, init);
    }
    const json = await response.json().catch(() => null);
    console.log(`business-folder/${action} response:`, json);
    return {
      ok: response.ok && json?.success !== false,
      message: json?.message as string | undefined,
      data: json?.data as { id?: number } | undefined,
    };
  };

  const openCreate = () => {
    setFabOpen(false);
    setDialogMode("create");
    setDialogTarget(null);
    setFolderName("");
  };

  const openRename = (f: BusinessFolder) => {
    setDialogMode("rename");
    setDialogTarget(f);
    setFolderName(f.folder);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialogMode(null);
  };

  const submitDialog = async () => {
    const name = folderName.trim();
    if (!name) {
      Alert.alert("Folder name", "Please enter a folder name.");
      return;
    }
    try {
      setSaving(true);
      const result =
        dialogMode === "rename" && dialogTarget
          ? await postFolderApi("rename", { id: dialogTarget.id, folder: name })
          : await postFolderApi("create", { folder: name, parent_id: null });

      if (!result.ok) {
        Alert.alert("Error", result.message || "Something went wrong.");
        return;
      }
      setDialogMode(null);
      await fetchFolders();
    } catch (err) {
      console.log("SAVE FOLDER ERROR:", err);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const result = await postFolderApi("delete", { id: deleteTarget.id });
      if (!result.ok) {
        Alert.alert("Error", result.message || "Failed to delete folder.");
        return;
      }
      setDeleteTarget(null);
      await fetchFolders();
    } catch (err) {
      console.log("DELETE FOLDER ERROR:", err);
      Alert.alert("Error", "Failed to delete folder.");
    } finally {
      setDeleting(false);
    }
  };

  // ─── Upload files ───
  const openUpload = () => {
    setFabOpen(false);
    setUploadOpen(true);
  };

  const closeUpload = () => {
    if (uploading) return;
    setUploadOpen(false);
    setPicked([]);
  };

  const chooseFiles = async () => {
    try {
      const result = await pick({
        allowMultiSelection: true,
        type: [types.allFiles],
      });
      const out: Picked[] = [];
      for (const f of result || []) {
        const name = f.name ?? `file_${Date.now()}`;
        let uri = f.uri;
        try {
          const [copy] = await keepLocalCopy({
            files: [{ uri: f.uri, fileName: name }],
            destination: "cachesDirectory",
          });
          if (copy.status === "success") uri = copy.localUri;
        } catch {}
        out.push({ uri, name, type: f.type || "application/octet-stream" });
      }
      setPicked((prev) => [...prev, ...out]);
    } catch (e: any) {
      if (
        e?.code === "OPERATION_CANCELED" ||
        /cancel/i.test(String(e?.message))
      )
        return;
      Alert.alert("Error", "Could not open the file picker.");
    }
  };

  const uploadAll = async () => {
    if (picked.length === 0) {
      Alert.alert("Upload", "Please choose at least one file.");
      return;
    }
    try {
      setUploading(true);
      const token = await getAuthToken();
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      };
      let lastMessage = "File saved!";

      // Files uploaded from the root screen go inside an "Uploaded Files"
      // folder: reuse it if it exists, otherwise create it first.
      let targetId: number | null = null;
      const existing = folders.find(
        (x) => x.folder.trim().toLowerCase() === "uploaded files",
      );
      if (existing) {
        targetId = existing.id;
      } else {
        const created = await postFolderApi("create", {
          folder: "Uploaded Files",
          parent_id: null,
        });
        if (!created.ok || !created.data?.id) {
          Alert.alert(
            "Error",
            created.message || "Could not create the Uploaded Files folder.",
          );
          return;
        }
        targetId = Number(created.data.id);
      }

      for (const f of picked) {
        const form = new FormData();
        form.append("folder_id", String(targetId));
        form.append("name", f.name);
        form.append("expiry_date", defaultExpiry());
        form.append("file", { uri: f.uri, type: f.type, name: f.name } as any);
        const init = { method: "POST", headers, body: form };
        let res = await fetch(`${BASE_URL}/admin/business-file/save`, init);
        if (res.status === 404) {
          res = await fetch(`${BASE_URL}/business-file/save`, init);
        }
        const json = await res.json().catch(() => null);
        if (!(res.ok && json?.success !== false)) {
          Alert.alert("Error", json?.message || `Failed to upload ${f.name}.`);
          return;
        }
        lastMessage = json?.message || lastMessage;
      }
      Toast.show({ type: "success", text1: lastMessage });
      setUploadOpen(false);
      setPicked([]);
      await fetchFolders();
    } catch (err) {
      console.log("UPLOAD ERROR:", err);
      Alert.alert("Error", "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const renderFolder = (f: BusinessFolder) => (
    <View
      key={f.id}
      style={[styles.cardWrap, { width: `${100 / numColumns}%` }]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        style={styles.card}
        onPress={() =>
          navigation.navigate("CompanyFolder", {
            folderId: f.id,
            folderName: f.folder,
          })
        }
      >
        <View style={styles.folderIconWrap}>
          <Folder size={40} color={COLORS.folder} fill={COLORS.folder} />
        </View>
        <Text style={styles.folderName} numberOfLines={2}>
          {f.folder}
        </Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: COLORS.editBg }]}
            onPress={() => openRename(f)}
            hitSlop={{ top: 5, bottom: 8, left: 8, right: 8 }}
          >
            <Pencil size={15} color={COLORS.edit} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: COLORS.dangerBg }]}
            onPress={() => setDeleteTarget(f)}
            hitSlop={{ top: 5, bottom: 8, left: 8, right: 8 }}
          >
            <Trash2 size={15} color={COLORS.danger} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Header */}
        <GradientBox
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={COLORS.text} />
            </TouchableOpacity>
            <Text style={styles.heroTitle} numberOfLines={1}>
              Company Documents
            </Text>
          </View>
        </GradientBox>

        {/* Body */}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.centerText}>Loading folders...</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                fetchFolders();
              }}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : folders.length === 0 ? (
          <View style={styles.center}>
            <View style={styles.emptyIconBox}>
              <FolderOpen size={28} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.centerText}>No folders yet.</Text>
          </View>
        ) : (
          <View style={styles.grid}>{folders.map(renderFolder)}</View>
        )}
      </ScrollView>

      {/* FAB + menu */}
      {fabOpen && (
        <TouchableOpacity
          style={styles.fabBackdrop}
          activeOpacity={1}
          onPress={() => setFabOpen(false)}
        />
      )}
      {fabOpen && (
        <View style={styles.fabMenu}>
          <TouchableOpacity
            style={styles.fabMenuItem}
            onPress={openCreate}
            activeOpacity={0.85}
          >
            <View
              style={[styles.fabMenuIcon, { backgroundColor: COLORS.primary }]}
            >
              <FolderPlus size={18} color={COLORS.text} />
            </View>
            <Text style={styles.fabMenuText}>Create Folder</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.fabMenuItem}
            onPress={openUpload}
            activeOpacity={0.85}
          >
            <View
              style={[
                styles.fabMenuIcon,
                { backgroundColor: COLORS.primaryLight },
              ]}
            >
              <Upload size={18} color={COLORS.background} />
            </View>
            <Text style={styles.fabMenuText}>Upload Files</Text>
          </TouchableOpacity>
        </View>
      )}
      <TouchableOpacity
        style={[styles.fab, fabOpen && styles.fabOpen]}
        activeOpacity={0.85}
        onPress={() => setFabOpen((v) => !v)}
      >
        {fabOpen ? (
          <X size={24} color={COLORS.text} />
        ) : (
          <Plus size={28} color={COLORS.text} />
        )}
      </TouchableOpacity>

      {/* Create / Rename folder */}
      <Modal
        visible={!!dialogMode}
        transparent
        animationType="fade"
        onRequestClose={closeDialog}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.dialog}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.dialogHeader}
            >
              <Text style={styles.dialogTitle}>
                {dialogMode === "rename"
                  ? "Rename Folder"
                  : "Create New Folder"}
              </Text>
              <TouchableOpacity
                style={styles.dialogClose}
                onPress={closeDialog}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>
            <View style={styles.dialogBody}>
              <Text style={styles.inputLabel}>Folder Name</Text>
              <TextInput
                value={folderName}
                onChangeText={setFolderName}
                placeholder="Enter folder name"
                placeholderTextColor={COLORS.textMuted}
                autoFocus
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={submitDialog}
              />
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={closeDialog}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
                  onPress={submitDialog}
                  disabled={saving}
                  activeOpacity={0.85}
                >
                  {saving ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={styles.primaryText}>
                      {dialogMode === "rename" ? "Save" : "Create"}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Upload Files */}
      <Modal
        visible={uploadOpen}
        transparent
        animationType="fade"
        onRequestClose={closeUpload}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.dialogHeader}
            >
              <Text style={styles.dialogTitle}>Upload Files</Text>
              <TouchableOpacity
                style={styles.dialogClose}
                onPress={closeUpload}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>
            <View style={styles.dialogBody}>
              <View style={styles.dropZone}>
                <Text style={styles.dropText}>
                  Choose the files you want to upload
                </Text>
                <TouchableOpacity
                  style={styles.chooseBtn}
                  onPress={chooseFiles}
                  disabled={uploading}
                >
                  <Text style={styles.chooseText}>Choose Files</Text>
                </TouchableOpacity>
              </View>

              {picked.map((f, i) => (
                <View key={`${f.name}${i}`} style={styles.pickedRow}>
                  <Text style={styles.pickedName} numberOfLines={1}>
                    {f.name}
                  </Text>
                  <TouchableOpacity
                    disabled={uploading}
                    onPress={() =>
                      setPicked((p) => p.filter((_, x) => x !== i))
                    }
                  >
                    <X size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                style={[styles.saveBtn, uploading && { opacity: 0.6 }]}
                onPress={uploadAll}
                disabled={uploading}
                activeOpacity={0.85}
              >
                {uploading ? (
                  <ActivityIndicator color={COLORS.text} />
                ) : (
                  <Text style={styles.primaryText}>Upload</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Confirm delete */}
      <Modal
        visible={!!deleteTarget}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setDeleteTarget(null)}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <GradientBox
              colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.dialogHeader}
            >
              <Text style={styles.dialogTitle}>Confirm Delete</Text>
              <TouchableOpacity
                style={styles.dialogClose}
                onPress={() => !deleting && setDeleteTarget(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={16} color={COLORS.text} />
              </TouchableOpacity>
            </GradientBox>
            <View style={styles.dialogBody}>
              <Text style={styles.deleteMessage}>
                Are you sure you want to delete {deleteTarget?.folder}? This
                cannot be undone.
              </Text>
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
                  onPress={confirmDelete}
                  disabled={deleting}
                  activeOpacity={0.85}
                >
                  {deleting ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={styles.primaryText}>Delete</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 110 },
  hero: {
    marginHorizontal: 12,
    marginTop: Platform.OS === "android" ? 25 : 8,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTop: { flexDirection: "row", alignItems: "center" },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  heroTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },

  // FAB
  fab: {
    position: "absolute",
    right: 20,
    bottom: 28,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
    zIndex: 20,
  },
  fabOpen: {
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  fabBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 15,
  },
  fabMenu: {
    position: "absolute",
    right: 20,
    bottom: 98,
    gap: 12,
    zIndex: 20,
  },
  fabMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    alignSelf: "flex-end",
  },
  fabMenuIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  fabMenuText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 14,
    backgroundColor: COLORS.cardElevated,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.85)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 460,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  dialogTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800", flex: 1 },
  dialogClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primaryGlow,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogBody: { padding: 18 },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    fontWeight: "800",
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14.5,
  },
  deleteMessage: {
    color: COLORS.textSecondary,
    fontSize: 14.5,
    lineHeight: 22,
  },
  dialogButtons: { flexDirection: "row", gap: 12, marginTop: 20 },
  cancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  cancelText: { color: COLORS.primaryLight, fontWeight: "800", fontSize: 14 },
  primaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  deleteBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#C93B32",
  },
  primaryText: { color: COLORS.text, fontWeight: "800", fontSize: 14 },

  // Upload modal
  dropZone: {
    alignItems: "center",
    gap: 14,
    paddingVertical: 26,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.cardBorder,
  },
  dropText: { color: COLORS.textSecondary, fontSize: 14, textAlign: "center" },
  chooseBtn: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  chooseText: { color: COLORS.text, fontWeight: "700", fontSize: 13.5 },
  pickedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pickedName: { flex: 1, color: COLORS.text, fontSize: 13.5 },
  saveBtn: {
    marginTop: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 6,
    marginTop: 12,
  },
  cardWrap: { padding: 6 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingTop: 22,
    paddingHorizontal: 12,
    paddingBottom: 12,
    alignItems: "center",
    height: 170,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  folderIconWrap: { marginBottom: 12 },
  folderName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    flex: 1,
  },
  actions: {
    flexDirection: "row",
    alignSelf: "flex-end",
    marginTop: 5,
    gap: 8,
  },
  actionBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 70,
  },
  centerText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: "600",
  },
  errorText: {
    color: COLORS.danger,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  retryText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },
  emptyIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primaryGlow,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    justifyContent: "center",
    alignItems: "center",
  },
});
