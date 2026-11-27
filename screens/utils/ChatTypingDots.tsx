import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

type ChatTypingDotsProps = {
  color?: string;
  fontSize?: number;
  label?: string;
};

// "typing •••" with three softly pulsing dots
export default function ChatTypingDots({
  color = "#A6BE4E",
  fontSize = 12,
  label = "typing",
}: ChatTypingDotsProps) {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.25))).current;

  useEffect(() => {
    const loops = dots.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 180),
          Animated.timing(v, {
            toValue: 1,
            duration: 360,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0.25,
            duration: 360,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay((2 - i) * 180),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);

  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color, fontSize }]}>{label}</Text>
      <View style={styles.dots}>
        {dots.map((v, i) => (
          <Animated.View
            key={i}
            style={[styles.dot, { backgroundColor: color, opacity: v }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  label: { fontWeight: "700" },
  dots: { flexDirection: "row", alignItems: "center", marginLeft: 5 },
  dot: { width: 5, height: 5, borderRadius: 3, marginRight: 3 },
});
