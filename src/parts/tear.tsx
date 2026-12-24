import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { Easing, interpolate, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import type { Job } from "@/core/types";
import { buzz } from "@/platform/buzz";
import { Sheet } from "./sheet";
import { Ink } from "./signature";
import { color, type } from "./theme";

const RIP = 620, REST = 180, GO = 520;

/**
 * The sheet comes off along the holes: first at the left, then it hangs from the right corner, then it goes.
 * Up, when the office can have it. Otherwise it turns into the yellow copy and drops into the tray.
 */
export function Tear({ job, sends, onDone }: { job: Job; sends: boolean; onDone: () => void }) {
  const edge = useSafeAreaInsets(), still = useReducedMotion(), rip = useSharedValue(0), go = useSharedValue(0), [height, setHeight] = useState(0);
  useEffect(() => {
    if (still) { onDone(); return; }
    rip.value = withTiming(1, { duration: RIP, easing: Easing.bezier(0.6, 0, 0.7, 1) });
    go.value = withDelay(RIP + REST, withTiming(1, { duration: GO, easing: Easing.bezier(0.5, 0, 0.75, 0.3) }));
    const ticks = Array.from({ length: 9 }, (_, i) => setTimeout(() => buzz("tick"), (RIP * i) / 9)), end = setTimeout(() => { buzz("done"); onDone(); }, RIP + REST + GO);
    return () => { ticks.forEach(clearTimeout); clearTimeout(end); };
  }, [still, rip, go, onDone]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(go.value, [0, 1], [0, (sends ? -1 : 1) * 900]) }, { rotate: `${interpolate(rip.value, [0, 1], [0, -5]) + go.value * (sends ? 9 : -4)}deg` }, { scale: interpolate(go.value, [0, 1], [1, sends ? 0.7 : 0.92]) }] }));
  const paper = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(rip.value, [0.5, 1], [color.white, sends ? color.white : color.yellow]) }));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Tearing off the sheet" style={[styles.all, { paddingTop: edge.top + 72 }]}>
      <Sheet top="holes" bottom="torn" inside={styles.stub}><Text style={type.number}>{job.number}</Text></Sheet>
      <Animated.View style={[styles.sheet, move]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        <Animated.View style={[styles.paper, paper, { minHeight: height || undefined }]}>
          <Text style={type.title}>{job.service}</Text>
          <Text style={type.body}>{job.customer.name}{"\n"}{job.address.street}</Text>
          {job.signature && <Ink path={job.signature.path} />}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, paddingHorizontal: 14, backgroundColor: color.steel, overflow: "hidden" },
  stub: { paddingBottom: 4, minHeight: 76 },
  sheet: { marginTop: -8, transformOrigin: "100% 0%" },
  paper: { padding: 20, paddingTop: 26, gap: 12 },
});
