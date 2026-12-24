import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { clock, missing } from "@/core/rules";
import type { Act, Job, Stage, Step } from "@/core/types";
import { Button, Press } from "@/parts/button";
import { Icon } from "@/parts/icon";
import { Screen } from "@/parts/screen";
import { Sheet } from "@/parts/sheet";
import { color, type } from "@/parts/theme";
import { STATUS } from "@/parts/words";
import { buzz } from "@/platform/buzz";
import { usePhone, write } from "@/platform/day";

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), { jobs } = usePhone(), job = jobs.find((j) => j.id === id), [problem, setProblem] = useState<string>();
  if (!job) return <Screen title="No such sheet" back="Back to today"><Sheet><Text style={type.body}>This job isn’t on this phone. The office may have given it to someone else.</Text></Sheet></Screen>;
  const going = job.status === "in_progress", over = job.status === "completed" || job.status === "cancelled";
  const act: Do = (what) => { const reason = write(job.id, what); setProblem(reason); if (!reason) buzz("tick"); return !reason; };
  return (
    <Screen title={job.service} back="Back to today" right={<Text style={type.number}>{job.number}</Text>} action={over ? undefined : <>{problem && <Text accessibilityRole="alert" style={[type.strong, styles.problem]}>{problem}</Text>}<Action job={job} act={act} /></>}>
      <Sheet top="holes" inside={styles.block}>
        <View style={styles.row}><Text style={type.time}>{clock(job.starts)}</Text><Text style={[type.strong, styles.status]}>{STATUS[job.status]}</Text></View>
        <Text style={type.strong}>{job.customer.name}</Text>
        <Text style={type.body}>{job.address.street}, {job.address.city}</Text>
        <View style={styles.pair}>
          <Button tint="clear" compact style={styles.grow} icon={<Icon name="pin" size={22} />} onPress={() => void Linking.openURL(directions(job))}>Directions</Button>
          <Button tint="clear" compact style={styles.grow} icon={<Icon name="phone" size={22} />} onPress={() => void Linking.openURL(`tel:${job.customer.phone.replace(/\D/g, "")}`)}>Call</Button>
        </View>
        <Text style={[type.body, styles.quote]}>“{job.request}”</Text>
        {job.access && <Text style={type.body}><Text style={type.strong}>Getting in: </Text>{job.access}</Text>}
        {job.afterCancel && <Text style={[type.body, styles.after]}>The office had cancelled this job. It knows that you did the work.</Text>}
      </Sheet>
      <Steps job={job} active={going} act={act} />
      <Photos job={job} active={going} />
      <Notes job={job} active={!over} act={act} />
      {job.signature && <Sheet paper={job.signature.waiting ? color.yellow : color.white}><Text style={type.heading}>Signed</Text><Text style={type.body}>{job.signature.name}, {clock(job.signature.at)}</Text></Sheet>}
    </Screen>
  );
}

const directions = ({ address: { street, city } }: Job) => {
  const place = encodeURIComponent(`${street}, ${city}`);
  return Platform.select({ android: `geo:0,0?q=${place}`, ios: `maps:?q=${place}`, default: `https://www.google.com/maps/search/?api=1&query=${place}` });
};

type Do = (what: Act) => boolean;

/** The one thing to do next. */
function Action({ job, act }: { job: Job; act: Do }) {
  const left = missing(job);
  if (job.status === "scheduled") return <Button tall testID="main" onPress={() => act({ kind: "status", to: "on_the_way" })}>Start driving</Button>;
  if (job.status === "on_the_way") return <Button tall testID="main" onPress={() => act({ kind: "status", to: "in_progress" })}>I’m here</Button>;
  const [next] = left;
  if (next?.photo) return <Button tall testID="main" icon={<Icon name="camera" tint={color.white} />} onPress={() => router.push(`/job/${job.id}/camera?stage=${next.photo}`)}>{next.photo === "before" ? "Take the before photo" : "Take the after photo"}</Button>;
  if (next) return <View style={styles.next}><Text style={[type.small, styles.dark]}>{left.length} required {left.length === 1 ? "step" : "steps"} left. Next:</Text><Button tall testID="main" icon={<Icon name="check" tint={color.white} />} onPress={() => act({ kind: "step", step: next.id, done: true })}>{next.text}</Button></View>;
  return <Button tall testID="main" onPress={() => router.push(`/job/${job.id}/finish`)}>Get the signature</Button>;
}

function Steps({ job, active, act }: { job: Job; active: boolean; act: Do }) {
  const press = (step: Step) => {
    if (step.photo) { if (!step.done) router.push(`/job/${job.id}/camera?stage=${step.photo}`); return; }
    act({ kind: "step", step: step.id, done: !step.done });
  };
  return (
    <Sheet inside={styles.list}>
      <Text accessibilityRole="header" aria-level={2} style={[type.heading, styles.inset]}>Steps</Text>
      {!active && job.status !== "completed" && <Text style={[type.small, styles.inset]}>You can tick them once you’re there.</Text>}
      {job.steps.map((step) => (
        <Press key={step.id} disabled={!active} accessibilityRole="checkbox" aria-checked={step.done} aria-disabled={!active} accessibilityLabel={`${step.text}${step.required ? "" : ", optional"}`} onPress={() => press(step)} style={[styles.step, step.waiting && styles.yellow]}>
          <View style={[styles.box, step.done && styles.ticked]}>{step.done && <Icon name="check" size={22} tint={color.white} weight={3.200} />}</View>
          <Text style={[type.body, styles.grow]}>{step.text}{!step.required && <Text style={type.small}>  if there’s time</Text>}</Text>
          {step.photo && !step.done && <Icon name="camera" size={24} tint={color.inkSoft} />}
        </Press>
      ))}
    </Sheet>
  );
}

function Photos({ job, active }: { job: Job; active: boolean }) {
  const { photos } = usePhone(), mine = photos.filter((p) => p.job === job.id);
  const slot = (stage: Stage) => {
    const taken = mine.filter((p) => p.stage === stage), last = taken.at(-1), name = stage === "before" ? "Before" : "After", state = !last ? "" : last.problem ? "Not sent" : last.sent ? "At the office" : last.have ? `${Math.round((last.have / last.bytes) * 100)}% sent` : "On this phone";
    return (
      <View key={stage} style={styles.grow}>
        <Press disabled={!active} accessibilityRole="button" accessibilityLabel={`${name}: ${last ? `${taken.length === 1 ? "one photo" : `${taken.length} photos`}, ${state}. Take another` : "take the photo"}`} onPress={() => router.push(`/job/${job.id}/camera?stage=${stage}`)} style={[styles.photo, !last && styles.empty]}>
          {last ? <Image source={{ uri: last.uri }} style={styles.fill} contentFit="cover" accessibilityLabel={`${name} the work`} /> : <Icon name="camera" size={36} tint={color.inkSoft} />}
        </Press>
        <View style={[styles.caption, last && !last.sent && styles.yellow]}><Text style={type.strong}>{name}</Text><Text style={[type.small, styles.dark]}>{state || "None yet"}</Text></View>
      </View>
    );
  };
  return <Sheet inside={styles.pair}>{slot("before")}{slot("after")}</Sheet>;
}

function Notes({ job, active, act }: { job: Job; active: boolean; act: Do }) {
  const [text, setText] = useState("");
  const save = () => { if (text.trim() && act({ kind: "note", text })) setText(""); };
  return (
    <Sheet inside={styles.block}>
      <Text accessibilityRole="header" aria-level={2} style={type.heading}>Notes</Text>
      {job.notes.map((note) => <Text key={note.id} style={[type.body, styles.note, note.waiting && styles.yellow]}>{note.text}<Text style={[type.small, styles.dark]}>  {clock(note.at)}</Text></Text>)}
      {!job.notes.length && !active && <Text style={type.small}>None.</Text>}
      {active && (
        <>
          <TextInput accessibilityLabel="New note" value={text} onChangeText={setText} placeholder="What should the office know?" placeholderTextColor={color.inkSoft} multiline maxLength={1000} style={[type.body, styles.input]} />
          {text.trim() !== "" && <Button onPress={save}>Write it down</Button>}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: 10 },
  row: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  status: { paddingBottom: 12 },
  pair: { flexDirection: "row", gap: 12 },
  grow: { flex: 1 },
  quote: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12, marginTop: 4 },
  after: { backgroundColor: color.pink, marginHorizontal: -20, paddingHorizontal: 20, paddingVertical: 10 },
  next: { gap: 6 },
  problem: { color: color.pinkDark },
  dark: { color: color.ink },
  list: { paddingHorizontal: 0, paddingBottom: 8 },
  inset: { paddingHorizontal: 20, paddingBottom: 6 },
  step: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingHorizontal: 20, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, opacity: 1 },
  yellow: { backgroundColor: color.yellow },
  box: { width: 32, height: 32, borderRadius: 4, borderWidth: 2.500, borderColor: color.ink, alignItems: "center", justifyContent: "center" },
  ticked: { backgroundColor: color.ink },
  photo: { aspectRatio: 0.75, backgroundColor: color.line, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  empty: { borderWidth: 2, borderStyle: "dashed", borderColor: color.steelDark, backgroundColor: color.white },
  fill: { position: "absolute", inset: 0 },
  caption: { paddingVertical: 6, paddingHorizontal: 8, marginHorizontal: 0 },
  note: { paddingVertical: 8, paddingHorizontal: 20, marginHorizontal: -20 },
  input: { borderWidth: 2, borderColor: color.ink, borderRadius: 6, minHeight: 60, padding: 14, textAlignVertical: "top" },
});
