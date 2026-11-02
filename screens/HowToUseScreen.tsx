import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
  LayoutAnimation,
  UIManager,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LinearGradient from "react-native-linear-gradient";
import {
  ArrowLeft,
  ShieldCheck,
  UserCheck,
  Briefcase,
  LogIn,
  LogOut,
  FileWarning,
  FileCheck2,
  Users,
  Lightbulb,
  Info,
  MapPin,
  Camera,
  Bell,
  FolderOpen,
  PlusCircle,
  CreditCard,
  MessageCircle,
  DollarSign,
  Wallet,
  ChevronDown,
  ChevronRight,
} from "lucide-react-native";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/* ───────────────────────── Types ───────────────────────── */

type UserType = "customer" | "staff" | "contractor";

type Step = { title: string; desc: string };

type Permission = {
  icon: any;
  name: string;
  why: string;
  when: string;
};

type Guide = {
  id: string;
  title: string;
  subtitle: string;
  icon: any;
  color: string;
  steps?: Step[];
  permissions?: Permission[];
  tips?: string[];
  note?: string;
};

/* ───────────────────────── Theme ───────────────────────── */

const COLORS = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardBorder: "rgba(255,255,255,0.08)",
  primary: "#129082",
  primaryGlow: "rgba(18,144,130,0.25)",
  text: "#FFFFFF",
  textSecondary: "#B6C2D3",
  textMuted: "#6F86A6",
  warning: "#F5A623",
  warningBg: "rgba(245,166,35,0.10)",
  heroBg1: "#141C1B",
  heroBg2: "#0A0F0E",
};

const ROLE_META: Record<
  UserType,
  { label: string; title: string; subtitle: string }
> = {
  customer: {
    label: "CLIENT GUIDE",
    title: "How to use the app",
    subtitle:
      "Post jobs, track your security staff, chat with your team and manage payments.",
  },
  staff: {
    label: "STAFF GUIDE",
    title: "How to use the app",
    subtitle:
      "From completing your profile to signing out of a shift — everything step by step.",
  },
  contractor: {
    label: "RESOURCE PARTNER GUIDE",
    title: "How to use the app",
    subtitle:
      "Set up your business, manage your staff, accept jobs and keep every shift on track.",
  },
};

/* ───────────────────── Guide content ───────────────────── */

const PERMISSIONS_STAFF: Permission[] = [
  {
    icon: MapPin,
    name: "Location",
    why: "Confirms you are at the site when you sign in and during your shift.",
    when: "Asked at login and again at sign-in. Choose “Allow”.",
  },
  {
    icon: Camera,
    name: "Camera",
    why: "Needed for your sign-in selfie and for photos in reports.",
    when: "Asked the first time you sign in to a shift.",
  },
  {
    icon: Bell,
    name: "Notifications",
    why: "Instantly alerts you to new jobs, shift changes and messages.",
    when: "Asked when you first open your profile. Choose “Allow”.",
  },
  {
    icon: FolderOpen,
    name: "Photos & Files",
    why: "Lets you upload licences, IDs and other documents.",
    when: "Asked when you add a document or profile photo.",
  },
];

const PERMISSIONS_CLIENT: Permission[] = [
  {
    icon: MapPin,
    name: "Location",
    why: "Helps you pick the correct site address when posting a job.",
    when: "Asked when you create a job. You can also type the address.",
  },
  {
    icon: Bell,
    name: "Notifications",
    why: "Tells you when staff accept, sign in or finish a job.",
    when: "Asked when you first open the app. Choose “Allow”.",
  },
  {
    icon: FolderOpen,
    name: "Photos & Files",
    why: "Used if you attach a profile photo or site files.",
    when: "Asked only when you choose to upload something.",
  },
];

const HOW_TO: Record<UserType, Guide[]> = {
  customer: [
    {
      id: "permissions",
      title: "App Permissions",
      subtitle: "Allow these so everything works smoothly",
      icon: ShieldCheck,
      color: "#38BDF8",
      permissions: PERMISSIONS_CLIENT,
      tips: [
        "If you tapped “Don’t allow” by mistake, open your phone Settings → Apps → this app → Permissions and switch it on.",
      ],
    },
    {
      id: "profile",
      title: "Complete Your Profile",
      subtitle: "Takes about 2 minutes",
      icon: UserCheck,
      color: "#6590D9",
      steps: [
        {
          title: "Open the Profile tab",
          desc: "Tap Profile in the bottom bar, then open “Personal Information”.",
        },
        {
          title: "Fill in your details",
          desc: "Add your name, phone, email and address so staff and our team can reach you.",
        },
        {
          title: "Save",
          desc: "Tap Save. Your profile is now ready for posting jobs.",
        },
      ],
    },
    {
      id: "post-job",
      title: "Post a Job",
      subtitle: "Request security staff for your site",
      icon: PlusCircle,
      color: "#129082",
      steps: [
        {
          title: "Tap the + button",
          desc: "Use the large + button in the bottom bar to start a new job.",
        },
        {
          title: "Enter job details",
          desc: "Choose the site address, date, start and end time and how many guards you need.",
        },
        {
          title: "Review & confirm",
          desc: "Check the summary and quotation breakdown, then confirm to send the job.",
        },
      ],
      tips: [
        "Add clear site instructions (parking, entry gate, contact person). Staff see them before they accept.",
      ],
    },
    {
      id: "track",
      title: "Track Your Jobs",
      subtitle: "See who is coming and what is happening",
      icon: Briefcase,
      color: "#F59E0B",
      steps: [
        {
          title: "Open Jobs",
          desc: "The Jobs tab lists every job you have posted with its current status.",
        },
        {
          title: "View accepted staff",
          desc: "Once a guard accepts, their details appear on the job.",
        },
        {
          title: "Follow sign-in and sign-out",
          desc: "You are notified when staff sign in to and sign out of a shift.",
        },
      ],
    },
    {
      id: "messages",
      title: "Messages & Support",
      subtitle: "Stay in touch",
      icon: MessageCircle,
      color: "#26C6DA",
      steps: [
        {
          title: "Chat from Messages",
          desc: "Open the Messages tab to talk to staff or our team about a job.",
        },
        {
          title: "Need help?",
          desc: "Profile → Support lets you send a request straight to our support team.",
        },
      ],
    },
    {
      id: "payments",
      title: "Payments & Cards",
      subtitle: "Pay securely and view history",
      icon: CreditCard,
      color: "#A78BFA",
      steps: [
        {
          title: "Add a card",
          desc: "Profile → Manage Cards → add your payment card.",
        },
        {
          title: "Check payment history",
          desc: "Profile → Payment History shows every payment made for your jobs.",
        },
      ],
    },
  ],

  staff: [
    {
      id: "permissions",
      title: "App Permissions",
      subtitle: "Allow these so you can work without problems",
      icon: ShieldCheck,
      color: "#38BDF8",
      permissions: PERMISSIONS_STAFF,
      tips: [
        "If you tapped “Don’t allow” by mistake, open your phone Settings → Apps → this app → Permissions and switch it on.",
        "You cannot sign in to a shift without Camera and Location.",
      ],
    },
    {
      id: "profile",
      title: "Complete Your Profile",
      subtitle: "Unlock jobs in 3 simple stages",
      icon: UserCheck,
      color: "#6590D9",
      steps: [
        {
          title: "1 · Personal Information",
          desc: "Profile → Personal Information. Fill in name, phone, email, address, state, country of birth, gender, date of birth, security licence number and visa type. Save.",
        },
        {
          title: "2 · Documents",
          desc: "Unlocks after Personal Information. Upload your ID and licence documents. You need 100 points: Passport 70, Driver Licence (front) 70, Security Licence 40, Medicare 25, Birth Certificate 25.",
        },
        {
          title: "3 · Verification Forms",
          desc: "Unlocks at 100 points. Complete the TFN declaration, Superannuation choice and Onboarding forms, sign them and save.",
        },
        {
          title: "Wait for activation",
          desc: "Once everything is complete and approved, locked sections open up and you can accept jobs.",
        },
      ],
      tips: [
        "Expired documents do not count towards your 100 points. Update them in Documents.",
        "Locked cards show a padlock — tap one to see exactly what is missing.",
      ],
    },
    {
      id: "forms",
      title: "Documents & Verification Forms",
      subtitle: "Upload, verify and sign",
      icon: FileCheck2,
      color: "#6AA957",
      steps: [
        {
          title: "Add a document",
          desc: "Documents → Add Document. Pick the document type, enter the number and expiry date, then attach a clear photo or file.",
        },
        {
          title: "Check the points",
          desc: "Your total points are shown in Documents. Add documents until you reach 100.",
        },
        {
          title: "Fill each form",
          desc: "Open Verification Forms, go through each tab, check your details carefully and draw your signature.",
        },
        {
          title: "Save & download",
          desc: "Saving generates a PDF copy of the form for your records.",
        },
      ],
      tips: ["Take photos in good light with all four corners visible."],
    },
    {
      id: "accept",
      title: "Accept a Job",
      subtitle: "Never miss a shift offer",
      icon: Briefcase,
      color: "#129082",
      steps: [
        {
          title: "Get the alert",
          desc: "A push notification arrives when a job matches you. You can also open the Jobs tab at any time.",
        },
        {
          title: "Read the details",
          desc: "Check the site, date, time, pay and instructions.",
        },
        {
          title: "Accept or Decline",
          desc: "Tap Accept to take the job (or Decline to pass). A celebration screen confirms it.",
        },
        {
          title: "Find it later",
          desc: "Accepted jobs appear under Accepted Jobs and in Job History.",
        },
      ],
      tips: ["Respond quickly — other staff may take the shift first."],
    },
    {
      id: "signin",
      title: "Sign In to a Shift",
      subtitle: "Selfie + location at the site",
      icon: LogIn,
      color: "#3B82F6",
      steps: [
        {
          title: "Open your accepted job",
          desc: "Go to Accepted Jobs and open today’s shift.",
        },
        {
          title: "Tap Sign In",
          desc: "Allow Camera and Location if asked.",
        },
        {
          title: "Take a selfie",
          desc: "Take a clear photo of your face. Wait for your location to be detected.",
        },
        {
          title: "Start shift",
          desc: "The Start button is enabled once both selfie and location are ready. Tap it to begin.",
        },
      ],
      tips: [
        "Sign in only when you are at the site.",
        "You can take a break after 5 hours of your shift: use the Break switch on the shift screen.",
      ],
    },
    {
      id: "reporting",
      title: "Reporting",
      subtitle: "Incidents and patrol reports",
      icon: FileWarning,
      color: "#F87171",
      steps: [
        {
          title: "Open your ongoing shift",
          desc: "Reports are created from the shift screen while you are signed in.",
        },
        {
          title: "Start a report",
          desc: "Tap Incident Report (or Foot Patrol) and fill in what happened — time, place, description.",
        },
        {
          title: "Add people, vehicles and witnesses",
          desc: "Add as many as needed. Email fields must be valid.",
        },
        {
          title: "Attach photos",
          desc: "Add up to 6 photos. Each is time-stamped automatically.",
        },
        {
          title: "Sign & submit",
          desc: "Draw your signature, then tap Submit. Your report goes to the office instantly.",
        },
      ],
      tips: ["Report as soon as possible while details are fresh."],
    },
    {
      id: "signout",
      title: "Sign Out",
      subtitle: "Finish your shift correctly",
      icon: LogOut,
      color: "#F59E0B",
      steps: [
        {
          title: "Open the ongoing shift",
          desc: "Scroll to the sign-out section at the bottom.",
        },
        {
          title: "Add notes",
          desc: "Write a short handover note (leave it empty if nothing to add).",
        },
        {
          title: "Confirm Sign Out",
          desc: "Tap Sign Out and confirm. Your hours are saved to your Timesheet.",
        },
      ],
      tips: ["End any active break before you sign out."],
    },
    {
      id: "pay",
      title: "Timesheet & Payslips",
      subtitle: "Check hours and pay",
      icon: Wallet,
      color: "#26C6DA",
      steps: [
        {
          title: "Timesheet",
          desc: "Profile → Timesheet shows hours worked for each shift.",
        },
        {
          title: "Payslip",
          desc: "Profile → Payslip lists your payslips once they are issued.",
        },
      ],
    },
  ],

  contractor: [
    {
      id: "permissions",
      title: "App Permissions",
      subtitle: "Allow these so you and your team can work",
      icon: ShieldCheck,
      color: "#38BDF8",
      permissions: PERMISSIONS_STAFF,
      tips: [
        "If you tapped “Don’t allow” by mistake, open your phone Settings → Apps → this app → Permissions and switch it on.",
      ],
    },
    {
      id: "profile",
      title: "Complete Your Profile",
      subtitle: "Set up your business account",
      icon: UserCheck,
      color: "#6590D9",
      steps: [
        {
          title: "1 · Personal Information",
          desc: "Profile → Personal Information. Add name, phone, email, address and city, then save to activate your account.",
        },
        {
          title: "2 · Documents",
          desc: "Upload the required documents for every state you are licensed to operate in.",
        },
        {
          title: "3 · My Rates",
          desc: "Unlocks after your state documents are uploaded. Set your rates for each service.",
        },
      ],
      tips: [
        "Expired documents must be updated to keep your profile active.",
        "Locked cards show a padlock — tap one to see what is missing.",
      ],
    },
    {
      id: "staff",
      title: "Staff Management",
      subtitle: "Add and manage your guards",
      icon: Users,
      color: "#F59E0B",
      steps: [
        {
          title: "Open Staff Management",
          desc: "Profile → Staff Management lists all of your staff members.",
        },
        {
          title: "Add a staff member",
          desc: "Fill in personal details, then tap Next to continue to their documents.",
        },
        {
          title: "Add and verify documents",
          desc: "Choose the document type, enter the number and expiry, attach the file and tap Verify, then Save Document.",
        },
        {
          title: "Edit or delete",
          desc: "Use the Edit and Delete buttons on a staff card to keep records up to date.",
        },
      ],
      tips: ["Only staff with valid, verified documents can be sent to jobs."],
    },
    {
      id: "accept",
      title: "Accept a Job",
      subtitle: "Assign the right guard",
      icon: Briefcase,
      color: "#129082",
      steps: [
        {
          title: "Get the alert",
          desc: "You receive a notification for new jobs. Open the Jobs tab to see all available jobs.",
        },
        {
          title: "Review the job",
          desc: "Check the site, time, number of guards and instructions.",
        },
        {
          title: "Accept and choose staff",
          desc: "Tap Accept, select the guard(s) from your team, then submit.",
        },
        {
          title: "Confirmed",
          desc: "The job moves to Accepted Jobs and your guard is notified.",
        },
      ],
    },
    {
      id: "signin",
      title: "Sign In to a Shift",
      subtitle: "Selfie + location at the site",
      icon: LogIn,
      color: "#3B82F6",
      steps: [
        {
          title: "Open the accepted job",
          desc: "Go to Accepted Jobs and open the shift.",
        },
        {
          title: "Tap Sign In",
          desc: "Allow Camera and Location if asked.",
        },
        {
          title: "Selfie and location",
          desc: "Take the selfie and wait for the location to be detected.",
        },
        {
          title: "Start shift",
          desc: "Tap Start once both are ready.",
        },
      ],
      tips: ["Breaks are available after 5 hours of the shift."],
    },
    {
      id: "reporting",
      title: "Reporting",
      subtitle: "Incident and patrol reports",
      icon: FileWarning,
      color: "#F87171",
      steps: [
        {
          title: "Open the ongoing shift",
          desc: "Reports are created from the shift screen while signed in.",
        },
        {
          title: "Fill in the report",
          desc: "Add the description, people, vehicles and witnesses.",
        },
        {
          title: "Photos and signature",
          desc: "Attach up to 6 photos and draw your signature.",
        },
        {
          title: "Submit",
          desc: "Tap Submit Incident. The office receives the report straight away.",
        },
      ],
    },
    {
      id: "signout",
      title: "Sign Out",
      subtitle: "Close the shift",
      icon: LogOut,
      color: "#F59E0B",
      steps: [
        {
          title: "Add notes",
          desc: "Write a short handover note on the shift screen.",
        },
        {
          title: "Confirm Sign Out",
          desc: "Tap Sign Out and confirm. Hours are saved to the Timesheet.",
        },
      ],
    },
    {
      id: "pay",
      title: "Timesheet & Rates",
      subtitle: "Hours and pricing",
      icon: DollarSign,
      color: "#26C6DA",
      steps: [
        {
          title: "Timesheet",
          desc: "Profile → Timesheet shows hours for every completed shift.",
        },
        {
          title: "My Rates",
          desc: "Profile → My Rates lets you review or update your rates.",
        },
      ],
    },
  ],
};

/* ───────────────────── Component ───────────────────── */

type Props = { navigation: any; route?: any };

export default function HowToUseScreen({ navigation, route }: Props) {
  const paramType = route?.params?.userType as string | undefined;
  const [userType, setUserType] = useState<UserType>(
    normalizeType(paramType) || "staff",
  );
  // Only one section expanded at a time — keeps the page short
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});

  useEffect(() => {
    if (normalizeType(paramType)) return;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem("user");
        const parsed = raw ? JSON.parse(raw) : null;
        const t = normalizeType(parsed?.user_type);
        if (t) setUserType(t);
      } catch {}
    })();
  }, [paramType]);

  const guides = useMemo(() => HOW_TO[userType], [userType]);
  const meta = ROLE_META[userType];

  const toggle = (id: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.8}
        >
          <ArrowLeft size={18} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>How to Use</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Hero — more compact */}
        <LinearGradient
          colors={[COLORS.heroBg2, COLORS.heroBg1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.6, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{meta.label}</Text>
          </View>
          <Text style={styles.heroTitle}>{meta.title}</Text>
          <Text style={styles.heroSubtitle}>{meta.subtitle}</Text>
        </LinearGradient>

        {/* Topic list header */}
        <View style={styles.sectionLabel}>
          <Text style={styles.sectionLabelText}>
            {guides.length} topics · tap to expand
          </Text>
        </View>

        {/* Collapsible guide cards */}
        {guides.map((g, index) => (
          <GuideCard
            key={g.id}
            guide={g}
            index={index}
            expanded={expandedId === g.id}
            onToggle={() => toggle(g.id)}
            onLayoutY={(y) => (offsets.current[g.id] = y)}
          />
        ))}

        <Text style={styles.footerText}>
          Still stuck? Open Profile → Support and our team will help you.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ───────────────────── Guide card (accordion) ───────────────────── */

function GuideCard({
  guide,
  index,
  expanded,
  onToggle,
  onLayoutY,
}: {
  guide: Guide;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onLayoutY: (y: number) => void;
}) {
  const Icon = guide.icon;
  const stepCount = guide.steps?.length ?? guide.permissions?.length ?? 0;

  return (
    <View
      style={[styles.card, expanded && styles.cardExpanded]}
      onLayout={(e) => onLayoutY(e.nativeEvent.layout.y)}
    >
      {/* Accent bar */}
      <View style={[styles.cardAccent, { backgroundColor: guide.color }]} />

      {/* Tappable header — always visible */}
      <TouchableOpacity
        onPress={onToggle}
        activeOpacity={0.75}
        style={styles.cardHeader}
      >
        <View style={[styles.iconBox, { backgroundColor: guide.color + "26" }]}>
          <Icon size={20} color={guide.color} />
        </View>

        <View style={styles.cardHeaderText}>
          <Text style={styles.cardKicker}>TOPIC {index + 1}</Text>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {guide.title}
          </Text>
          {!expanded && (
            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {guide.subtitle}
              {stepCount > 0 ? ` · ${stepCount} steps` : ""}
            </Text>
          )}
        </View>

        <View
          style={[
            styles.chevronBox,
            expanded && { backgroundColor: guide.color + "22" },
          ]}
        >
          {expanded ? (
            <ChevronDown size={18} color={guide.color} />
          ) : (
            <ChevronRight size={18} color={COLORS.textMuted} />
          )}
        </View>
      </TouchableOpacity>

      {/* Expanded body */}
      {expanded && (
        <View style={styles.cardBody}>
          {guide.subtitle ? (
            <Text style={styles.bodySubtitle}>{guide.subtitle}</Text>
          ) : null}

          {/* Permissions */}
          {guide.permissions && (
            <View style={styles.permList}>
              {guide.permissions.map((p) => {
                const PIcon = p.icon;
                return (
                  <View key={p.name} style={styles.permRow}>
                    <View
                      style={[
                        styles.permIcon,
                        { backgroundColor: guide.color + "1F" },
                      ]}
                    >
                      <PIcon size={16} color={guide.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.permName}>{p.name}</Text>
                      <Text style={styles.permWhy}>{p.why}</Text>
                      <Text style={styles.permWhen}>{p.when}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Steps timeline */}
          {guide.steps && (
            <View style={styles.stepList}>
              {guide.steps.map((s, i) => {
                const last = i === guide.steps!.length - 1;
                return (
                  <View key={s.title} style={styles.stepRow}>
                    <View style={styles.stepRail}>
                      <View
                        style={[
                          styles.stepDot,
                          { backgroundColor: guide.color },
                        ]}
                      >
                        <Text style={styles.stepDotText}>{i + 1}</Text>
                      </View>
                      {!last && (
                        <View
                          style={[
                            styles.stepLine,
                            { backgroundColor: guide.color + "40" },
                          ]}
                        />
                      )}
                    </View>
                    <View
                      style={[styles.stepBody, last && { paddingBottom: 0 }]}
                    >
                      <Text style={styles.stepTitle}>{s.title}</Text>
                      <Text style={styles.stepDesc}>{s.desc}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Tips */}
          {guide.tips && guide.tips.length > 0 && (
            <View style={styles.tipBox}>
              <View style={styles.tipHeader}>
                <Lightbulb size={15} color={COLORS.warning} />
                <Text style={styles.tipTitle}>Good to know</Text>
              </View>
              {guide.tips.map((t) => (
                <Text key={t} style={styles.tipText}>
                  • {t}
                </Text>
              ))}
            </View>
          )}

          {guide.note && (
            <View style={styles.noteBox}>
              <Info size={15} color={COLORS.primary} />
              <Text style={styles.noteText}>{guide.note}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function normalizeType(t?: string | null): UserType | null {
  const v = (t || "").toString().toLowerCase().trim();
  if (v === "customer" || v === "client") return "customer";
  if (v === "staff") return "staff";
  if (v === "contractor" || v === "resource_partner") return "contractor";
  return null;
}

/* ───────────────────── Styles ───────────────────── */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight || 0 : 0,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 35,
    height: 35,
    borderRadius: 17,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text },

  /* Hero — tighter */
  hero: {
    marginHorizontal: 16,
    marginTop: 4,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryGlow,
  },
  roleBadge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryGlow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    marginBottom: 10,
  },
  roleBadgeText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  heroTitle: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 15,
    marginTop: 6,
  },

  sectionLabel: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
  },
  sectionLabelText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
  },

  /* Card */
  card: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: "hidden",
  },
  cardExpanded: {
    borderColor: "rgba(255,255,255,0.12)",
  },
  cardAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2.5,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderText: { flex: 1, minWidth: 0 },
  cardKicker: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 1,
  },
  cardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    marginTop: 2,
  },
  chevronBox: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Expanded body */
  cardBody: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.cardBorder,
  },
  bodySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 12,
    marginBottom: 4,
  },

  /* Permissions */
  permList: { marginTop: 10, gap: 8 },
  permRow: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
  },
  permIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  permName: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  permWhy: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  permWhen: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 3,
  },

  /* Steps */
  stepList: { marginTop: 12 },
  stepRow: { flexDirection: "row" },
  stepRail: { width: 28, alignItems: "center" },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDotText: { color: "#04121A", fontSize: 11, fontWeight: "800" },
  stepLine: { flex: 1, width: 2, marginVertical: 3, borderRadius: 1 },
  stepBody: { flex: 1, paddingLeft: 10, paddingBottom: 14 },
  stepTitle: { color: COLORS.text, fontSize: 14.5, fontWeight: "700" },
  stepDesc: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 3,
  },

  /* Tips */
  tipBox: {
    marginTop: 12,
    backgroundColor: COLORS.warningBg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(245,166,35,0.22)",
  },
  tipHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 5,
  },
  tipTitle: { color: COLORS.warning, fontSize: 12.5, fontWeight: "800" },
  tipText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  noteBox: {
    marginTop: 10,
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.primaryGlow,
    borderRadius: 10,
    padding: 11,
  },
  noteText: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },

  footerText: {
    textAlign: "center",
    color: COLORS.textMuted,
    fontSize: 13,
    marginTop: 12,
    paddingHorizontal: 32,
    lineHeight: 19,
  },
});
