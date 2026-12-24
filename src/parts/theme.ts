import { Platform, type TextStyle } from "react-native";

/** The steel of a form holder, and the three papers of a work-order pad. The papers mean something, so nothing else uses them. */
export const color = {
  steel: "#c7ced3", steelDark: "#98a3aa", steelLine: "#aab4ba",
  /** White: the office has it. */
  white: "#ffffff",
  /** Yellow: it's still only on this phone. */
  yellow: "#ffe04a", yellowDark: "#8a6a00",
  /** Pink: the office changed something. */
  pink: "#ffa9ba", pinkDark: "#8c1034",
  ink: "#141b56", inkSoft: "#4a5180", line: "#d9dde8",
  /** The printed number of a sheet. */
  red: "#c0142f",
} as const;

const web = Platform.OS === "web";
const plain = (weight: 500 | 700 | 800): TextStyle => (web ? { fontFamily: "Sofia Sans, sans-serif", fontWeight: weight } : { fontFamily: `Sofia-${weight}` });
const tall = (weight: 700 | 800): TextStyle => (web ? { fontFamily: "Sofia Sans Extra Condensed, sans-serif", fontWeight: weight } : { fontFamily: `SofiaTall-${weight}` });

/** Sizes for reading at arm's length in the sun. */
export const type = {
  time: { ...tall(800), fontSize: 76, lineHeight: 72, color: color.ink, letterSpacing: -1 },
  title: { ...tall(800), fontSize: 46, lineHeight: 46, color: color.ink, letterSpacing: -0.4 },
  heading: { ...tall(800), fontSize: 32, lineHeight: 34, color: color.ink },
  number: { ...tall(700), fontSize: 26, lineHeight: 28, color: color.red, letterSpacing: 1.4 },
  body: { ...plain(500), fontSize: 19, lineHeight: 26, color: color.ink },
  strong: { ...plain(800), fontSize: 19, lineHeight: 26, color: color.ink },
  small: { ...plain(500), fontSize: 16, lineHeight: 22, color: color.inkSoft },
  button: { ...plain(800), fontSize: 21, lineHeight: 26 },
} satisfies Record<string, TextStyle>;
