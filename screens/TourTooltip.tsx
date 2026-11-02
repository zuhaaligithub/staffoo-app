import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useCopilot } from "react-native-copilot";
import { tourStore } from "./tour";

/** Card colours – keep in sync with `arrowColor` on <CopilotProvider> */
export const TOUR_CARD_COLOR = "#FFFFFF";

const COLORS = {
  card: TOUR_CARD_COLOR,
  primary: "#129082",
  primaryDark: "#087F72",
  primarySoft: "rgba(18,144,130,0.12)",
  text: "#0A0F0E",
  textSecondary: "#5E6F6C",
  textMuted: "#9AA9A6",
  track: "#E3EAE8",
  border: "#E3EAE8",
};

export default function TourTooltip() {
  const {
    currentStep,
    isFirstStep,
    isLastStep,
    goToNext,
    goToPrev,
    stop,
    currentStepNumber,
    totalStepsNumber,
  } = useCopilot();

  const onSkip = () => {
    tourStore.finished = false; // skipping ends the whole tour
    stop();
  };

  const onNext = () => {
    if (isLastStep) {
      tourStore.finished = true;
      stop();
    } else {
      goToNext();
    }
  };

  const total = Math.max(totalStepsNumber || 0, 1);
  const current = Math.min(Math.max(currentStepNumber || 1, 1), total);

  return (
    <View style={styles.box}>
      {/* teal accent line on top */}
      <View style={styles.accent} />

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.counterPill}>
            <Text style={styles.counter}>
              STEP {current} OF {total}
            </Text>
          </View>

          <View style={styles.dots}>
            {Array.from({ length: total }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i < current && styles.dotDone,
                  i === current - 1 && styles.dotActive,
                ]}
              />
            ))}
          </View>
        </View>

        <Text style={styles.text}>{currentStep?.text}</Text>

        <View style={styles.row}>
          <TouchableOpacity onPress={onSkip} hitSlop={10}>
            <Text style={styles.skip}>Skip tour</Text>
          </TouchableOpacity>

          <View style={styles.right}>
            {!isFirstStep && (
              <TouchableOpacity
                style={styles.ghostBtn}
                onPress={() => goToPrev()}
                activeOpacity={0.8}
              >
                <Text style={styles.ghostText}>Back</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.nextBtn}
              onPress={onNext}
              activeOpacity={0.85}
            >
              <Text style={styles.nextText}>
                {isLastStep ? "Finish" : "Next"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: "100%",
    backgroundColor: COLORS.card,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 16,
  },
  accent: { height: 4, backgroundColor: COLORS.primary },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  counterPill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  counter: {
    color: COLORS.primaryDark,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  dots: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.track,
  },
  dotDone: { backgroundColor: "rgba(18,144,130,0.45)" },
  dotActive: { width: 16, backgroundColor: COLORS.primary },
  text: {
    color: COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  skip: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  right: { flexDirection: "row", alignItems: "center", gap: 8 },
  ghostBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#F8FAFC",
  },
  ghostText: {
    color: COLORS.textSecondary,
    fontWeight: "700",
    fontSize: 13,
  },
  nextBtn: {
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  nextText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});
