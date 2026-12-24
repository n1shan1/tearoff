import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef, type Ref, useImperativeHandle } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { Button } from "./button";
import { color, type } from "./theme";

export interface Shutter { take(): Promise<string | undefined> }

export function Viewfinder({ ref, onReady }: { ref: Ref<Shutter>; onReady: () => void }) {
  const [may, ask] = useCameraPermissions(), camera = useRef<CameraView>(null);
  useImperativeHandle(ref, () => ({ take: async () => (await camera.current?.takePictureAsync({ quality: 0.8 }))?.uri }), []);
  if (!may) return null;
  if (!may.granted) {
    return (
      <View style={styles.ask}>
        <Text style={[type.body, styles.light]}>Tearoff needs the camera for the before and after photos. It takes no picture by itself.</Text>
        <Button tint="white" onPress={() => void (may.canAskAgain ? ask() : Linking.openSettings())}>{may.canAskAgain ? "Allow the camera" : "Open the settings"}</Button>
      </View>
    );
  }
  return <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" ratio="4:3" onCameraReady={onReady} />;
}

const styles = StyleSheet.create({ ask: { flex: 1, justifyContent: "center", gap: 18, padding: 24 }, light: { color: color.white } });
