/**
 * Staffoo design system – single source of truth for brand tokens.
 * Brand: teal #087F72 + lime #A6BE4E on a near-black, teal-tinted dark base.
 * Screens keep their own COLORS keys; those values now map to these tokens.
 */
import { useWindowDimensions, Platform } from "react-native";

export const BRAND = {
  teal: "#087F72",
  tealDeep: "#066258",
  tealBright: "#3FB9A9", // teal tint for text/icons on dark (AA contrast)
  lime: "#A6BE4E",
  limeDeep: "#8CA23C",
} as const;

export const palette = {
  background: "#050807",
  surface: "#0A0F0E",
  card: "#0F1514",
  cardRaised: "#141C1B",
  border: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.16)",
  borderAccent: "rgba(8,127,114,0.55)",

  text: "#FFFFFF",
  textSecondary: "#C4D0CE",
  textMuted: "#8A9A97",

  primary: BRAND.teal,
  primaryDark: BRAND.tealDeep,
  primaryBright: BRAND.tealBright,
  primaryGlow: "rgba(8,127,114,0.28)",
  primarySoft: "rgba(8,127,114,0.14)",
  accent: BRAND.lime,
  accentSoft: "rgba(166,190,78,0.14)",
  onAccent: "#0A0F0E", // text on lime

  success: "#34C88A",
  warning: "#F5A623",
  danger: "#F87171",
  info: BRAND.tealBright,
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const type = {
  display: { fontSize: 32, fontWeight: "800" as const, letterSpacing: -0.6 },
  title: { fontSize: 24, fontWeight: "800" as const, letterSpacing: -0.3 },
  heading: { fontSize: 18, fontWeight: "700" as const },
  body: { fontSize: 15, fontWeight: "400" as const, lineHeight: 22 },
  label: { fontSize: 13, fontWeight: "600" as const },
  caption: { fontSize: 12, fontWeight: "500" as const },
};

export const shadow = {
  card: Platform.select({
    ios: { shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 6 },
    default: {},
  }),
  glow: Platform.select({
    ios: { shadowColor: BRAND.teal, shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 8 },
    default: {},
  }),
};

/** Breakpoints: phone < 600, tablet 600–1023, desktop/large tablet ≥ 1024 */
export const breakpoints = { tablet: 600, desktop: 1024 } as const;

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isDesktop = width >= breakpoints.desktop;
  return {
    width,
    height,
    isTablet,
    isDesktop,
    columns: isDesktop ? 3 : isTablet ? 2 : 1,
    /** Centered content column so forms/cards never stretch edge-to-edge on wide screens */
    contentMaxWidth: isDesktop ? 1040 : isTablet ? 720 : undefined,
    gutter: isDesktop ? 32 : isTablet ? 24 : 16,
  };
}
