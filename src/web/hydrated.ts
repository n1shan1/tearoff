import { useSyncExternalStore } from "react";

/** False in the built page and in the first moment, true as soon as the browser has taken over. */
export const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false);
