import type { Action, Job, Status, Step } from "./types.ts";

const ORDER: Record<Status, number> = { scheduled: 0, on_the_way: 1, in_progress: 2, completed: 3, cancelled: 3 };

/** What still has to happen before the customer can sign. */
export const missing = (job: Job): Step[] => job.steps.filter((step) => step.required && !step.done);

/** Why an action can't be saved. The phone asks before it writes, and the office asks again. */
export function refusal(job: Job, action: Action): string | undefined {
  if (job.status === "completed") return "This job is already finished.";
  switch (action.kind) {
    case "status": return job.status !== "cancelled" && ORDER[action.to] <= ORDER[job.status] ? "The job is already further along." : undefined;
    case "step": {
      const step = job.steps.find((s) => s.id === action.step);
      if (!step) return "This step isn’t on the list any more.";
      return step.photo ? "Take the photo, and this step is done." : undefined;
    }
    case "note": return !action.text.trim() ? "The note is empty." : action.text.length > 1000 ? "The note is longer than 1,000 characters." : undefined;
    case "photo": return action.bytes > 0 && action.bytes <= 12_000_000 ? undefined : "The photo is empty or larger than 12 MB.";
    case "finish": {
      const left = missing(job).length;
      if (left) return `${left === 1 ? "One step is" : `${left} steps are`} still open.`;
      return !action.name.trim() || !action.path ? "The customer’s name and signature are missing." : undefined;
    }
  }
}

/**
 * The job after an action. Used by the phone for what it hasn't sent, and by the office for what arrives.
 * Doing it twice changes nothing more: when only the reply got lost, the office's copy already has it.
 */
export function apply(job: Job, action: Action, waiting = false): Job {
  const mark = waiting ? { waiting } : {}, next: Job = { ...job };
  if (job.status === "cancelled") Object.assign(next, { status: "in_progress", afterCancel: true });
  switch (action.kind) {
    case "status": next.status = action.to; break;
    case "step": next.steps = job.steps.map((s) => (s.id === action.step ? { ...without(s), done: action.done, ...mark } : s)); break;
    case "note": next.notes = [...job.notes.filter((n) => n.id !== action.id), { id: action.id, text: action.text.trim(), at: action.at, ...mark }]; break;
    case "photo":
      next.photos = [...job.photos.filter((p) => p.id !== action.photo), { id: action.photo, stage: action.stage, bytes: action.bytes, at: action.at, ...mark }];
      next.steps = job.steps.map((s) => (s.photo === action.stage && !s.done ? { ...s, done: true, ...mark } : s));
      break;
    case "finish":
      next.status = "completed";
      next.signature = { name: action.name.trim(), path: action.path, at: action.at, ...mark };
  }
  return next;
}
const without = ({ waiting: _, ...step }: Step): Step => step;

/** What the technician sees: the office's copy, with everything on top that is still on this phone. */
export const withWaiting = (job: Job, actions: readonly Action[]): Job => actions.filter((a) => a.job === job.id).reduce((seen, a) => apply(seen, a, true), job);

const ZONE = "America/New_York";
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: ZONE, hour: "numeric", minute: "2-digit" }).replace(/\s?([AP])M/, (_, half: string) => ` ${half.toLowerCase()}m`);
export const dayName = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: ZONE, weekday: "long", month: "long", day: "numeric" });
