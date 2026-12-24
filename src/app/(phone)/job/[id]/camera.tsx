import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Stage } from "@/core/types";
import { Button, Press } from "@/parts/button";
import { Icon } from "@/parts/icon";
import { color, type } from "@/parts/theme";
import { Viewfinder, type Shutter } from "@/parts/viewfinder";
import { buzz } from "@/platform/buzz";
import { usePhone, usePractice, write } from "@/platform/day";
import { keepPhoto, samplePhoto } from "@/platform/setup";

const SAMPLE = { before: require("../../../../../assets/sample/before.jpg"), after: require("../../../../../assets/sample/after.jpg") };
/** The film for the website uses the sample roof. The emulator has no roof to show. */
const FILM = process.env.EXPO_PUBLIC_SAMPLES === "1";
const leave = (id: string) => (router.canGoBack() ? router.back() : router.replace(`/job/${id}`));

export default function Camera() {
  const { id, stage: asked } = useLocalSearchParams<{ id: string; stage: Stage }>(), stage: Stage = asked === "after" ? "after" : "before";
  const edge = useSafeAreaInsets(), { photos } = usePhone(), samples = usePractice() !== undefined || FILM, web = Platform.OS === "web";
  const shutter = useRef<Shutter>(null), [ready, setReady] = useState(false), [sample, setSample] = useState(web || FILM), [shot, setShot] = useState<string>(), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string>(), [ghost, setGhost] = useState(true);
  const before = stage === "after" ? photos.findLast((p) => p.job === id && p.stage === "before") : undefined;
  const onReady = useCallback(() => setReady(true), []);

  const guard = async (work: () => Promise<void>) => { setBusy(true); setProblem(undefined); try { await work(); } catch { setProblem("That didn’t work. Try once more."); } finally { setBusy(false); } };
  const take = () => guard(async () => { const uri = sample ? await samplePhoto(SAMPLE[stage]) : await shutter.current?.take(); if (!uri) throw new Error("No photo"); buzz("tick"); setShot(uri); });
  const keep = () => guard(async () => {
    const photo = await keepPhoto(shot!), reason = write(id, { kind: "photo", photo: photo.id, stage, bytes: photo.bytes }, { uri: photo.uri });
    if (reason) return setProblem(reason);
    buzz("done");
    leave(id);
  });

  return (
    <View style={[styles.all, { paddingTop: edge.top + 6, paddingBottom: edge.bottom + 16 }]}>
      <StatusBar style="light" />
      <View style={styles.head}>
        <Press accessibilityRole="button" accessibilityLabel="Back to the job" onPress={() => leave(id)} style={styles.back}><Icon name="back" tint={color.white} /></Press>
        <Text accessibilityRole="header" aria-level={1} style={[type.heading, styles.light]}>{stage === "before" ? "Before" : "After"}</Text>
      </View>
      <View style={styles.view}>
        {shot ? <Image source={{ uri: shot }} style={styles.fill} contentFit="cover" accessibilityLabel={`The ${stage} photo you just took`} /> : sample ? <Image source={SAMPLE[stage]} style={styles.fill} contentFit="cover" accessibilityLabel="A sample roof" /> : <Viewfinder ref={shutter} onReady={onReady} />}
        {!shot && before && ghost && <Image source={{ uri: before.uri }} style={[styles.fill, styles.ghost]} contentFit="cover" accessibilityLabel="The before photo, to line up" />}
        {!shot && sample && <Text style={[type.small, styles.tag]}>Sample roof</Text>}
      </View>
      <Text accessibilityLiveRegion="polite" style={[type.small, styles.light, styles.hint]}>{problem ?? (shot ? "Can you see what the job is about?" : before ? "Line it up with the before photo." : "Show the whole damage, and something for scale.")}</Text>
      {shot ? (
        <View style={styles.pair}>
          <Button tint="clear" style={styles.again} disabled={busy} onPress={() => setShot(undefined)}><Text style={styles.light}>Again</Text></Button>
          <Button tint="white" testID="main" style={styles.grow} disabled={busy} onPress={() => void keep()}>{busy ? "Saving…" : "Keep this photo"}</Button>
        </View>
      ) : (
        <View style={styles.controls}>
          <View style={styles.side}>{before && <Press accessibilityRole="switch" aria-checked={ghost} onPress={() => setGhost(!ghost)} style={styles.small}><Text style={[type.small, styles.light, styles.under]}>{ghost ? "Hide before" : "Show before"}</Text></Press>}</View>
          <Press accessibilityRole="button" accessibilityLabel="Take the photo" testID="main" disabled={busy || (!sample && !ready)} onPress={() => void take()} style={styles.shutter}>{busy ? <ActivityIndicator color={color.ink} /> : <View style={styles.inner} />}</Press>
          <View style={styles.side}>{samples && !web && <Press accessibilityRole="switch" aria-checked={sample} onPress={() => setSample(!sample)} style={styles.small}><Text style={[type.small, styles.light, styles.under]}>{sample ? "Use the camera" : "Sample roof"}</Text></Press>}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: "#000", paddingHorizontal: 12, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  back: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  light: { color: color.white },
  view: { flex: 1, backgroundColor: "#181a22", overflow: "hidden" },
  fill: { position: "absolute", inset: 0 },
  ghost: { opacity: 0.45 },
  tag: { position: "absolute", right: 0, bottom: 0, backgroundColor: color.yellow, color: color.ink, paddingHorizontal: 10, paddingVertical: 4 },
  hint: { textAlign: "center", minHeight: 24 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 88 },
  side: { flex: 1, alignItems: "center" },
  small: { minHeight: 48, justifyContent: "center", paddingHorizontal: 8 },
  under: { textDecorationLine: "underline" },
  shutter: { width: 84, height: 84, borderRadius: 42, backgroundColor: color.white, alignItems: "center", justifyContent: "center" },
  inner: { width: 70, height: 70, borderRadius: 35, borderWidth: 3, borderColor: "#000" },
  pair: { flexDirection: "row", gap: 12, minHeight: 88, alignItems: "center" },
  again: { borderColor: color.white },
  grow: { flex: 1 },
});
