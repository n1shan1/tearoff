import type { Change, Disk } from "./disk.ts";
import { apply, refusal } from "./rules.ts";
import type { Action, Answer, Job, Technician } from "./types.ts";

/** Photos arrive in pieces, so a lost connection costs one piece and not the whole photo. */
export interface Pieces { have(id: string): number; add(id: string, from: number, bytes: Uint8Array): void; read(id: string): Uint8Array<ArrayBuffer> | undefined; clear(): void }
export interface Reply { status: number; body: unknown }
export interface Ask { method: string; path: string; body?: unknown; bytes?: Uint8Array; token?: string }

const PIECE = 512 * 1024;
const text = (value: unknown, most: number): value is string => typeof value === "string" && value.length > 0 && value.length <= most;

/** Turns what arrived into an action, or into nothing if it isn't one. */
export function readAction(raw: unknown): Action | undefined {
  if (typeof raw !== "object" || !raw) return;
  const a = raw as Record<string, unknown>;
  if (!text(a.id, 64) || !text(a.job, 64) || !text(a.at, 30) || Number.isNaN(Date.parse(a.at)) || !Number.isInteger(a.saw)) return;
  const base = { id: a.id, job: a.job, at: new Date(a.at).toISOString(), saw: a.saw as number, ...(a.anyway === true && { anyway: true }) };
  if (a.kind === "status" && (a.to === "on_the_way" || a.to === "in_progress")) return { ...base, kind: "status", to: a.to };
  if (a.kind === "step" && text(a.step, 64) && typeof a.done === "boolean") return { ...base, kind: "step", step: a.step, done: a.done };
  if (a.kind === "note" && text(a.text, 2000)) return { ...base, kind: "note", text: a.text };
  if (a.kind === "photo" && text(a.photo, 64) && /^[\w-]+$/.test(a.photo) && (a.stage === "before" || a.stage === "after") && Number.isInteger(a.bytes)) return { ...base, kind: "photo", photo: a.photo, stage: a.stage, bytes: a.bytes as number };
  if (a.kind === "finish" && text(a.name, 80) && text(a.path, 40_000) && /^[ML\d .-]+$/.test(a.path)) return { ...base, kind: "finish", name: a.name, path: a.path };
}

/** The office: it has the last word on every job. The same code runs in the server, in the web demo and in the app's practice day. */
export class Office {
  #disk: Disk;
  #pieces: Pieces;
  #now: () => string;
  #makeDay: (now: string) => Job[];
  #newToken: () => string;
  #listeners = new Set<() => void>();
  #wrongPins: number[] = [];
  readonly people: readonly (Technician & { pin: string })[];

  constructor(o: { disk: Disk; pieces: Pieces; makeDay: (now: string) => Job[]; people: readonly (Technician & { pin: string })[]; newToken: () => string; now?: () => string }) {
    this.#disk = o.disk; this.#pieces = o.pieces; this.#makeDay = o.makeDay; this.#newToken = o.newToken; this.people = o.people;
    this.#now = o.now ?? (() => new Date().toISOString());
    if (!this.jobs().length) this.reset();
  }
  jobs() { return this.#disk.all<Job>("job").sort((a, b) => a.starts.localeCompare(b.starts)); }
  now() { return this.#now(); }
  photo(id: string) { const known = this.#known(id); return known && this.#pieces.have(id) === known.bytes ? this.#pieces.read(id) : undefined; }
  /** The photos that have arrived completely. */
  complete() { return this.jobs().flatMap((j) => j.photos).filter((p) => this.#pieces.have(p.id) === p.bytes).map((p) => p.id); }
  #known(id: string) { return this.jobs().flatMap((j) => j.photos).find((p) => p.id === id); }

  onChange(tell: () => void) { this.#listeners.add(tell); return () => void this.#listeners.delete(tell); }
  #save(changes: Change[]) { this.#disk.commit(changes); this.#listeners.forEach((tell) => tell()); }

  /** A fresh day. The practice office does this on request, and the server when it starts empty. */
  reset() {
    this.#pieces.clear();
    this.#save([
      ...["job", "handled"].flatMap((table) => this.#disk.all<{ id: string }>(table).map(({ id }): Change => ({ table, id, gone: true }))),
      ...this.#makeDay(this.#now()).map((job): Change => ({ table: "job", id: job.id, body: job })),
    ]);
  }

  take(action: Action): Answer {
    const job = this.#disk.get<Job>("job", action.job);
    if (!job) return { outcome: "refused", reason: "The office doesn’t have this job." };
    if (this.#disk.get("handled", action.id)) return { outcome: "done", job }; // It came before, and the reply got lost.
    if (job.status === "cancelled" && !action.anyway) return { outcome: "stopped", job };
    const reason = refusal(job, action);
    if (reason) return { outcome: "refused", job, reason };
    const next = apply(job, action);
    this.#save([{ table: "job", id: job.id, body: next }, { table: "handled", id: action.id, body: { id: action.id, job: job.id, at: this.#now() } }]);
    return { outcome: "done", job: next };
  }

  #open(id: string): Job {
    const job = this.#disk.get<Job>("job", id);
    if (!job) throw new Error("There is no such job.");
    if (job.status === "completed" || job.status === "cancelled") throw new Error(`This job is already ${job.status === "completed" ? "finished" : "cancelled"}.`);
    return job;
  }
  move(id: string, starts: string) {
    const job = this.#open(id), at = new Date(starts);
    if (Number.isNaN(at.getTime())) throw new Error("That isn’t a time.");
    if (at.toISOString() === job.starts) return;
    this.#save([{ table: "job", id, body: { ...job, starts: at.toISOString(), version: job.version + 1, change: { kind: "moved", at: this.#now(), from: job.starts } } satisfies Job }]);
  }
  cancel(id: string, reason: string) {
    const job = this.#open(id);
    this.#save([{ table: "job", id, body: { ...job, status: "cancelled", version: job.version + 1, change: { kind: "cancelled", at: this.#now(), reason: reason.trim().slice(0, 200) } } satisfies Job }]);
  }

  signIn(pin: unknown): Reply {
    const now = Date.parse(this.#now());
    this.#wrongPins = this.#wrongPins.filter((at) => now - at < 60_000);
    if (this.#wrongPins.length >= 5) return { status: 429, body: { error: "Too many wrong PINs. Wait a minute." } };
    const found = this.people.find((p) => p.pin === pin);
    if (!found) { this.#wrongPins.push(now); return { status: 401, body: { error: "That PIN isn’t right." } }; }
    const token = this.#newToken(), technician: Technician = { id: found.id, name: found.name };
    this.#disk.commit([{ table: "session", id: token, body: technician }]);
    return { status: 200, body: { token, technician } };
  }

  /** What the phone can ask for. The server puts HTTP around this, and the web demo sends the same questions between two frames. */
  handle({ method, path, body, bytes, token }: Ask): Reply {
    if (method === "POST" && path === "/sign-in") return this.signIn((body as { pin?: unknown } | undefined)?.pin);
    if (!token || !this.#disk.get("session", token)) return { status: 401, body: { error: "Sign in again." } };
    if (method === "GET" && path === "/day") return { status: 200, body: { jobs: this.jobs(), at: this.#now() } };
    if (method === "POST" && path === "/actions") {
      const action = readAction(body);
      return action ? { status: 200, body: this.take(action) } : { status: 400, body: { error: "This isn’t an action." } };
    }
    const [, id, from] = /^\/photos\/([\w-]+)(?:\?from=(\d+))?$/.exec(path) ?? [], photo = id && this.#known(id);
    if (!photo) return { status: 404, body: { error: "The office doesn’t know this." } };
    const have = this.#pieces.have(id);
    if (method === "PUT" && bytes) {
      if (bytes.length > PIECE || Number(from) + bytes.length > photo.bytes) return { status: 413, body: { error: "This piece is too large.", have } };
      if (Number(from) !== have) return { status: 409, body: { have } }; // The phone goes on from here.
      if (!have && !(bytes[0] === 0xff && bytes[1] === 0xd8) && !(bytes[0] === 0x52 && bytes[1] === 0x49)) return { status: 415, body: { error: "This isn’t a photo.", have } };
      this.#pieces.add(id, have, bytes);
      if (have + bytes.length === photo.bytes) this.#listeners.forEach((tell) => tell());
      return { status: 200, body: { have: have + bytes.length } };
    }
    return { status: 200, body: { have } };
  }
}
