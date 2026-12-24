import { router } from "expo-router";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, LinearTransition } from "react-native-reanimated";
import { clock, dayName } from "@/core/rules";
import type { Job } from "@/core/types";
import { Button, Press } from "@/parts/button";
import { Icon } from "@/parts/icon";
import { Screen } from "@/parts/screen";
import { Sheet } from "@/parts/sheet";
import { color, type } from "@/parts/theme";
import { Tray } from "@/parts/tray";
import { STATUS } from "@/parts/words";
import { usePhone } from "@/platform/day";

const over = (job: Job) => job.status === "completed" || job.status === "cancelled";
const open = (job: Job) => router.push(`/job/${job.id}`);

export default function Today() {
  const { jobs } = usePhone(), left = jobs.filter((j) => !over(j)), next = left.find((j) => j.status !== "scheduled") ?? left[0];
  return (
    <Screen title={jobs[0] ? dayName(jobs[0].starts) : "Today"}>
      <Tray />
      {!jobs.length && <Sheet><Text style={type.body}>No jobs yet. They arrive as soon as the office answers.</Text></Sheet>}
      {jobs.length > 0 && !next && <Sheet top="torn"><Text style={type.title}>That was the day.</Text><Text style={type.body}>Every sheet is off the pad.</Text></Sheet>}
      {jobs.map((job) => (
        <Animated.View key={job.id} layout={LinearTransition.duration(260)} entering={FadeIn.duration(200)}>
          {job === next ? <Next job={job} /> : over(job) ? <Stub job={job} /> : <Later job={job} />}
        </Animated.View>
      ))}
    </Screen>
  );
}

const Next = memo(function Next({ job }: { job: Job }) {
  return (
    <Sheet top="holes" inside={styles.next}>
      <Press accessibilityRole="link" onPress={() => open(job)} style={styles.nextBody}>
        <View style={styles.between}><Text style={type.number}>{job.number}</Text><Text style={type.strong}>{STATUS[job.status]}</Text></View>
        <Text style={type.time}>{clock(job.starts)}</Text>
        <Text style={type.heading}>{job.service}</Text>
        <Text style={type.body}>{job.customer.name}{"\n"}{job.address.street}</Text>
      </Press>
      <Button tall testID="main" onPress={() => open(job)}>{job.status === "scheduled" ? "Open this sheet" : "Back to this job"}</Button>
    </Sheet>
  );
});

const Later = memo(function Later({ job }: { job: Job }) {
  return (
    <Press accessibilityRole="link" onPress={() => open(job)}>
      <Sheet inside={styles.later}>
        <Text numberOfLines={1} style={[type.heading, styles.laterTime]}>{clock(job.starts)}</Text>
        <View style={styles.grow}><Text style={type.strong}>{job.service}</Text><Text style={type.small}>{job.address.street}</Text></View>
        <Icon name="next" size={22} tint={color.inkSoft} />
      </Sheet>
    </Press>
  );
});

/** What stays on the pad when a sheet is torn off. */
const Stub = memo(function Stub({ job }: { job: Job }) {
  const waiting = job.signature?.waiting, cancelled = job.status === "cancelled";
  return (
    <Press accessibilityRole="link" onPress={() => open(job)}>
      <Sheet paper={cancelled ? color.pink : waiting ? color.yellow : color.white} top="holes" bottom="torn" inside={styles.stub}>
        <Text style={type.number}>{job.number}</Text>
        <View style={styles.grow}>
          <Text style={[type.strong, cancelled && styles.struck]}>{job.service}</Text>
          <Text style={[type.small, styles.dark]}>{cancelled ? "Cancelled by the office" : waiting ? "Signed, still on this phone" : `Signed at ${clock(job.signature!.at)}`}</Text>
        </View>
      </Sheet>
    </Press>
  );
});

const styles = StyleSheet.create({
  next: { gap: 16 },
  nextBody: { gap: 4 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  later: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, minHeight: 72 },
  laterTime: { width: 100 },
  grow: { flex: 1 },
  stub: { flexDirection: "row", alignItems: "center", columnGap: 16, paddingBottom: 10 },
  struck: { textDecorationLine: "line-through" },
  dark: { color: color.ink },
});
