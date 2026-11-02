import React from "react";
import { View, Image, StyleSheet, StatusBar } from "react-native";
import BrandLoader from "./BrandLoader";

const LOGO = require("../assets/staffoo.png");

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <StatusBar backgroundColor="#050807" barStyle="dark-content" />
      <Image source={LOGO} style={styles.logo} resizeMode="contain" />
      <BrandLoader size={56} style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#050807",
  },
  logo: {
    width: 260,
    height: 260,
  },
  loader: {
    marginTop: 24,
  },
});
