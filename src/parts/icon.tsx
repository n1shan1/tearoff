import Svg, { Path } from "react-native-svg";
import { color } from "./theme";

const PATHS = {
  back: "M15 5l-7 7 7 7", check: "M5 12.500l5 5L19.500 7", phone: "M7 3.500h3l1.500 4-2 1.500a11 11 0 005.500 5.500l1.500-2 4 1.500v3a2 2 0 01-2.200 2A16.500 16.500 0 015 5.700 2 2 0 017 3.500z",
  pin: "M12 21s-7-6.200-7-11.500a7 7 0 0114 0C19 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z",
  camera: "M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z",
  signal: "M4 18.500v-3M9.300 18.500v-6.500M14.700 18.500V8.500M20 18.500V5", noSignal: "M4 18.500v-3M9.300 18.500v-6.500M15 7l6 6M21 7l-6 6", next: "M9 5l7 7-7 7", erase: "M7 7l10 10M17 7L7 17",
} as const;

export const Icon = ({ name, size = 26, tint = color.ink, weight = 2.4 }: { name: keyof typeof PATHS; size?: number; tint?: string; weight?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}><Path d={PATHS[name]} /></Svg>
);
