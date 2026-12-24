import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeOutUp, LinearTransition } from "react-native-reanimated";
import type { Copy } from "@/core/phone";
import { clock } from "@/core/rules";
import { Button } from "@/parts/button";
import { Icon } from "@/parts/icon";
import { Screen } from "@/parts/screen";
import { Sheet } from "@/parts/sheet";
import { SignalSwitch } from "@/parts/signal-switch";
import { color, type } from "@/parts/theme";
import { copies, heardAt, said, unsent } from "@/parts/words";
import { office, phone, practice, sync, usePhone, usePractice, useSignal } from "@/platform/day";
import { signOut, startOver } from "@/platform/setup";

/** Everything the phone hasn't got rid of yet, in the order it was written. */
export default function Copies() {
  const state = usePhone(), signal = useSignal(), n = unsent(state), off = usePractice() === false || signal.reach === "no";
  const photos = state.photos.filter((p) => !p.sent && !state.copies.some((c) => c.action.kind === "photo" && c.action.photo === p.id)), aside = state.copies.filter((c) => c.state === "aside"), here = state.copies.filter((c) => c.state !== "aside");
  const title = (id: string) => { const job = state.office.find((j) => j.id === id); return job ? `${job.number}, ${job.service}` : ""; };
  const row = (copy: Copy) => {
    const job = state.office.find((j) => j.id === copy.action.job), bad = copy.state === "refused";
    return (
      <Animated.View key={copy.action.id} layout={LinearTransition.duration(200)} exiting={FadeOutUp.duration(220)}>
        <Sheet paper={copy.state === "waiting" ? color.yellow : color.pink} inside={styles.copy}>
          <Text style={type.strong}>{said(copy.action, job)}</Text>
          <Text style={[type.small, styles.dark]}>{clock(copy.action.at)}, {title(copy.action.job)}</Text>
          {bad && <><Text style={type.body}>The office couldn’t save it: {copy.problem}</Text><View style={styles.pair}><Button style={styles.grow} onPress={() => { phone.retry(copy.action.id); void sync.wake(); }}>Send again</Button><Button tint="clear" style={styles.grow} onPress={() => phone.drop(copy.action.id)}>Delete it</Button></View></>}
        </Sheet>
      </Animated.View>
    );
  };
  return (
    <Screen title="Copies" back="Back to today">
      <Sheet inside={styles.block}>
        <View style={styles.line}><Icon name={off ? "noSignal" : "signal"} size={34} /><Text accessibilityLiveRegion="polite" style={[type.heading, styles.grow]}>{n ? `${copies(n)} to send` : "Nothing to send"}</Text></View>
        <Text style={type.body}>{off ? "There is no signal. Go on working: the copies stay here, and go out in this order when it’s back." : n ? "Sending now, one after the other." : heardAt(state.heard)}</Text>
        {n > 0 && !signal.busy && practice.signal !== false && <Button tint="clear" onPress={() => void sync.wake()}>Try now</Button>}
      </Sheet>
      {here.map(row)}
      {photos.map((p) => (
        <Sheet key={p.id} paper={p.problem ? color.pink : color.yellow} inside={styles.copy}>
          <Text style={type.strong}>Photo {p.stage} the work, {Math.max(1, Math.round(p.bytes / 1024))} KB</Text>
          <Text style={[type.small, styles.dark]}>{title(p.job)}</Text>
          {p.problem ? <Text style={type.body}>{p.problem}</Text> : <View accessibilityRole="progressbar" accessibilityLabel="Sent" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((p.have / p.bytes) * 100)} style={styles.bar}><View style={[styles.sent, { transform: [{ scaleX: p.have / p.bytes }] }]} /></View>}
        </Sheet>
      ))}
      {aside.length > 0 && <><Text style={[type.strong, styles.gap]}>Kept here on purpose, after a cancellation</Text>{aside.map(row)}</>}
      {practice.signal !== undefined && <Practice />}
      <SignOut left={n + aside.length} />
    </Screen>
  );
}

function Practice() {
  const on = usePractice(), { office: jobs } = usePhone(), next = jobs.find((j) => j.status !== "completed" && j.status !== "cancelled");
  return (
    <Sheet inside={styles.block} style={styles.gap}>
      <Text accessibilityRole="header" aria-level={2} style={type.heading}>Practice day</Text>
      <SignalSwitch on={on !== false} onChange={(value) => practice.set(value)} />
      <Text style={type.body}>{on === false ? "Do some work now, then switch it on again." : "Switch it off, and work as if you were in a cellar."}</Text>
      {office && next && (
        <>
          <Text style={type.body}>Play the office, and change sheet {next.number}:</Text>
          <View style={styles.pair}>
            <Button tint="clear" style={styles.grow} onPress={() => office!.move(next.id, new Date(Date.parse(next.starts) + 90 * 60_000).toISOString())}>Move it</Button>
            <Button tint="clear" style={styles.grow} onPress={() => office!.cancel(next.id, "The customer called. It can wait until spring.")}>Cancel it</Button>
          </View>
          <Button tint="clear" onPress={() => { router.dismissTo("/today"); void startOver(); }}>Start the day over</Button>
        </>
      )}
    </Sheet>
  );
}

const leave = () => { router.dismissTo("/today"); return signOut(); };

function SignOut({ left }: { left: number }) {
  const [sure, setSure] = useState(false);
  if (!sure || !left) return <Button tint="clear" style={styles.gap} onPress={() => (left ? setSure(true) : void leave())}>Sign out</Button>;
  return (
    <Sheet paper={color.pink} inside={styles.block}>
      <Text style={type.strong}>{copies(left)} would be deleted.</Text>
      <Text style={type.body}>The office doesn’t have {left === 1 ? "it" : "them"}. Wait for a signal if you can.</Text>
      <Button tint="ink" onPress={() => setSure(false)}>Stay signed in</Button>
      <Button tint="clear" onPress={() => void leave()}>Delete and sign out</Button>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
  pair: { flexDirection: "row", gap: 10 },
  copy: { gap: 2, paddingVertical: 12 },
  dark: { color: color.ink },
  gap: { marginTop: 12 },
  bar: { height: 8, backgroundColor: "rgba(20, 27, 86, 0.18)", marginTop: 8, overflow: "hidden" },
  sent: { height: 8, backgroundColor: color.ink, transformOrigin: "0% 50%" },
});
