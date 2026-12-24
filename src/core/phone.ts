import type { Change, Disk } from "./disk.ts";
import { refusal, withWaiting } from "./rules.ts";
import type { Act, Action, Answer, Job, Stage, Technician } from "./types.ts";

/** One yellow copy: something the technician did that the office hasn't confirmed. */
export interface Copy { action: Action; state: "waiting" | "stopped" | "refused" | "aside"; problem?: string }
export interface LocalPhoto { id: string; job: string; stage: Stage; uri: string; bytes: number; have: number; sent: boolean; problem?: string }
/** A pink sheet: the office changed something while the technician was working. */
export interface Notice { id: string; job: string; kind: "moved" | "cancelled"; at: string; from?: string; to: string; reason?: string }
export interface PhoneState {
  technician?: Technician;
  /** As the office last sent them. */
  office: readonly Job[];
  /** The same with this phone's own work on top. This is what the screens show. */
  jobs: readonly Job[];
  copies: readonly Copy[];
  photos: readonly LocalPhoto[];
  notices: readonly Notice[];
  /** When the office last answered. */
  heard?: string;
}

/** Everything the phone knows. Each change is on the disk before the screen shows it. */
export class Phone {
  state!: PhoneState;
  #disk: Disk;
  #newId: () => string;
  #now: () => string;
  #listeners = new Set<() => void>();

  constructor(disk: Disk, newId: () => string, now: () => string = () => new Date().toISOString()) {
    this.#disk = disk; this.#newId = newId; this.#now = now;
    this.#read();
  }
  #read() {
    const d = this.#disk, office = d.all<Job>("job").sort((a, b) => a.starts.localeCompare(b.starts)), copies = d.all<Copy>("copy");
    const waiting = copies.filter((c) => c.state === "waiting" || c.state === "refused").map((c) => c.action);
    this.state = { technician: d.get("meta", "technician"), heard: d.get("meta", "heard"), office, copies, jobs: office.map((job) => withWaiting(job, waiting)), photos: d.all("photo"), notices: d.all("notice") };
  }
  #save(changes: Change[]) {
    if (!changes.length) return;
    this.#disk.commit(changes);
    this.#read();
    this.#listeners.forEach((tell) => tell());
  }
  subscribe = (tell: () => void) => { this.#listeners.add(tell); return () => void this.#listeners.delete(tell); };
  job = (id: string) => this.state.jobs.find((j) => j.id === id);

  signIn(technician: Technician) { this.#save([{ table: "meta", id: "technician", body: technician }]); }

  /** Writes down what the technician did. Gives back the reason when it can't. */
  write(id: string, act: Act, photo?: { uri: string }): string | undefined {
    const seen = this.job(id);
    if (!seen) return "This job isn’t on this phone.";
    if (seen.status === "cancelled") return "The office cancelled this job.";
    const action: Action = { ...act, id: this.#newId(), job: id, at: this.#now(), saw: seen.version, ...(seen.afterCancel && { anyway: true }) };
    const reason = refusal(seen, action);
    if (reason) return reason;
    const changes: Change[] = [{ table: "copy", id: action.id, body: { action, state: "waiting" } satisfies Copy }];
    if (act.kind === "photo" && photo) changes.push({ table: "photo", id: act.photo, body: { id: act.photo, job: id, stage: act.stage, uri: photo.uri, bytes: act.bytes, have: 0, sent: false } satisfies LocalPhoto });
    this.#save(changes);
  }

  /** A job as the office has it now. A newer version puts a pink sheet on top, and nothing the technician did is lost. */
  #land(job: Job): Change[] {
    const old = this.state.office.find((j) => j.id === job.id), out: Change[] = [{ table: "job", id: job.id, body: job }];
    if (!old || job.version <= old.version || !job.change) return out;
    const { kind, at, from, reason } = job.change;
    out.push({ table: "notice", id: job.id, body: { id: job.id, job: job.id, kind, at, from: kind === "moved" ? (this.state.notices.find((n) => n.id === job.id && n.kind === "moved")?.from ?? from) : undefined, to: job.starts, reason } satisfies Notice });
    if (kind === "cancelled") out.push(...this.#mark(job.id, "waiting", "stopped"));
    return out;
  }
  #mark(job: string, from: Copy["state"], to: Copy["state"], extra: { anyway?: true } = {}): Change[] {
    return this.state.copies.filter((c) => c.action.job === job && c.state === from).map((c) => ({ table: "copy", id: c.action.id, body: { action: { ...c.action, ...extra }, state: to } satisfies Copy }));
  }

  receive(jobs: readonly Job[], at: string) {
    // Yesterday’s jobs go, with their photos. Not before the office has everything.
    const gone = this.state.office.filter((old) => !jobs.some((j) => j.id === old.id) && !this.state.copies.some((c) => c.action.job === old.id) && !this.state.photos.some((p) => p.job === old.id && !p.sent)), of = (job: string) => gone.some((g) => g.id === job);
    this.#save([...jobs.flatMap((job) => this.#land(job)), ...gone.map(({ id }): Change => ({ table: "job", id, gone: true })), ...this.state.photos.filter((p) => of(p.job)).map(({ id }): Change => ({ table: "photo", id, gone: true })), ...this.state.notices.filter((n) => of(n.job)).map(({ id }): Change => ({ table: "notice", id, gone: true })), { table: "meta", id: "heard", body: at }]);
  }

  settle(id: string, answer: Answer) {
    const copy = this.state.copies.find((c) => c.action.id === id);
    if (!copy) return;
    const landed = answer.job ? this.#land(answer.job) : [];
    if (answer.outcome === "done") this.#save([...landed, { table: "copy", id, gone: true }]);
    if (answer.outcome === "stopped") this.#save([...landed, ...this.#mark(copy.action.job, "waiting", "stopped")]);
    if (answer.outcome === "refused") this.#save([...landed, { table: "copy", id, body: { ...copy, state: "refused", problem: answer.reason } satisfies Copy }]);
  }
  uploaded(id: string, have: number, problem?: string) {
    const photo = this.state.photos.find((p) => p.id === id);
    if (photo) this.#save([{ table: "photo", id, body: { ...photo, have, sent: have >= photo.bytes, problem } satisfies LocalPhoto }]);
  }

  /** After a cancellation: the work was done, and the office should know. */
  sendAnyway(job: string) { this.#save([...this.#mark(job, "stopped", "waiting", { anyway: true }), { table: "notice", id: job, gone: true }]); }
  /** Or it stays on this phone, unsent. */
  keepHere(job: string) { this.#save([...this.#mark(job, "stopped", "aside"), { table: "notice", id: job, gone: true }]); }
  dismiss(notice: string) { this.#save([{ table: "notice", id: notice, gone: true }]); }
  retry(id: string) { const c = this.state.copies.find((x) => x.action.id === id); if (c) this.#save([{ table: "copy", id, body: { action: c.action, state: "waiting" } satisfies Copy }]); }
  drop(id: string) { this.#save([{ table: "copy", id, gone: true }]); }

  /** Only when nothing is waiting, or when the technician confirmed it. */
  clear() { this.#save(["job", "copy", "photo", "notice"].flatMap((table) => this.#disk.all<{ id?: string; action?: { id: string } }>(table).map((row): Change => ({ table, id: row.id ?? row.action!.id, gone: true }))).concat(["technician", "heard"].map((id) => ({ table: "meta", id, gone: true })))); }
}
