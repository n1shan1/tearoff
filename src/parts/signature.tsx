import { useRef, useState } from "react";
import { StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Press } from "./button";
import { color, type } from "./theme";

/** The signature is kept in this size, whatever the phone. */
export const WIDE = 320, HIGH = 130;
const MARK = `M132 38L188 98M190 40L130 96`;

export const Ink = ({ path, height = HIGH }: { path: string; height?: number }) => <Svg width="100%" height={height} viewBox={`0 0 ${WIDE} ${HIGH}`} fill="none" stroke={color.ink} strokeWidth={3.200} strokeLinecap="round" strokeLinejoin="round" aria-hidden><Path d={path} /></Svg>;

export function SignaturePad({ path, onChange }: { path: string; onChange: (path: string) => void }) {
  const [width, setWidth] = useState(WIDE), drawn = useRef(path);
  const point = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => `${Math.min(WIDE, Math.max(0, (x / width) * WIDE)).toFixed(1)} ${Math.min(HIGH, Math.max(0, (y / width) * WIDE)).toFixed(1)}`;
  const add = (piece: string) => { if (drawn.current.length < 39_000) onChange((drawn.current += piece)); };
  const set = (next: string) => onChange((drawn.current = next));
  return (
    <View>
      <View
        accessible accessibilityRole="image" accessibilityLabel={path ? "Signature field, signed" : "Signature field, empty"} style={[styles.field, { height: (width * HIGH) / WIDE }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => { add(`M${point(e)}`); return true; }} onResponderMove={(e) => add(`L${point(e)}`)}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}><Ink path={path} height={(width * HIGH) / WIDE} /></View>
        <View pointerEvents="none" style={styles.line} />
      </View>
      <View style={styles.row}>
        {path ? <Press accessibilityRole="button" onPress={() => set("")} style={styles.small}><Text style={[type.small, styles.under]}>Clear</Text></Press> : <Press accessibilityRole="button" onPress={() => set(MARK)} style={styles.small}><Text style={[type.small, styles.under]}>Can’t write? Put an X</Text></Press>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderWidth: 2, borderColor: color.ink, borderRadius: 6, backgroundColor: color.white, ...({ touchAction: "none", cursor: "crosshair", userSelect: "none" } as object) },
  line: { position: "absolute", left: 20, right: 20, bottom: "20%", borderBottomWidth: 1.500, borderBottomColor: color.steelDark },
  row: { flexDirection: "row", justifyContent: "flex-end" },
  small: { minHeight: 48, justifyContent: "center", paddingLeft: 16 },
  under: { textDecorationLine: "underline", color: color.ink },
});
