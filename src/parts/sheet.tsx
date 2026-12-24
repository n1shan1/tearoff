import { useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { color } from "./theme";

const TOOTH = 9, EDGE = 11, STRIP = 30;

/** The edge that is left when a sheet is torn along its holes. The same width always tears the same way. */
export function tornPath(width: number, height = EDGE) {
  let x = 0, i = 0, d = `M0 ${height}V${height * 0.4}`;
  while (x < width) { x = Math.min(width, x + TOOTH); i++; d += `L${x.toFixed(1)} ${(height * (0.08 + 0.72 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1))).toFixed(1)}`; }
  return `${d}V${height}Z`;
}

/** A sheet of paper. `holes`: still on the pad. `torn`: taken off, along the top or the bottom. */
export function Sheet({ paper = color.white, top = "flat", bottom = "flat", style, inside, children }: { paper?: string; top?: "holes" | "torn" | "flat"; bottom?: "torn" | "flat"; style?: StyleProp<ViewStyle>; inside?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [width, setWidth] = useState(0);
  return (
    <View style={style} onLayout={(e) => { const now = Math.round(e.nativeEvent.layout.width); if (now) setWidth(now); }}>
      {top === "torn" && <Svg width={width} height={EDGE} style={styles.edge} aria-hidden>{width > 0 && <Path d={tornPath(width)} fill={paper} />}</Svg>}
      <View style={[{ backgroundColor: paper }, styles.body, inside, top === "holes" && styles.punched]}>
        {top === "holes" && <Holes width={width} />}
        {children}
      </View>
      {bottom === "torn" && <Svg width={width} height={EDGE} style={[styles.edge, styles.under]} aria-hidden>{width > 0 && <Path d={tornPath(width)} fill={paper} />}</Svg>}
    </View>
  );
}

/** Two holes for the rings of the holder, and the row of small ones to tear along. */
export function Holes({ width }: { width: number }) {
  const small = Math.max(0, Math.floor((width - 12) / 10));
  return (
    <Svg width={width} height={STRIP} style={styles.holes} aria-hidden>
      {[width / 2 - 48, width / 2 + 48].map((x) => <Circle key={x} cx={x} cy={11} r={6.500} fill={color.steel} />)}
      {Array.from({ length: small }, (_, i) => <Circle key={i} cx={(width - (small - 1) * 10) / 2 + i * 10} cy={STRIP - 3} r={1.300} fill={color.steelDark} />)}
    </Svg>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20 },
  edge: { marginBottom: -1 },
  under: { marginBottom: 0, marginTop: -1, transform: [{ rotate: "180deg" }] },
  punched: { paddingTop: STRIP + 14 },
  holes: { position: "absolute", left: 0, top: 0 },
});
