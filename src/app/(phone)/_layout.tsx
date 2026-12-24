import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { useType } from "@/parts/fonts";
import { Pink } from "@/parts/pink";
import { color } from "@/parts/theme";
import { SignIn } from "@/parts/sign-in";
import { Title } from "@/parts/title";
import { usePhone } from "@/platform/day";
import { keepGoing } from "@/platform/setup";

void SplashScreen.preventAutoHideAsync();

/** The phone. In a browser it is as high as the window, and never wider than a large phone. */
export default function PhoneLayout() {
  const ready = useType(), { technician } = usePhone();
  useEffect(keepGoing, []);
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
  return (
    <View role="main" aria-label="Tearoff on the phone" style={styles.phone}>
      <Title />
      <StatusBar style="dark" />
      {technician ? (
        <>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.steel }, animation: "slide_from_right" }}>
            <Stack.Screen name="job/[id]/camera" options={{ animation: "fade", contentStyle: { backgroundColor: "#000" } }} />
            <Stack.Screen name="copies" options={{ animation: "slide_from_bottom" }} />
          </Stack>
          <Pink />
        </>
      ) : <SignIn />}
    </View>
  );
}

const styles = StyleSheet.create({ phone: Platform.select<ViewStyle>({ web: { height: "100dvh" as never, width: "100%", maxWidth: 560, alignSelf: "center", overflow: "hidden" }, default: { flex: 1 } }) });
