import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { color, type } from "./theme";

const TINTS = { ink: [color.ink, color.white], white: [color.white, color.ink], clear: ["transparent", color.ink], pink: [color.pinkDark, color.white] } as const;

/** At least 56 points high, because people press it with gloves on. */
export function Button({ children, icon, tint = "ink", tall, compact, style, ...rest }: Omit<PressableProps, "children" | "style"> & { children: ReactNode; icon?: ReactNode; tint?: keyof typeof TINTS; tall?: boolean; compact?: boolean; style?: StyleProp<ViewStyle> }) {
  const [paper, ink] = TINTS[tint];
  return (
    <Press accessibilityRole="button" {...rest} style={[styles.button, tall && styles.tall, compact && styles.compact, { backgroundColor: paper }, tint === "clear" && styles.outline, style]}>
      {icon}
      <Text style={[type.button, compact && styles.less, { color: ink }, styles.text]}>{children}</Text>
    </Press>
  );
}

/** Anything that can be pressed. It gives way a little under the finger. */
export function Press({ style, children, ...rest }: Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [down, setDown] = useState(false);
  return <Pressable {...rest} onPressIn={(e) => { setDown(true); rest.onPressIn?.(e); }} onPressOut={(e) => { setDown(false); rest.onPressOut?.(e); }} style={[rest.disabled && styles.off, style, down && styles.down]}>{children}</Pressable>;
}

const styles = StyleSheet.create({
  button: { minHeight: 56, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  tall: { minHeight: 68 },
  compact: { paddingHorizontal: 6, gap: 6 },
  less: { fontSize: 18, lineHeight: 24 },
  outline: { borderWidth: 2, borderColor: color.ink },
  text: { textAlign: "center", flexShrink: 1 },
  down: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  off: { opacity: 0.5 },
});
