import type { LocalPhoto, Phone } from "./phone.ts";
import type { Ask, Reply } from "./office.ts";
import type { Answer, Job } from "./types.ts";

/** Carries one question to the office. Fails when there is no way through. */
export type Wire = (ask: Ask) => Promise<Reply>;
export type ReadPhoto = (photo: LocalPhoto, from: number, length: number) => Promise<Uint8Array>;
export interface Signal {
  /** Whether the last question got an answer. */
  reach: "unknown" | "yes" | "no";
  busy: boolean;
  /** The office doesn't accept this phone any more. The copies stay until someone signs in. */
  signedOut: boolean;
  uploading?: { photo: string; share: number };
}

const PIECE = 128 * 1024, SOON = 1000, LATEST = 60_000;

/** Sends the yellow copies, one after the other, whenever there is a way through. */
export class Sync {
  signal: Signal = { reach: "unknown", busy: false, signedOut: false };
  token?: string;
  #phone: Phone;
  #wire: Wire;
  #read: ReadPhoto;
  #again = false;
  #failed = 0;
  #timer?: ReturnType<typeof setTimeout>;
  #listeners = new Set<() => void>();

  constructor(phone: Phone, wire: Wire, read: ReadPhoto) { this.#phone = phone; this.#wire = wire; this.#read = read; }
  subscribe = (tell: () => void) => { this.#listeners.add(tell); return () => void this.#listeners.delete(tell); };
  #set(change: Partial<Signal>) { this.signal = { ...this.signal, ...change }; this.#listeners.forEach((tell) => tell()); }

  async signIn(pin: string): Promise<{ token: string } | { error: string }> {
    try {
      const { status, body } = await this.#wire({ method: "POST", path: "/sign-in", body: { pin } });
      if (status !== 200) return { error: (body as { error?: string })?.error ?? "The office didn’t accept that." };
      const { token, technician } = body as { token: string; technician: { id: string; name: string } };
      this.token = token;
      this.#phone.signIn(technician);
      this.#set({ signedOut: false, reach: "yes" });
      await this.kick();
      return { token };
    } catch { this.#set({ reach: "no" }); return { error: "The office can’t be reached. Signing in needs a signal once. After that, it doesn’t." }; }
  }

  /** Call it as often as you like: after a change, when the signal returns, when the app opens. */
  kick = async (): Promise<void> => {
    if (!this.token || this.signal.signedOut) return;
    if (this.signal.busy) { this.#again = true; return; }
    clearTimeout(this.#timer);
    this.#set({ busy: true });
    try {
      do { this.#again = false; await this.#round(); } while (this.#again);
      this.#failed = 0;
      this.#set({ busy: false, reach: "yes", uploading: undefined });
    } catch (error) {
      if (error instanceof SignedOut) return this.#set({ busy: false, signedOut: true, uploading: undefined });
      this.#set({ busy: false, reach: "no", uploading: undefined });
      // Waits longer after each failure, and not in step with the other phones that lost the same mast.
      const wait = Math.min(LATEST, SOON * 2 ** this.#failed++);
      this.#timer = setTimeout(this.kick, wait * (0.5 + Math.random() / 2));
    }
  };
  stop() { clearTimeout(this.#timer); }
  /** For "try now", and for a signal that is back: the long wait is over. */
  wake = () => { this.#failed = 0; return this.kick(); };

  /** The phone itself says that there is no way through. No need to try first. */
  lost = () => this.#set({ reach: "no" });

  async #ask(ask: Omit<Ask, "token">) {
    const reply = await this.#wire({ ...ask, token: this.token });
    if (reply.status === 401) throw new SignedOut();
    if (reply.status >= 500 || reply.status === 429) throw new Error(`The office answered ${reply.status}`);
    return reply;
  }

  async #round() {
    const { body } = await this.#ask({ method: "GET", path: "/day" }), day = body as { jobs: Job[]; at: string };
    this.#phone.receive(day.jobs, day.at);
    this.#set({ reach: "yes" });
    const stuck = new Set<string>(); // A copy the office refuses holds up its own job, and no other.
    for (;;) {
      this.#phone.state.copies.forEach((c) => { if (c.state === "refused") stuck.add(c.action.job); });
      const next = this.#phone.state.copies.find((c) => c.state === "waiting" && !stuck.has(c.action.job));
      if (!next) break;
      const { status, body: answer } = await this.#ask({ method: "POST", path: "/actions", body: next.action });
      this.#phone.settle(next.action.id, status === 200 ? (answer as Answer) : { outcome: "refused", reason: (answer as { error?: string }).error ?? "The office couldn’t read this." });
    }
    for (const { id } of this.#phone.state.photos.filter((p) => !p.sent && !p.problem)) await this.#upload(id);
  }

  async #upload(id: string) {
    const find = () => this.#phone.state.photos.find((p) => p.id === id), photo = find();
    if (!photo || this.#phone.state.copies.some((c) => c.action.kind === "photo" && c.action.photo === id)) return; // The office doesn't know about it yet.
    const start = await this.#ask({ method: "GET", path: `/photos/${id}` }); // The office knows best how much it got.
    if (start.status === 404) return this.#phone.uploaded(id, 0, "The office doesn’t have the job for this photo.");
    let { have } = start.body as { have: number };
    this.#phone.uploaded(id, have);
    while (have < photo.bytes) {
      this.#set({ uploading: { photo: id, share: have / photo.bytes } });
      const bytes = await this.#read(photo, have, Math.min(PIECE, photo.bytes - have));
      const { status, body } = await this.#ask({ method: "PUT", path: `/photos/${id}?from=${have}`, bytes });
      const reply = body as { have: number; error?: string };
      if (status !== 200 && status !== 409) return this.#phone.uploaded(id, have, reply.error ?? "The office couldn’t save this photo.");
      if (status === 200 && reply.have <= have) throw new Error("The upload doesn’t move");
      have = reply.have;
      this.#phone.uploaded(id, have);
    }
    this.#set({ uploading: undefined });
  }
}
class SignedOut extends Error {}
