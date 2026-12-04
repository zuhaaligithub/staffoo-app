import React from "react";
import { View, StyleProp, ViewStyle } from "react-native";
import {
  SafeAreaProvider,
  initialWindowMetrics,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

type Edge = "top" | "bottom";

type Props = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: Edge[];
};

function Inner({ children, style, edges = ["top", "bottom"] }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        { flex: 1 },
        style,
        {
          paddingTop: edges.includes("top") ? insets.top : 0,
          paddingBottom: edges.includes("bottom") ? insets.bottom : 0,
        },
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Use as the root inside <Modal>. A react-native <Modal> is a separate native
 * root on iOS, so SafeAreaView inside it can report 0 insets and the title /
 * close (X) button end up under the status bar. This gives the modal its own
 * SafeAreaProvider and applies the insets as padding.
 */
export default function SafeModalView(props: Props) {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={{ flex: 1 }}>
      <Inner {...props} />
    </SafeAreaProvider>
  );
}
