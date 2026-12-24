import { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PEOPLE } from "@/core/day";
import { usePractice } from "@/platform/day";
import { signIn } from "@/platform/setup";
import { Press } from "./button";
import { Icon } from "./icon";
import { Sheet } from "./sheet";
import { color, type } from "./theme";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "erase"];

/** Four digits on large keys. It needs a signal once. After that the day is on the phone. */
export function SignIn() {
  const edge = useSafeAreaInsets(), typed = useRef(""), [pin, setPin] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string>(), practice = usePractice();
  const press = async (key: string) => {
    if (busy) return;
    const show = (digits: string) => setPin((typed.current = digits)); // Quick fingers are faster than the screen.
    const next = key === "erase" ? typed.current.slice(0, -1) : (typed.current + key).slice(0, 4);
    show(next); setProblem(undefined);
    if (key === "erase" || next.length < 4) return;
    setBusy(true);
    const wrong = await signIn(next);
    setBusy(false);
    if (wrong) { setProblem(wrong); show(""); }
  };
  return (
    <View style={[styles.all, { paddingTop: edge.top + 20, paddingBottom: edge.bottom + 16 }]}>
      <Sheet top="holes" bottom="torn" inside={styles.sheet}>
        <Text accessibilityRole="header" aria-level={1} style={type.title}>Pick up your day</Text>
        <Text style={type.body}>Five jobs, their addresses and what the customers said. Once they are on the phone, you don’t need a signal.</Text>
        <View accessible accessibilityRole="image" accessibilityLabel={`${pin.length} of 4 digits`} style={styles.dots}>{[0, 1, 2, 3].map((i) => <View key={i} style={[styles.dot, i < pin.length && styles.full]} />)}</View>
        <Text accessibilityLiveRegion="polite" style={[type.small, styles.say, problem !== undefined && styles.wrong]}>{problem ?? (busy ? "Asking the office…" : practice === undefined ? "Your four-digit PIN" : `For this practice day the PIN is ${PEOPLE[0].pin}.`)}</Text>
      </Sheet>
      <View style={styles.keys}>
        {KEYS.map((key) => key ? (
          <Press key={key} accessibilityRole="button" accessibilityLabel={key === "erase" ? "Erase the last digit" : key} onPress={() => void press(key)} style={[styles.key, key === "erase" && styles.quiet]}>
            {key === "erase" ? <Icon name="back" size={30} /> : <Text style={styles.digit}>{key}</Text>}
          </Press>
        ) : <View key="gap" style={[styles.key, styles.quiet]} />)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: color.steel, paddingHorizontal: 14, justifyContent: "space-between", gap: 14 },
  sheet: { gap: 12 },
  dots: { flexDirection: "row", gap: 14, marginTop: 8 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2.500, borderColor: color.ink },
  full: { backgroundColor: color.ink },
  say: { minHeight: 44 },
  wrong: { color: color.pinkDark },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  key: { flexBasis: "30%", flexGrow: 1, height: 68, backgroundColor: color.white, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  quiet: { backgroundColor: "transparent" },
  digit: { ...type.title, fontSize: 40, lineHeight: 44 },
});
