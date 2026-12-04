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
  FileUp,
} from "lucide-react-native";
import LinearGradient from "react-native-linear-gradient";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import { pick, types, keepLocalCopy } from "@react-native-documents/picker";
import { BASE_URL, getAuthToken } from "../services/authApi";

const FILE_BASE_URL = `${String(BASE_URL).replace(/\/api\/?$/, "")}/storage`;

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardElevated: "#131D1B",
  cardBorder: "rgba(255,255,255,0.09)",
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
  purple: "#A78BFA",
  slate: "#8C9BB5",
  amber: "#D9792B",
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
        <FileText size={26} color={COLORS.danger} />
        <View style={styles.pdfBadge}>
          <Text style={styles.pdfBadgeText}>PDF</Text>
        </View>
      </View>
    );
  if (/\.(jpe?g|png|gif|webp|heic)\b/i.test(s))
    return <FileImage size={26} color={COLORS.blue} />;
  return <FileText size={26} color={COLORS.slate} />;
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

  // Folder create / rename modal
  const [folderDialog, setFolderDialog] = useState<{
    mode: "create" | "rename";
    target: SubFolder | null;
  } | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [savingFolder, setSavingFolder] = useState(false);

  // Edit file modal (matches screenshot: File Name + optional replacement file)
  const [editingFile, setEditingFile] = useState<BizFile | null>(null);
  const [editFileName, setEditFileName] = useState("");
  const [replacementFile, setReplacementFile] = useState<Picked | null>(null);
  const [savingFile, setSavingFile] = useState(false);

  // Upload files modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [uploading, setUploading] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "folder" | "file";
    id: number;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const openCreateFolder = () => {
    setFabOpen(false);
    setFolderNameInput("");
    setFolderDialog({ mode: "create", target: null });
  };

  const openRenameFolder = (f: SubFolder) => {
    setFolderNameInput(f.folder);
    setFolderDialog({ mode: "rename", target: f });
  };

  const submitFolderDialog = async () => {
    const name = folderNameInput.trim();
    if (!name) {
      Alert.alert("Folder Name", "Please enter a folder name.");
      return;
    }
    try {
      setSavingFolder(true);
      const r =
        folderDialog?.mode === "rename" && folderDialog.target
          ? await postJson("business-folder/rename", {
              id: folderDialog.target.id,
              folder: name,
            })
          : await postJson("business-folder/create", {
              folder: name,
              parent_id: folderId,
            });
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Something went wrong.");
        return;
      }
      setFolderDialog(null);
      await fetchAll();
    } catch (err) {
      console.log("SAVE FOLDER ERROR:", err);
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setSavingFolder(false);
    }
  };

  const openEditFileModal = (f: BizFile) => {
    setEditingFile(f);
    setEditFileName(f.name);
    setReplacementFile(null);
  };

  const closeEditFileModal = () => {
    if (savingFile) return;
    setEditingFile(null);
    setReplacementFile(null);
  };

  const pickReplacementFile = async () => {
    try {
      const result = await pick({
        allowMultiSelection: false,
        type: [types.allFiles],
      });
      const f = result?.[0];
      if (!f) return;
      const name = f.name ?? `file_${Date.now()}`;
      let uri = f.uri;
      try {
        const [copy] = await keepLocalCopy({
          files: [{ uri: f.uri, fileName: name }],
          destination: "cachesDirectory",
        });
        if (copy.status === "success") uri = copy.localUri;
      } catch {}
      setReplacementFile({
        uri,
        name,
        type: f.type || "application/octet-stream",
      });
    } catch (e: any) {
      if (
        e?.code === "OPERATION_CANCELED" ||
        /cancel/i.test(String(e?.message))
      )
        return;
      Alert.alert("Error", "Could not open the file picker.");
    }
  };

  const submitEditFile = async () => {
    if (!editingFile) return;
    const name = editFileName.trim();
    if (!name) {
      Alert.alert("File Name", "Please enter a file name.");
      return;
    }
    try {
      setSavingFile(true);
      const headers = await authHeaders();
      const form = new FormData();
      form.append("folder_id", String(folderId));
      form.append("name", name);
      form.append(
        "expiry_date",
        editingFile.expiry_date
          ? String(editingFile.expiry_date)
          : defaultExpiry(),
      );
      if (replacementFile) {
        form.append("file", {
          uri: replacementFile.uri,
          type: replacementFile.type,
          name: replacementFile.name,
        } as any);
      }
      form.append("id", String(editingFile.id));

      const r = await call("business-file/save", {
        method: "POST",
        headers,
        body: form,
      });
      if (!r.ok) {
        Alert.alert("Error", r.json?.message || "Failed to update file.");
        return;
      }
      Toast.show({
        type: "success",
        text1: r.json?.message || "File updated.",
      });
      setEditingFile(null);
      setReplacementFile(null);
      await fetchAll();
    } catch (err) {
      console.log("UPDATE FILE ERROR:", err);
      Alert.alert("Error", "Failed to update file. Please try again.");
    } finally {
      setSavingFile(false);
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

  const openUpload = () => {
    setFabOpen(false);
    setUploadOpen(true);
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
  const totalItems = subFolders.length + files.length;
  const empty = !loading && !error && totalItems === 0;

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
            tintColor={COLORS.primaryLight}
            colors={[COLORS.primaryLight, COLORS.lime]}
          />
        }
      >
        <GradientBox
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
              <Text style={styles.heroEyebrow} numberOfLines={1}>
                {stack.length > 1
                  ? `${(
                      stack[stack.length - 2].name || "FOLDER"
                    ).toUpperCase()} / SUBFOLDER`
                  : "COMPANY FOLDER"}
              </Text>
              <Text style={styles.heroTitle} numberOfLines={1}>
                {folderName || "Files and Folders"}
              </Text>
            </View>
            {!loading && (
              <View style={styles.heroCountPill}>
                <Text style={styles.heroCountText}>{totalItems}</Text>
              </View>
            )}
          </View>
        </GradientBox>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={COLORS.primaryLight} />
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
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : empty ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <FolderOpen size={24} color={COLORS.lime} />
            </View>
            <Text style={styles.emptyTitle}>This folder is empty</Text>
            <Text style={styles.emptySubtext}>
              Use the + button to create a subfolder or upload files.
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {subFolders.map((f) => (
              <View
                key={`d${f.id}`}
                style={[styles.cardWrap, { width: cardWidth }]}
              >
                <TouchableOpacity
                  activeOpacity={0.88}
                  style={styles.card}
                  onPress={() => openSubFolder(f)}
                >
                  <View style={styles.folderBadge}>
                    <Folder
                      size={26}
                      color={COLORS.lime}
                      fill={COLORS.limeGlow}
                    />
                  </View>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {f.folder}
                  </Text>
                  <Text style={styles.cardMeta}>Folder</Text>
                  <View style={styles.cardDivider} />
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => openRenameFolder(f)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Pencil size={14} color={COLORS.blue} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.dangerActionBtn}
                      onPress={() =>
                        setDeleteTarget({
                          kind: "folder",
                          id: f.id,
                          name: f.folder,
                        })
                      }
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Trash2 size={14} color={COLORS.danger} />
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
                  activeOpacity={0.88}
                  style={styles.card}
                  onPress={() => openFile(f)}
                >
                  <View style={styles.fileBadge}>{iconFor(f)}</View>
                  <Text style={styles.cardName} numberOfLines={2}>
                    {f.name}
                  </Text>
                  {!!f.expiry_date && (
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      Exp: {fmtDate(f.expiry_date)}
                    </Text>
                  )}
                  <View style={styles.cardDivider} />
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => openEditFileModal(f)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Pencil size={14} color={COLORS.blue} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.dangerActionBtn}
                      onPress={() =>
                        setDeleteTarget({
                          kind: "file",
                          id: f.id,
                          name: f.name,
                        })
                      }
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    >
                      <Trash2 size={14} color={COLORS.danger} />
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
            onPress={openCreateFolder}
            activeOpacity={0.85}
          >
            <Text style={styles.fabMenuText}>Create Folder</Text>
            <View
              style={[
                styles.fabMenuIcon,
                {
                  backgroundColor: COLORS.limeGlow,
                  borderColor: "rgba(166,190,78,0.45)",
                },
              ]}
            >
              <FolderPlus size={18} color={COLORS.lime} />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.fabMenuItem}
            onPress={openUpload}
            activeOpacity={0.85}
          >
            <Text style={styles.fabMenuText}>Upload Files</Text>
            <View
              style={[
                styles.fabMenuIcon,
                {
                  backgroundColor: "rgba(8,127,114,0.18)",
                  borderColor: COLORS.primaryBorder,
                },
              ]}
            >
              <Upload size={18} color={COLORS.primaryLight} />
            </View>
          </TouchableOpacity>
        </View>
      )}
      <TouchableOpacity
        style={[styles.fab, fabOpen && styles.fabOpen]}
        onPress={() => setFabOpen((v) => !v)}
        activeOpacity={0.85}
      >
        {fabOpen ? (
          <X size={22} color={COLORS.text} />
        ) : (
          <Plus size={26} color={COLORS.text} />
        )}
      </TouchableOpacity>

      {/* Edit File Modal (matches screenshot layout & theme) */}
      <Modal
        visible={!!editingFile}
        transparent
        animationType="fade"
        onRequestClose={closeEditFileModal}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.dialog}>
            <DialogHeader
              eyebrow={folderName ? folderName.toUpperCase() : "EDIT FILE"}
              title="Edit File"
              onClose={closeEditFileModal}
            />
            <View style={styles.dialogBody}>
              <Text style={styles.editFieldLabel}>File Name</Text>
              <TextInput
                value={editFileName}
                onChangeText={setEditFileName}
                placeholder="Enter file name"
                placeholderTextColor={COLORS.textMuted}
                style={styles.editNameInput}
                returnKeyType="done"
              />

              <Text style={[styles.editFieldLabel, { marginTop: 16 }]}>
                Upload File (leave empty to keep existing file)
              </Text>
              <View style={styles.filePickerBar}>
                <TouchableOpacity
                  style={styles.chooseFileBtn}
                  onPress={pickReplacementFile}
                  disabled={savingFile}
                  activeOpacity={0.85}
                >
                  <Text style={styles.chooseFileBtnText}>Choose file</Text>
                </TouchableOpacity>

                <Text
                  style={[
                    styles.fileChosenText,
                    replacementFile && styles.fileChosenActive,
                  ]}
                  numberOfLines={1}
                >
                  {replacementFile ? replacementFile.name : "No file chosen"}
                </Text>

                {replacementFile && (
                  <TouchableOpacity
                    onPress={() => setReplacementFile(null)}
                    disabled={savingFile}
                    hitSlop={6}
                  >
                    <X size={15} color={COLORS.textMuted} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[styles.editSaveBtn, savingFile && { opacity: 0.6 }]}
                onPress={submitEditFile}
                disabled={savingFile}
                activeOpacity={0.85}
              >
                {savingFile ? (
                  <ActivityIndicator color={COLORS.text} />
                ) : (
                  <Text style={styles.editSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create / Rename Folder Modal */}
      <Modal
        visible={!!folderDialog}
        transparent
        animationType="fade"
        onRequestClose={() => !savingFolder && setFolderDialog(null)}
      >
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.dialog}>
            <DialogHeader
              eyebrow={
                folderDialog?.mode === "rename"
                  ? "SUBFOLDER MANAGEMENT"
                  : "NEW SUBFOLDER"
              }
              title={
                folderDialog?.mode === "rename"
                  ? "Rename Folder"
                  : "Create New Folder"
              }
              onClose={() => !savingFolder && setFolderDialog(null)}
            />
            <View style={styles.dialogBody}>
              <Text style={styles.inputLabel}>Folder Name</Text>
              <TextInput
                value={folderNameInput}
                onChangeText={setFolderNameInput}
                placeholder="Enter folder name"
                placeholderTextColor={COLORS.textMuted}
                autoFocus
                style={styles.input}
                returnKeyType="done"
                onSubmitEditing={submitFolderDialog}
              />
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setFolderDialog(null)}
                  disabled={savingFolder}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, savingFolder && { opacity: 0.6 }]}
                  onPress={submitFolderDialog}
                  disabled={savingFolder}
                  activeOpacity={0.85}
                >
                  {savingFolder ? (
                    <ActivityIndicator color={COLORS.text} />
                  ) : (
                    <Text style={styles.primaryText}>
                      {folderDialog?.mode === "rename" ? "Save" : "Create"}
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
            <DialogHeader
              eyebrow={folderName ? folderName.toUpperCase() : "FOLDER UPLOAD"}
              title="Upload Files"
              onClose={closeUpload}
            />
            <View style={styles.dialogBody}>
              <View style={styles.dropZone}>
                <View style={styles.uploadIconCircle}>
                  <FileUp size={22} color={COLORS.lime} />
                </View>
                <Text style={styles.dropText}>
                  Choose the files you want to upload
                </Text>
                <TouchableOpacity
                  style={styles.chooseBtn}
                  onPress={chooseFiles}
                  disabled={uploading}
                  activeOpacity={0.85}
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
                    hitSlop={6}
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
                  <Text style={styles.primaryText}>
                    {picked.length > 0 ? `Upload (${picked.length})` : "Upload"}
                  </Text>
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
              eyebrow="PERMANENT ACTION"
              eyebrowColor={COLORS.danger}
              title="Confirm Delete"
              onClose={() => !deleting && setDeleteTarget(null)}
            />
            <View style={styles.dialogBody}>
              <View style={styles.deleteNotice}>
                <Text style={styles.deleteMessage}>
                  Are you sure you want to delete{" "}
                  <Text style={{ color: COLORS.text, fontWeight: "700" }}>
                    {deleteTarget?.name}
                  </Text>
                  ? This cannot be undone.
                </Text>
              </View>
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
                    <Text style={styles.deleteBtnText}>Delete</Text>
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
  eyebrow,
  eyebrowColor = COLORS.lime,
  title,
  onClose,
}: {
  eyebrow: string;
  eyebrowColor?: string;
  title: string;
  onClose: () => void;
}) => (
  <GradientBox
    colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={styles.dialogHeader}
  >
    <View style={{ flex: 1, paddingRight: 10 }}>
      <Text style={[styles.dialogEyebrow, { color: eyebrowColor }]}>
        {eyebrow}
      </Text>
      <Text style={styles.dialogTitle} numberOfLines={1}>
        {title}
      </Text>
    </View>
    <TouchableOpacity
      style={styles.dialogClose}
      onPress={onClose}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <X size={16} color={COLORS.text} />
    </TouchableOpacity>
  </GradientBox>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 112 },

  hero: {
    marginHorizontal: 14,
    marginTop: Platform.OS === "android" ? 18 : 8,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    overflow: "hidden",
  },
  heroTop: { flexDirection: "row", alignItems: "center" },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  heroEyebrow: {
    color: COLORS.lime,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 2,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroCountPill: {
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    marginLeft: 10,
  },
  heroCountText: {
    color: COLORS.lime,
    fontSize: 12.5,
    fontWeight: "800",
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 8,
    marginTop: 12,
  },
  cardWrap: { padding: 6 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingTop: 16,
    paddingHorizontal: 12,
    paddingBottom: 12,
    alignItems: "center",
    minHeight: 182,
  },
  folderBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.28)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  fileBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  pdfIcon: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  pdfBadge: {
    position: "absolute",
    bottom: -1,
    right: -5,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: COLORS.danger,
  },
  pdfBadgeText: { color: COLORS.text, fontSize: 7, fontWeight: "900" },
  cardName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  cardMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 3,
    textAlign: "center",
  },
  cardDivider: {
    alignSelf: "stretch",
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginTop: "auto",
    marginBottom: 10,
  },
  actions: {
    flexDirection: "row",
    alignSelf: "flex-end",
    gap: 8,
  },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(75,158,245,0.14)",
    borderWidth: 1,
    borderColor: "rgba(75,158,245,0.32)",
    alignItems: "center",
    justifyContent: "center",
  },
  dangerActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(248,113,113,0.14)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.32)",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyCard: {
    marginHorizontal: 14,
    marginTop: 14,
    paddingVertical: 44,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    marginTop: 12,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  emptySubtext: {
    marginTop: 4,
    color: COLORS.textMuted,
    fontSize: 12.5,
    textAlign: "center",
  },

  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
    marginHorizontal: 14,
    marginTop: 14,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  centerText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: "600",
  },
  errorText: {
    color: COLORS.danger,
    fontWeight: "700",
    textAlign: "center",
    paddingHorizontal: 24,
  },
  retryBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  retryText: { color: COLORS.text, fontWeight: "800", fontSize: 13 },

  // FAB
  fab: {
    position: "absolute",
    right: 20,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    zIndex: 20,
  },
  fabOpen: {
    backgroundColor: COLORS.cardElevated,
    borderColor: COLORS.limeGlow,
  },
  fabBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(5,8,7,0.55)",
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
    gap: 10,
    alignSelf: "flex-end",
  },
  fabMenuIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fabMenuText: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 13.5,
    backgroundColor: COLORS.cardElevated,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },

  // Modals
  overlay: {
    flex: 1,
    backgroundColor: "rgba(5,8,7,0.88)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  dialog: {
    width: "100%",
    maxWidth: 480,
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
  dialogEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 2,
  },
  dialogTitle: { color: COLORS.text, fontSize: 16.5, fontWeight: "800" },
  dialogClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogBody: { padding: 18 },

  // Edit File layout (matches screenshot)
  editFieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  editNameInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "600",
  },
  filePickerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 10,
    padding: 8,
  },
  chooseFileBtn: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  chooseFileBtnText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "700",
  },
  fileChosenText: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 13,
  },
  fileChosenActive: {
    color: COLORS.lime,
    fontWeight: "700",
  },
  editSaveBtn: {
    marginTop: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  editSaveText: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "800",
  },

  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  deleteNotice: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.28)",
    padding: 13,
  },
  deleteMessage: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 20,
  },
  dialogButtons: { flexDirection: "row", gap: 12, marginTop: 20 },
  cancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  cancelText: {
    color: COLORS.textSecondary,
    fontWeight: "800",
    fontSize: 13.5,
  },
  primaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
  deleteBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "rgba(248,113,113,0.16)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.45)",
  },
  deleteBtnText: {
    color: COLORS.danger,
    fontWeight: "800",
    fontSize: 13.5,
  },
  primaryText: { color: COLORS.text, fontWeight: "800", fontSize: 13.5 },

  dropZone: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 22,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: COLORS.primaryBorder,
  },
  uploadIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.limeGlow,
    borderWidth: 1,
    borderColor: "rgba(166,190,78,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  dropText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: "center",
  },
  chooseBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  chooseText: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
  pickedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  pickedName: { flex: 1, color: COLORS.text, fontSize: 13, fontWeight: "600" },
  saveBtn: {
    marginTop: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
  },
});
