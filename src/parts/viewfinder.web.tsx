import { useEffect, useImperativeHandle, type Ref } from "react";
import type { Shutter } from "./viewfinder";

/** Nobody has a roof at hand in a browser. The page shows a sample roof instead, and the shutter takes that. */
export function Viewfinder({ ref, onReady }: { ref: Ref<Shutter>; onReady: () => void }) {
  useImperativeHandle(ref, () => ({ take: async () => undefined }), []);
  useEffect(onReady, [onReady]);
  return null;
}
