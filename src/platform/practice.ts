import { atWork } from "../core/day.ts";
import type { Office } from "../core/office.ts";
import type { Wire } from "../core/sync.ts";

/** A practice day: the office runs on this device, and the signal is a switch. */
export class Practice {
  /** Undefined when a real office is connected. Then the phone's own signal counts. */
  signal: boolean | undefined;
  #listeners = new Set<() => void>();
  #save: (signal: boolean) => void;
  constructor(signal: boolean | undefined, save: (signal: boolean) => void = () => {}) { this.signal = signal; this.#save = save; }
  subscribe = (tell: () => void) => { this.#listeners.add(tell); return () => void this.#listeners.delete(tell); };
  set(signal: boolean) { this.signal = signal; this.#save(signal); this.#listeners.forEach((tell) => tell()); }
}

/** The line to an office on the same device. It takes a moment, as a real one would, and it can break in the middle. */
export const nearWire = (office: Office, practice: Practice, slow = 260): Wire => async (ask) => {
  const pause = () => new Promise((done) => setTimeout(done, slow / 2));
  if (!practice.signal) throw new Error("No signal");
  await pause();
  if (!practice.signal) throw new Error("No signal");
  const reply = office.handle(ask);
  await pause();
  if (!practice.signal) throw new Error("No signal");
  return reply;
};

/** The clock of a practice day. It starts at 7:40 and runs twelve times as fast, so a job takes about as long as a job, and nobody signs at midnight. */
export class PracticeClock {
  #load: () => string | null | undefined;
  #save: (began: string) => void;
  constructor(load: () => string | null | undefined, save: (began: string) => void) { this.#load = load; this.#save = save; }
  restart = () => { const began = new Date().toISOString(); this.#save(began); return began; };
  now = () => {
    const began = this.#load() ?? this.restart(), start = Date.parse(atWork(began, 7, 40)), end = Date.parse(atWork(began, 17, 30));
    return new Date(Math.min(end, start + (Date.now() - Date.parse(began)) * 12)).toISOString();
  };
}
