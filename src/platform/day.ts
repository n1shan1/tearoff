import { useSyncExternalStore } from "react";
import { office, phone, practice, sync } from "./setup";

export { office, phone, practice, sync };

export const usePhone = () => useSyncExternalStore(phone.subscribe, () => phone.state, () => phone.state);
export const useSignal = () => useSyncExternalStore(sync.subscribe, () => sync.signal, () => sync.signal);
export const usePractice = () => useSyncExternalStore(practice.subscribe, () => practice.signal, () => practice.signal);

/** Writes something down, and tries to send it at once. Gives back the reason when it can't. */
export function write(...[job, act, photo]: Parameters<typeof phone.write>) {
  let reason: string | undefined;
  try { reason = phone.write(job, act, photo); } catch { return "This phone has no space left, so nothing was saved. Delete something, and try again."; }
  if (!reason) void sync.kick();
  return reason;
}
