import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { clock, missing } from "@/core/rules";
import { Button } from "@/parts/button";
import { Screen } from "@/parts/screen";
import { Sheet } from "@/parts/sheet";
import { SignaturePad } from "@/parts/signature";
import { Tear } from "@/parts/tear";
import { color, type } from "@/parts/theme";
import { usePhone, usePractice, useSignal, write } from "@/platform/day";

export default function Finish() {
  const { id } = useLocalSearchParams<{ id: string }>(), { jobs } = usePhone(), job = jobs.find((j) => j.id === id), signal = useSignal(), practice = usePractice();
  const [name, setName] = useState(job?.customer.name ?? ""), [path, setPath] = useState(""), [problem, setProblem] = useState<string>(), [torn, setTorn] = useState<"no" | "tearing" | "off">("no"), [sends, setSends] = useState(true);
  const off = useCallback(() => setTorn("off"), []);
  if (!job || (torn === "no" && (missing(job).length > 0 || job.status !== "in_progress"))) return <Screen title="Not yet" back="Back"><Sheet><Text style={type.body}>{job?.status === "completed" ? "This sheet is already off the pad." : "Some required steps are still open. Finish them, then the customer can sign."}</Text></Sheet></Screen>;
  if (torn === "tearing") return <Tear job={job} sends={sends} onDone={off} />;
  if (torn === "off") {
    const next = jobs.find((j) => j.status !== "completed" && j.status !== "cancelled"), here = job.signature?.waiting;
    return (
      <Screen title="Done" action={<Button tall testID="main" onPress={() => router.dismissTo(next ? `/job/${next.id}` : "/today")}>{next ? `Next: ${clock(next.starts)}, ${next.address.street}` : "Back to today"}</Button>}>
        <Animated.View entering={FadeInDown.duration(260)}>
          <Sheet paper={here ? color.yellow : color.white} top="torn" inside={styles.block}>
            <Text style={type.number}>{job.number}</Text>
            <Text accessibilityLiveRegion="polite" style={type.title}>{here ? "Off the pad, and safe on this phone." : "Off the pad, and at the office."}</Text>
            <Text style={type.body}>{here ? "It goes out by itself when the signal is back. You can drive on." : "The office sees it now."}</Text>
          </Sheet>
        </Animated.View>
        <Button tint="clear" onPress={() => router.dismissTo("/today")}>Back to today</Button>
      </Screen>
    );
  }
  const tear = () => {
    const way = practice !== false && signal.reach === "yes", reason = !path ? "The customer hasn’t signed yet." : write(id, { kind: "finish", name, path });
    if (reason) return setProblem(reason);
    setSends(way);
    setTorn("tearing");
  };
  const done = job.steps.filter((s) => s.done && !s.photo), first = name.trim().split(" ")[0] || "The customer";
  // The field for the signature stays out of the scrolling part. In there, Android takes the finger away for scrolling.
  const sign = (
    <>
      <Sheet inside={styles.pad}>
        <Text style={type.strong}>{first} signs that this work is done.</Text>
        <SignaturePad path={path} onChange={(p) => { setPath(p); setProblem(undefined); }} />
      </Sheet>
      {problem && <Text accessibilityRole="alert" style={[type.strong, styles.problem]}>{problem}</Text>}
      <Button tall testID="main" onPress={tear}>Tear off the sheet</Button>
    </>
  );
  return (
    <Screen title="Signature" back="Back to the job" right={<Text style={type.number}>{job.number}</Text>} action={sign}>
      <Sheet top="holes" inside={styles.block}>
        <Text style={type.title}>{job.service}</Text>
        <View>
          <Text style={type.small}>Who signs?</Text>
          <TextInput accessibilityLabel="Name of the person who signs" value={name} onChangeText={setName} maxLength={80} autoComplete="off" style={[type.body, styles.name]} />
        </View>
        <View>{done.map((s) => <Text key={s.id} style={type.body}>{s.text}</Text>)}<Text style={type.body}>{job.photos.length} photos, before and after</Text></View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  pad: { paddingBottom: 0, paddingTop: 14, gap: 8 },
  problem: { color: color.pinkDark },
  name: { borderWidth: 2, borderColor: color.ink, borderRadius: 6, minHeight: 56, paddingHorizontal: 14, marginTop: 4 },
});
