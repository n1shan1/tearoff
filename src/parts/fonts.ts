import { useFonts } from "expo-font";

export const useType = () => useFonts({
  "Sofia-500": require("@expo-google-fonts/sofia-sans/500Medium/SofiaSans_500Medium.ttf"),
  "Sofia-700": require("@expo-google-fonts/sofia-sans/700Bold/SofiaSans_700Bold.ttf"),
  "Sofia-800": require("@expo-google-fonts/sofia-sans/800ExtraBold/SofiaSans_800ExtraBold.ttf"),
  "SofiaTall-700": require("@expo-google-fonts/sofia-sans-extra-condensed/700Bold/SofiaSansExtraCondensed_700Bold.ttf"),
  "SofiaTall-800": require("@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold/SofiaSansExtraCondensed_800ExtraBold.ttf"),
})[0];
