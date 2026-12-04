import React from "react";
import { View, StyleSheet, StyleProp, ViewStyle } from "react-native";
import LinearGradient from "react-native-linear-gradient";

type Props = {
  colors: string[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/**
 * Drop-in replacement for <LinearGradient> when it has children.
 * On iOS, padding / border / gap / radius on a LinearGradient that contains
 * children is laid out wrongly (content clipped or missing). Here the styled
 * box is a plain View and the gradient is only a background layer.
 */
export default function GradientBox({
  colors,
  start = { x: 0, y: 0 },
  end = { x: 1, y: 1 },
  style,
  children,
}: Props) {
  return (
    <View style={[style, styles.clip]}>
      <LinearGradient
        pointerEvents="none"
        colors={colors}
        start={start}
        end={end}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
});
