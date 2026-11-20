import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  Linking,
} from "react-native";
import {
  ArrowLeft,
  Folder,
  FolderPlus,
  Upload,
  X,
  Pencil,
  Trash2,
  FolderOpen,
  FileText,
  FileImage,
  Plus,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import Toast from "react-native-toast-message";
import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
import { BASE_URL, getAuthToken } from "../services/authApi";

const FILE_BASE_URL = `${String(BASE_URL).replace(/\/api\/?$/, "")}/storage`;

const COLORS = {
  background: "#050807",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
  primary: "#087F72",
  primaryLight: "#0A9A8A",
  primaryGlow: "rgba(8,127,114,0.22)",
  primaryBorder: "rgba(8,127,114,0.40)",
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  danger: "#F87171",
  dangerBg: "rgba(248,113,113,0.12)",
  folder: "#F2D66B",
  edit: "#6590D9",
  editBg: "rgba(101,144,217,0.15)",
  fileIcon: "#94A3C0",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type SubFolder = { id: number; folder: string; parent_id: number | null };
type BizFile = {
  id: number;
  name: string;
  expiry_date?: string | null;
  file?: string | null;
};
type Picked = { uri: string; name: string; type: string };
type StackItem = { id: number; name: string };

const fmtDate = (d?: string | null) => {
  if (!d) return "";
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(d);
};

const defaultExpiry = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 15);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const iconFor = (f: { name: string; file?: string | null }) => {
  const s = `${f.file || ""} ${f.name}`;
  if (/\.pdf\b/i.test(s))
    return (
      <View style={styles.pdfIcon}>
        <FileText size={40} color={COLORS.fileIcon} />
        <View style={styles.pdfBadge}>
          <Text style={styles.pdfBadgeText}>PDF</Text>
        </View>
      </View>
    );
  if (/\.(jpe?g|png|gif|webp|heic)\b/i.test(s))
    return <FileImage size={40} color={COLORS.fileIcon} />;
  return <FileText size={40} color={COLORS.fileIcon} />;
};

export default function CompanyFolderScreen({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const initialFolderId = Number(route?.params?.folderId);
  const initialFolderName = route?.params?.folderName || "";

  // Local stack → only body updates when opening nested folders
  const [stack, setStack] = useState<StackItem[]>([
    { id: initialFolderId, name: initialFolderName },
  ]);
  const current = stack[stack.length - 1];
  const folderId = current.id;
  const folderName = current.name;

  const { width } = useWindowDimensions();
  const numColumns = width >= 900 ? 4 : width >= 600 ? 3 : 2;

  const [subFolders, setSubFolders] = useState<SubFolder[]>([]);
  const [files, setFiles] = useState<BizFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dialogMode, setDialogMode] = useState<"create" | "rename" | null>(
    null,
  );
  const [dialogTarget, setDialogTarget] = useState<SubFolder | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [saving, setSaving] = useState(false);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [uploading, setUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "folder" | "file";
    id: number;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [renameFile, setRenameFile] = useState<BizFile | null>(null);

  // FAB menu
  const [fabOpen, setFabOpen] = useState(false);

  const authHeaders = async () => {
    const token = await getAuthToken();
    return { Authorization: `Bearer ${token}`, Accept: "application/json" };
  };

  const call = async (path: string, init: any) => {
    let res = await fetch(`${BASE_URL}/admin/${path}`, init);
    if (res.status === 404) res = await fetch(`${BASE_URL}/${path}`, init);
    const json = await res.json().catch(() => null);
    return { ok: res.ok && json?.success !== false, json };
  };

  const postJson = async (path: string, body: object) =>
    call(path, {
      method: "POST",
      headers: { ...(await authHeaders()), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  const fetchAll = useCallback(async () => {
    try {
      setError(null);
      const headers = await authHeaders();
      const r = await call(`business-file/list?folder_id=${folderId}`, {
        method: "GET",
        headers,
      });
      if (!r.ok) {
        setError(r.json?.message || "Failed to load files");
        return;
      }
      const fileList: any[] = Array.isArray(r.json?.files)
        ? r.json.files
        : Array.isArray(r.json?.data)
        ? r.json.data
        : [];
      setFiles(
        fileList.map((f) => {
          const link = f.file_link ?? f.file ?? f.file_url ?? f.url ?? "";
          return {
            id: Number(f.id),
            name: String(
              f.name ?? f.file_name ?? String(link).split("/").pop() ?? "File",
            ),
            expiry_date: f.expiry_date,
            file: link,
          };
        }),
      );
      const sf: any[] = Array.isArray(r.json?.folders) ? r.json.folders : [];
      setSubFolders(
        sf.map((f) => ({
          id: Number(f.id),
          folder: String(f.folder),
          parent_id: f.parent_id,
        })),
      );
    } catch (err) {
      console.log("BUSINESS FILE LIST ERROR:", err);
      setError("Failed to load files");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [folderId]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleBack = () => {
    if (stack.length > 1) {
      setStack((prev) => prev.slice(0, -1));
      setLoading(true);
    } else {
      navigation.goBack();
    }
  };

  const openSubFolder = (f: SubFolder) => {
    setStack((prev) => [...prev, { id: f.id, name: f.folder }]);
    setLoading(true);
  };

  const openCreate = () => {
    setFabOpen(false);
    setDialogMode("create");
    setDialogTarget(null);
    setRenameFile(null);
    setNameInput("");
  };

  const openUpload = () => {
    setFabOpen(false);
    setUploadOpen(true);
  };

  const openRenameFolder = (f: SubFolder) => {
    setDialogMode("rename");
    setDialogTarget(f);
    setRenameFile(null);
    setNameInput(f.folder);
  };

  const openRenameFile = (f: BizFile) => {
    setDialogMode("rename");
    setDialogTarget(null);
    setRenameFile(f);
    setNameInput(f.name);
  };

  const submitDialog = async () => {
    const name = nameInput.trim();
    if (!name) {
      Alert.alert("Name", "Please enter a name.");
      return;
    }
    try {
      setSaving(true);
      let r;
      if (renameFile) {
        r = await postJson("business-file/update", {
          id: renameFile.id,
          folder_id: folderId,
          name,
          expiry_date: renameFile.expiry_date,
        });
      } else if (dialogMode === "rename" && dialogTarget) {
        r = await postJson("business-folder/rename", {
          id: dialogTarget.id,
          folder: name,
        });
      } else {
        r = await postJson("business-folder/create", {
          folder: name,
          parent_id: folderId,
        });
      }
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Something went wrong.");
        return;
      }
      setDialogMode(null);
      setRenameFile(null);
      await fetchAll();
    } catch (err) {
      console.log("SAVE ERROR:", err);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const r = await postJson(
        deleteTarget.kind === "file"
          ? "business-file/delete"
          : "business-folder/delete",
        { id: deleteTarget.id },
      );
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to delete.");
        return;
      }
      setDeleteTarget(null);
      await fetchAll();
    } catch (err) {
      console.log("DELETE ERROR:", err);
      Alert.alert("Error", "Failed to delete.");
    } finally {
      setDeleting(false);
    }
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

  const closeUpload = () => {
    if (uploading) return;
    setUploadOpen(false);
    setPicked([]);
  };

  const uploadAll = async () => {
    if (picked.length === 0) {
      Alert.alert("Upload", "Please choose at least one file.");
      return;
    }
    try {
      setUploading(true);
      const headers = await authHeaders();
      let lastMessage = "File saved!";
      for (const f of picked) {
        const form = new FormData();
        form.append("folder_id", String(folderId));
        form.append("name", f.name);
        form.append("expiry_date", defaultExpiry());
        form.append("file", { uri: f.uri, type: f.type, name: f.name } as any);
        const r = await call("business-file/save", {
          method: "POST",
          headers,
          body: form,
        });
        if (!r.ok) {
          Alert.alert(
            "Error",
            r.json?.message || `Failed to upload ${f.name}.`,
          );
          return;
        }
        lastMessage = r.json?.message || lastMessage;
      }
      Toast.show({ type: "success", text1: lastMessage });
      setUploadOpen(false);
      setPicked([]);
      await fetchAll();
    } catch (err) {
      console.log("UPLOAD ERROR:", err);
      Alert.alert("Error", "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const openFile = (f: BizFile) => {
    if (!f.file) return;
    const url = /^https?:\/\//i.test(f.file)
      ? f.file
      : `${FILE_BASE_URL}/${String(f.file).replace(/^\/+/, "")}`;
    Linking.openURL(url).catch(() =>
      Alert.alert("Error", "Could not open this file."),
    );
  };

  const cardWidth = useMemo(
    () => `${100 / numColumns}%` as const,
    [numColumns],
  );
  const empty =
    !loading && !error && subFolders.length === 0 && files.length === 0;

  const dialogTitle = renameFile
    ? "Rename File"
    : dialogMode === "rename"
    ? "Rename Folder"
    : "Create New Folder";

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAll();
            }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Header (no action buttons — use the FAB) */}
        <LinearGradient
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={handleBack}
              activeOpacity={0.8}
            >
              <ArrowLeft size={16} color={COLORS.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle} numberOfLines={1}>
                {folderName || "Files and Folders"}
              </Text>
              {stack.length > 1 ? (
                <Text style={styles.heroSub} numberOfLines={1}>
                  {stack[stack.length - 2].name || "Files and Folders"}
                </Text>
              ) : (
                !!folderName && (
                  <Text style={styles.heroSub} numberOfLines={1}>
                    Files and Folders
                  </Text>
                )
              )}
            </View>
          </View>
        </LinearGradient>

        {/* Body */}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.centerText}>Loading files...</Text>
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                fetchAll();
              }}
            >
              <Text style={styles.primaryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : empty ? (
          <View style={styles.emptyCard}>
            <FolderOpen size={26} color={COLORS.primaryLight} />
            <Text style={styles.emptyText}>This folder is empty.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {subFolders.map((f) => (
              <View
                key={`d${f.id}`}
                style={[styles.cardWrap, { width: cardWidth }]}
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={styles.card}
                  onPress={() => openSubFolder(f)}
                >
                  <View style={styles.iconWrap}>
                    <Folder
                      size={45}
                      color={COLORS.folder}
                      fill={COLORS.folder}
                    />
                  </View>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {f.folder}
                  </Text>
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        { backgroundColor: COLORS.editBg },
                      ]}
                      onPress={() => openRenameFolder(f)}
                    >
                      <Pencil size={15} color={COLORS.edit} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        { backgroundColor: COLORS.dangerBg },
                      ]}
                      onPress={() =>
                        setDeleteTarget({
                          kind: "folder",
                          id: f.id,
                          name: f.folder,
                        })
                      }
                    >
                      <Trash2 size={15} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </View>
            ))}

            {files.map((f) => (
              <View
                key={`f${f.id}`}
                style={[styles.cardWrap, { width: cardWidth }]}
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  style={styles.card}
                  onPress={() => openFile(f)}
                >
                  <View style={styles.iconWrap}>{iconFor(f)}</View>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {f.name}
                  </Text>
                  {!!f.expiry_date && (
                    <Text style={styles.cardDate}>
                      {fmtDate(f.expiry_date)}
                    </Text>
                  )}
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        { backgroundColor: COLORS.editBg },
                      ]}
                      onPress={() => openRenameFile(f)}
                    >
                      <Pencil size={15} color={COLORS.edit} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.actionBtn,
                        { backgroundColor: COLORS.dangerBg },
                      ]}
                      onPress={() =>
                        setDeleteTarget({
                          kind: "file",
                          id: f.id,
                          name: f.name,
                        })
                      }
                    >
                      <Trash2 size={15} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              </View>
            ))}
          </View>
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
        onPress={() => setFabOpen((v) => !v)}
        activeOpacity={0.9}
      >
        {fabOpen ? (
          <X size={24} color={COLORS.text} />
        ) : (
          <Plus size={26} color={COLORS.text} />
        )}
      </TouchableOpacity>

      {/* Create / Rename */}
      <Modal
        visible={!!dialogMode}
        transparent
        animationType="fade"
        onRequestClose={() => !saving && setDialogMode(null)}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.dialog}>
            <DialogHeader
              title={dialogTitle}
              onClose={() => !saving && setDialogMode(null)}
            />
            <View style={styles.dialogBody}>
              <Text style={styles.inputLabel}>
                {renameFile ? "File Name" : "Folder Name"}
              </Text>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder={
                  renameFile ? "Enter file name" : "Enter folder name"
                }
                placeholderTextColor={COLORS.textMuted}
                autoFocus
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={submitDialog}
              />
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setDialogMode(null)}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
                  onPress={submitDialog}
                  disabled={saving}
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
            <DialogHeader title="Upload Files" onClose={closeUpload} />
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
            <DialogHeader
              title="Confirm Delete"
              onClose={() => !deleting && setDeleteTarget(null)}
            />
            <View style={styles.dialogBody}>
              <Text style={styles.deleteMessage}>
                Are you sure you want to delete {deleteTarget?.name}? This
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

const DialogHeader = ({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) => (
  <LinearGradient
    colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={styles.dialogHeader}
  >
    <Text style={styles.dialogTitle}>{title}</Text>
    <TouchableOpacity
      style={styles.dialogClose}
      onPress={onClose}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <X size={16} color={COLORS.text} />
    </TouchableOpacity>
  </LinearGradient>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 100 },
  hero: {
    marginHorizontal: 12,
    marginTop: 25,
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
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },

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
    paddingTop: 20,
    paddingHorizontal: 12,
    paddingBottom: 12,
    alignItems: "center",
    height: 170,
  },
  iconWrap: { marginBottom: 5 },
  pdfIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  pdfBadge: {
    position: "absolute",
    bottom: 2,
    right: -4,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: COLORS.fileIcon,
  },
  pdfBadgeText: { color: COLORS.background, fontSize: 7, fontWeight: "900" },
  cardName: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
  cardDate: { color: COLORS.textMuted, fontSize: 10.5, marginTop: 3 },
  actions: {
    flexDirection: "row",
    alignSelf: "flex-end",
    marginTop: "auto",
    paddingTop: 6,
    gap: 8,
  },
  actionBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyCard: {
    marginHorizontal: 12,
    marginTop: 14,
    paddingVertical: 36,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  emptyText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: "600" },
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

  // FAB
  fab: {
    position: "absolute",
    right: 20,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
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
    bottom: 96,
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
});
