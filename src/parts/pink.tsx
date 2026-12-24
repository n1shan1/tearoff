import { useEffect, type ReactNode } from "react";
import { AccessibilityInfo, Modal, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { clock } from "@/core/rules";
import type { Notice } from "@/core/phone";
import type { Job } from "@/core/types";
import { phone, sync, usePhone } from "@/platform/day";
import { buzz } from "@/platform/buzz";
import { Button } from "./button";
import { Sheet } from "./sheet";
import { color, type } from "./theme";
import { copies } from "./words";

/** The pink sheet: the office changed a job. It stays on top until the technician has seen it, because it can change what to do next. */
export function Pink() {
  const { notices, office, copies: all } = usePhone();
  const notice = notices[0], job = notice && office.find((j) => j.id === notice.job), held = notice ? all.filter((c) => c.action.job === notice.job && c.state === "stopped").length : 0;
  const title = notice?.kind === "cancelled" ? "The office cancelled this job" : "The office moved this job";
  useEffect(() => { if (notice) { buzz("warn"); AccessibilityInfo.announceForAccessibility(title); } }, [notice, title]);
  if (!notice || !job) return null;
  return (
    <Modal aria-label={title} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={() => { if (!held) phone.dismiss(notice.id); }}>
      <Whole><Paper notice={notice} job={job} held={held} title={title} /></Whole>
    </Modal>
  );
}

/** The dialog is a window of its own and covers the system bars, so their sizes are measured again inside it. */
const Whole = ({ children }: { children: ReactNode }) => (Platform.OS === "web" ? children : <SafeAreaProvider initialMetrics={initialWindowMetrics}>{children}</SafeAreaProvider>);

function Paper({ notice, job, held, title }: { notice: Notice; job: Job; held: number; title: string }) {
  const edge = useSafeAreaInsets();
  return (
    <View style={styles.shade}>
      <ScrollView style={[styles.scroll, { marginTop: edge.top }]}>
        <Sheet paper={color.pink} top="torn" inside={[styles.sheet, { paddingBottom: edge.bottom + 18 }]}>
          <View style={styles.line}><Text style={[type.number, styles.dark]}>{job.number}</Text><Text style={[type.small, styles.at]}>at {clock(notice.at)}</Text></View>
          <Text accessibilityRole="header" aria-level={2} style={type.title}>{title}</Text>
          <Text style={type.strong}>{job.service}, {job.address.street}</Text>
          {notice.kind === "moved" && <View style={styles.times}>{notice.from && <Text style={[type.heading, styles.old]}>{clock(notice.from)}</Text>}<Text style={type.time}>{clock(notice.to)}</Text></View>}
          {notice.reason ? <Text style={type.body}>“{notice.reason}”</Text> : null}
          {held > 0 ? (
            <>
              <Text style={type.body}>You had already written {copies(held)} for it. They are safe on this phone, and the office doesn’t have them.</Text>
              <Button tint="ink" tall onPress={() => { phone.sendAnyway(job.id); void sync.wake(); }}>Tell the office I did the work</Button>
              <Button tint="clear" onPress={() => phone.keepHere(job.id)}>Keep them here, unsent</Button>
            </>
          ) : <Button tint="ink" tall onPress={() => phone.dismiss(notice.id)}>I’ve seen it</Button>}
        </Sheet>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20, 27, 86, 0.55)" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  sheet: { gap: 12 },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  at: { color: color.ink },
  dark: { color: color.pinkDark },
  times: { flexDirection: "row", alignItems: "baseline", gap: 14 },
  old: { textDecorationLine: "line-through" },
});
