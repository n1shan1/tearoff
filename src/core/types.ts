export type Status = "scheduled" | "on_the_way" | "in_progress" | "completed" | "cancelled";
export type Stage = "before" | "after";

/** `waiting` marks what is written on this phone and not yet at the office. The office never sets it. */
export interface Step { id: string; text: string; required: boolean; photo?: Stage; done: boolean; waiting?: boolean }
export interface Note { id: string; text: string; at: string; waiting?: boolean }
export interface Photo { id: string; stage: Stage; bytes: number; at: string; waiting?: boolean }
export interface Signature { name: string; path: string; at: string; waiting?: boolean }

export interface Job {
  id: string;
  /** The red number printed on the sheet. */
  number: number;
  service: string;
  customer: { name: string; phone: string };
  address: { street: string; city: string };
  /** In UTC. Shown in the time zone of the business. */
  starts: string;
  minutes: number;
  /** What the customer said, in their words. */
  request: string;
  access?: string;
  status: Status;
  steps: Step[];
  notes: Note[];
  photos: Photo[];
  signature?: Signature;
  /** Goes up by one each time the office changes the job. The technician's own work doesn't change it. */
  version: number;
  change?: { kind: "moved" | "cancelled"; at: string; from?: string; reason?: string };
  /** The technician reported work on a job that the office had cancelled. */
  afterCancel?: boolean;
}

export type Act =
  | { kind: "status"; to: "on_the_way" | "in_progress" }
  | { kind: "step"; step: string; done: boolean }
  | { kind: "note"; text: string }
  | { kind: "photo"; photo: string; stage: Stage; bytes: number }
  | { kind: "finish"; name: string; path: string };

/** One thing the technician did. The id is made on the phone, so the office can recognize a copy it already has. */
export type Action = Act & {
  id: string;
  job: string;
  at: string;
  /** The version of the job that the technician was looking at. */
  saw: number;
  /** Sent on purpose, although the office had cancelled the job. */
  anyway?: boolean;
};

export type Answer =
  | { outcome: "done"; job: Job }
  /** The office cancelled the job in the meantime. Nothing was saved, and the technician decides. */
  | { outcome: "stopped"; job: Job }
  /** It can't be saved, and sending it again won't help. */
  | { outcome: "refused"; job?: Job; reason: string };

export interface Technician { id: string; name: string }
