import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
} from "react-native";
import {
  ChevronLeft,
  ArrowRight,
  DollarSign,
  CreditCard,
  Users,
  Receipt,
  FileText,
} from "lucide-react-native";
import GradientBox from "./GradientBox";
import Toast from "react-native-toast-message";
import BottomTab from "./BottomTab";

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
  text: "#FFFFFF",
  textSecondary: "#B4C3BF",
  textMuted: "#7E8F8B",
  success: "#34C88A",
  warning: "#F5A623",
  blue: "#4B9EF5",
  purple: "#A78BFA",
  heroBg1: "#0B4A43",
  heroBg2: "#07201D",
  heroBg3: "#050807",
};

type Props = { navigation: any };

type AccountKey =
  | "chargeRates"
  | "payRates"
  | "partnerRates"
  | "invoice"
  | "payslip";

// Screens that exist in the app today. null = not built in the app yet
// (shows an info toast). Put the route name in once the screen is registered.
const ACCOUNT_ROUTES: Record<AccountKey, string | null> = {
  chargeRates: "ChargeRates",
  payRates: "PayRates",
  partnerRates: "ResourcePartnerChargeRates",
  invoice: "Invoicing",
  payslip: "AdminPaySlip",
};

const ACCOUNTS: {
  key: AccountKey;
  tag: string;
  title: string;
  description: string;
  Icon: any;
  accent: string;
}[] = [
  {
    key: "chargeRates",
    tag: "CHARGE",
    title: "Charge Rates",
    description: "Amount charged from clients.",
    Icon: DollarSign,
    accent: COLORS.lime,
  },
  {
    key: "payRates",
    tag: "PAY",
    title: "Pay Rates",
    description: "Amount paid to the staff.",
    Icon: CreditCard,
    accent: COLORS.blue,
  },
  {
    key: "partnerRates",
    tag: "PARTNER",
    title: "Resource Partner Charge Rates",
    description: "Used to manage resource partner charge rates.",
    Icon: Users,
    accent: COLORS.purple,
  },
  {
    key: "invoice",
    tag: "INVOICE",
    title: "Invoice",
    description: "Used to send an invoice to the users.",
    Icon: Receipt,
    accent: COLORS.warning,
  },
  {
    key: "payslip",
    tag: "PAY-SLIP",
    title: "Pay Slip",
    description: "Used to generate a pay slip.",
    Icon: FileText,
    accent: COLORS.success,
  },
];

export default function AccountsManagementScreen({ navigation }: Props) {
  const open = (key: AccountKey, title: string) => {
    const route = ACCOUNT_ROUTES[key];
    if (route) {
      navigation.navigate(route);
      return;
    }
    Toast.show({
      type: "info",
      text1: title,
      text2: "This section is not available in the app yet.",
      position: "bottom",
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <GradientBox
          colors={[COLORS.heroBg1, COLORS.heroBg2, COLORS.heroBg3]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.topRow}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
            >
              <ChevronLeft size={20} color={COLORS.text} strokeWidth={2.5} />
            </TouchableOpacity>
            <View style={styles.eyebrowRow}>
              <View style={styles.dot} />
              <Text style={styles.eyebrow}>FINANCE</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>Rates Management</Text>
          <Text style={styles.heroSub}>
            Choose a category to manage your rates.
          </Text>
        </GradientBox>

        {/* 2 cards per row */}
        <View style={styles.grid}>
          {ACCOUNTS.map(({ key, tag, title, description, Icon, accent }) => (
            <TouchableOpacity
              key={key}
              activeOpacity={0.85}
              style={styles.card}
              onPress={() => open(key, title)}
            >
              <View style={styles.cardTop}>
                <View
                  style={[styles.iconWrap, { backgroundColor: `${accent}22` }]}
                >
                  <Icon size={14} color={accent} strokeWidth={2.2} />
                </View>
                <View style={[styles.tag, { borderColor: accent }]}>
                  <Text style={[styles.tagText, { color: accent }]}>{tag}</Text>
                </View>
              </View>

              {/* grows so Access Now stays at the bottom */}
              <View style={styles.cardMiddle}>
                <Text style={styles.cardTitle} numberOfLines={3}>
                  {title}
                </Text>
                <Text style={styles.cardDesc} numberOfLines={3}>
                  {description}
                </Text>
              </View>

              <View
                style={[styles.accessRow, { backgroundColor: `${accent}18` }]}
              >
                <Text style={[styles.accessText, { color: accent }]}>
                  Access Now
                </Text>
                <View style={[styles.arrowBtn, { backgroundColor: accent }]}>
                  <ArrowRight size={14} color="#050807" />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: {
    padding: 12,
    paddingBottom: 90,
    paddingTop: Platform.OS === "android" ? 20 : 8,
  },
  hero: {
    borderRadius: 24,
    padding: 14,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  backBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  eyebrowRow: { flexDirection: "row", alignItems: "center" },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 6,
  },
  eyebrow: {
    color: COLORS.lime,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  heroSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48.5%",
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  tagText: { fontSize: 8, fontWeight: "800", letterSpacing: 0.8 },
  cardTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    lineHeight: 18,
  },
  cardDesc: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 14,
  },

  cardMiddle: {
    flex: 1,
    marginBottom: 10,
  },

  accessRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: "auto", // pin to bottom
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  accessText: {
    fontSize: 12,
    fontWeight: "800",
  },
  arrowBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
