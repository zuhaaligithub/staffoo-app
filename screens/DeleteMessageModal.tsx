import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { Trash2, X } from "lucide-react-native";

type Props = {
  visible: boolean;
  messageText?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

const DANGER = "#EF4444";

export default function DeleteMessageModal({
  visible,
  messageText,
  loading = false,
  onCancel,
  onConfirm,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={loading ? undefined : onCancel}
    >
      <Pressable
        style={styles.overlay}
        onPress={loading ? undefined : onCancel}
      >
        {/* inner Pressable stops taps on the card from closing the modal */}
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.banner}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onCancel}
              disabled={loading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <X size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.iconCircle}>
              <Trash2 size={26} color={DANGER} />
            </View>

            <Text style={styles.title}>Delete this message?</Text>
            <Text style={styles.subtitle}>This action cannot be undone.</Text>

            {!!messageText && (
              <View style={styles.preview}>
                <Text style={styles.previewText} numberOfLines={3}>
                  “{messageText}”
                </Text>
              </View>
            )}

            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.btn, styles.cancelBtn]}
                onPress={onCancel}
                disabled={loading}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.btn,
                  styles.deleteBtn,
                  loading && { opacity: 0.7 },
                ]}
                onPress={onConfirm}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.deleteText}>Yes, delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: "#0F1716",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  banner: {
    height: 56,
    backgroundColor: "#0B2B2A",
    alignItems: "flex-end",
    justifyContent: "center",
    paddingRight: 14,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    alignItems: "center",
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 24,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(239,68,68,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: { fontSize: 19, fontWeight: "800", color: "#fff" },
  subtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.6)",
    marginTop: 6,
  },
  preview: {
    marginTop: 14,
    maxWidth: "100%",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  previewText: { fontSize: 14, color: "rgba(255,255,255,0.85)" },
  actions: { flexDirection: "row", marginTop: 22, gap: 12 },
  btn: {
    minWidth: 112,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  cancelText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 15,
    fontWeight: "600",
  },
  deleteBtn: { backgroundColor: DANGER },
  deleteText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
