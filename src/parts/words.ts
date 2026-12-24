import type { Copy, PhoneState } from "../core/phone.ts";
import { clock } from "../core/rules.ts";
import type { Action, Job, Status } from "../core/types.ts";

export const STATUS: Record<Status, string> = { scheduled: "Scheduled", on_the_way: "On the way", in_progress: "Working", completed: "Done", cancelled: "Cancelled" };
export const copies = (n: number) => `${n} ${n === 1 ? "copy" : "copies"}`;

export function said(action: Action, job?: Job): string {
  switch (action.kind) {
    case "status": return action.to === "on_the_way" ? "Started driving" : "Arrived and started work";
    case "step": return `${action.done ? "Done" : "Not done"}: ${job?.steps.find((s) => s.id === action.step)?.text ?? "a step"}`;
    case "note": return `Note: ${action.text}`;
    case "photo": return `Photo ${action.stage === "before" ? "before" : "after"} the work`;
    case "finish": return `Signed by ${action.name}`;
  }
}

/** What is still only on this phone: copies, and photos whose copy went ahead of them. */
export const unsent = ({ copies: all, photos }: PhoneState) => all.filter((c: Copy) => c.state === "waiting" || c.state === "refused").length + photos.filter((p) => !p.sent && !all.some((c) => c.action.kind === "photo" && c.action.photo === p.id)).length;
export const heardAt = (heard?: string) => (heard ? `The office answered at ${clock(heard)}.` : "The office hasn’t answered yet.");
