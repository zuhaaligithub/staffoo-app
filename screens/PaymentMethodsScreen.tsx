import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  FlatList,
  ActivityIndicator,
  Dimensions,
  Modal,
  StatusBar,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  Pencil,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle,
} from "lucide-react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { useFocusEffect } from "@react-navigation/native";
import { BASE_URL } from "../services/authApi";
import { normalizeBankDetails } from "../utils/paymentCards";
import LinearGradient from "react-native-linear-gradient";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const COLORS = {
  background: "#070B0A",
  surface: "#0F1615",
  surfaceRaised: "#141E1C",
  card: "#141E1C",
  cardSoft: "#0F1615",
  cardBorder: "rgba(166,190,78,0.12)",
  cardBorderStrong: "rgba(166,190,78,0.24)",
  hairline: "rgba(166,190,78,0.08)",
  primary: "#087F72",
  primaryDeep: "#055D53",
  primarySoft: "rgba(8,127,114,0.15)",
  primaryGlow: "rgba(8,127,114,0.25)",
  primaryBorder: "rgba(8,127,114,0.30)",
  text: "#F3F5F8",
  textSecondary: "#9BA8BA",
  textMuted: "#6B7B8E",
  success: "#A6BE4E",
  successSoft: "rgba(166,190,78,0.15)",
  successBorder: "rgba(166,190,78,0.35)",
  danger: "#E5637A",
  dangerBg: "rgba(229,99,122,0.14)",
  warning: "#E3A343",
  warningBg: "rgba(227,163,67,0.14)",
  textOnPrimary: "#070B0A",
  chip: "#D4AF37",
};

type Card = {
  card_holder_name: string;
  card_number: string;
  expiry_month: string;
  expiry_year: string;
};

type Props = {
  navigation: any;
};

export default function PaymentMethodsScreen({ navigation }: Props) {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);

  // Custom modals
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);

  const openDeleteModal = (index: number) => {
    setDeleteIndex(index);
    setDeleteModalVisible(true);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteModalVisible(false);
    setDeleteIndex(null);
  };

  const confirmDelete = async () => {
    if (deleteIndex === null) return;

    try {
      setDeleting(true);

      const updatedCards = cards.filter((_, i) => i !== deleteIndex);

      const token = await AsyncStorage.getItem("@auth_token");
      const userStr = await AsyncStorage.getItem("user");
      if (!token || !userStr) {
        throw new Error("Missing auth or user session");
      }

      const user = JSON.parse(userStr);

      const formData = new FormData();
      formData.append("bank_details", JSON.stringify(updatedCards));

      const res = await axios.post(
        `${BASE_URL}/user-update/${user.id}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        },
      );

      if (res.data && res.data.success) {
        setCards(updatedCards);
        setDeleteModalVisible(false);
        setDeleteIndex(null);
        setSuccessModalVisible(true);
      } else {
        throw new Error("Failed to update server");
      }
    } catch (error) {
      console.error("Delete card error:", error);
    } finally {
      setDeleting(false);
    }
  };

  const fetchCards = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("@auth_token");
      if (!token) throw new Error("No auth token");

      const userStr = await AsyncStorage.getItem("user");
      if (!userStr) throw new Error("User session not found");

      const user = JSON.parse(userStr);
      const res = await axios.get(`${BASE_URL}/user-edit/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.data?.success || !res.data?.data?.customer?.bank_details) {
        setCards([]);
        return;
      }

      const raw = res.data.data.customer.bank_details;
      setCards(normalizeBankDetails(raw));
    } catch (err) {
      console.error("Load cards error:", err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCards();
    }, []),
  );

  const handleAddNew = () => {
    navigation.navigate("PaymentHistory", {
      onCardAdded: fetchCards,
    });
  };

  const renderCard = ({ item, index }: { item: Card; index: number }) => {
    const last4 = item.card_number.replace(/\D/g, "").slice(-4);

    return (
      <View style={styles.creditCard}>
        <LinearGradient
          colors={["#0B1F3A", "#173F73", "#2457A7"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.creditCardContent}>
          {/* Header actions */}
          <View style={styles.cardHeader}>
            <TouchableOpacity
              style={styles.editButton}
              onPress={() =>
                navigation.navigate("PaymentHistory", {
                  editIndex: index,
                  card: item,
                  onCardAdded: fetchCards,
                })
              }
              activeOpacity={0.8}
            >
              <Pencil size={12} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => openDeleteModal(index)}
              activeOpacity={0.8}
            >
              <Trash2 size={12} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Chip + Brand */}
          <View style={styles.cardTop}>
            <View style={styles.chipContainer}>
              <View style={styles.chip}>
                <View style={styles.chipInner} />
                <View style={styles.chipShine} />
              </View>
            </View>
            <Text style={styles.cardBrand}>VISA</Text>
          </View>

          {/* Number */}
          <Text style={styles.cardNumberLarge}>•••• •••• •••• {last4}</Text>

          {/* Bottom */}
          <View style={styles.cardBottom}>
            <View style={styles.cardHolderContainer}>
              <Text style={styles.cardLabel}>Card Holder</Text>
              <Text
                style={styles.cardValue}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {item.card_holder_name.toUpperCase()}
              </Text>
            </View>

            <View style={styles.expiryContainer}>
              <Text style={styles.cardLabel}>Expires</Text>
              <Text style={styles.cardValue}>
                {item.expiry_month.padStart(2, "0")}/
                {item.expiry_year.slice(-2)}
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <ChevronLeft size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Payment Details</Text>
        <View style={{ width: 40 }} />
      </View>

      {!loading && cards.length > 0 && (
        <Text style={styles.subtitle}>Your saved cards</Text>
      )}

      {/* Cards list */}
      <View style={styles.cardsWrapper}>
        {loading ? (
          <ActivityIndicator
            size="large"
            color={COLORS.primary}
            style={{ flex: 1 }}
          />
        ) : cards.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No cards yet</Text>
            <Text style={styles.emptyText}>
              Add a payment method to get started
            </Text>
          </View>
        ) : (
          <FlatList
            data={cards}
            renderItem={renderCard}
            keyExtractor={(_, index) => `card-${index}`}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>

      {/* Add New Card */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={handleAddNew}
        activeOpacity={0.85}
      >
        <Plus
          size={20}
          color={COLORS.textOnPrimary}
          style={{ marginRight: 8 }}
        />
        <Text style={styles.addButtonText}>Add New Card</Text>
      </TouchableOpacity>

      {/* ── Delete Confirmation Modal ── */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDeleteModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconWrap}>
              <View
                style={[
                  styles.modalIconCircle,
                  { backgroundColor: COLORS.dangerBg },
                ]}
              >
                <AlertTriangle size={28} color={COLORS.danger} />
              </View>
            </View>

            <Text style={styles.modalTitle}>Delete this card?</Text>
            <Text style={styles.modalSubtitle}>
              This action cannot be undone. The card will be permanently removed
              from your account.
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={closeDeleteModal}
                disabled={deleting}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalDeleteBtn, deleting && { opacity: 0.7 }]}
                onPress={confirmDelete}
                disabled={deleting}
                activeOpacity={0.85}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalDeleteText}>Delete</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Success Modal ── */}
      <Modal
        visible={successModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSuccessModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconWrap}>
              <View
                style={[
                  styles.modalIconCircle,
                  { backgroundColor: COLORS.successSoft },
                ]}
              >
                <CheckCircle size={28} color={COLORS.success} />
              </View>
            </View>

            <Text style={styles.modalTitle}>Card deleted</Text>
            <Text style={styles.modalSubtitle}>
              The payment method has been removed successfully.
            </Text>

            <TouchableOpacity
              style={styles.modalDoneBtn}
              onPress={() => setSuccessModalVisible(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.modalDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: 12,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "700",
    paddingHorizontal: 20,
    marginBottom: 10,
    marginTop: 4,
  },

  cardsWrapper: {
    flex: 1,
    marginHorizontal: 16,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
    maxHeight: SCREEN_HEIGHT * 0.68,
  },
  listContent: {
    padding: 14,
    paddingBottom: 24,
  },

  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "center",
  },

  /* Card */
  creditCard: {
    width: "100%",
    borderRadius: 14,
    marginBottom: 10,
    // iOS text metrics are taller, so give the card more room there
    height: Platform.OS === "ios" ? 156 : 120,
    overflow: "hidden",
  },
  creditCardContent: {
    flex: 1,
    padding: Platform.OS === "ios" ? 14 : 10,
    justifyContent: "space-between",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 6,
    marginBottom: 2,
  },
  editButton: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
  },
  deleteButton: {
    width: 26,
    height: 26,
    backgroundColor: "#EF4444",
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chipContainer: { width: 36, height: 24 },
  chip: {
    width: "100%",
    height: "100%",
    backgroundColor: COLORS.chip,
    borderRadius: 5,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#f6d365",
  },
  chipInner: {
    ...StyleSheet.absoluteFillObject,
    margin: 3,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  chipShine: {
    position: "absolute",
    top: 4,
    left: 5,
    width: 22,
    height: 6,
    backgroundColor: "rgba(255,255,255,0.3)",
    borderRadius: 6,
  },
  cardBrand: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    fontStyle: "italic",
    letterSpacing: 1,
    ...(Platform.OS === "ios" ? { lineHeight: 20 } : {}),
  },
  cardNumberLarge: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 2,
    ...(Platform.OS === "ios" ? { lineHeight: 22 } : {}),
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  cardHolderContainer: {
    flex: 1,
    marginRight: 12,
  },
  expiryContainer: {
    alignItems: "flex-end",
  },
  cardLabel: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    ...(Platform.OS === "ios" ? { lineHeight: 12 } : {}),
  },
  cardValue: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: "700",
    marginTop: 1,
    ...(Platform.OS === "ios" ? { lineHeight: 16 } : {}),
  },

  /* Add button */
  addButton: {
    position: "absolute",
    bottom: 28,
    left: 20,
    right: 20,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  addButtonText: {
    color: COLORS.textOnPrimary,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },

  /* Modals */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(7,11,10,0.8)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: COLORS.surfaceRaised,
    borderRadius: 26,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 22,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
  },
  modalIconWrap: {
    marginBottom: 16,
  },
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: "row",
    width: "100%",
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
  },
  modalCancelText: {
    color: COLORS.textSecondary,
    fontSize: 14.5,
    fontWeight: "700",
  },
  modalDeleteBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDeleteText: {
    color: "#fff",
    fontSize: 14.5,
    fontWeight: "700",
  },
  modalDoneBtn: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
  },
  modalDoneText: {
    color: COLORS.textOnPrimary,
    fontSize: 15,
    fontWeight: "800",
  },
});
