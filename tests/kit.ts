import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TextDisk, type Disk } from "../src/core/disk.ts";
import { makeDay, PEOPLE } from "../src/core/day.ts";
import { Office, type Ask } from "../src/core/office.ts";
import { Phone } from "../src/core/phone.ts";
import { piecesOn } from "../src/core/pieces.ts";
import { Sync } from "../src/core/sync.ts";
import type { Job } from "../src/core/types.ts";

export const NOW = "2026-12-24T13:00:00.000Z", FIRST = "job-40718", SECOND = "job-40719";
export const folder = () => mkdtempSync(join(tmpdir(), "tearoff-"));
export const photoOf = (length: number) => { const bytes = new Uint8Array(length).map((_, i) => (i * 31) % 251); bytes.set([0xff, 0xd8, 0xff]); return bytes; };

/** An office and a phone with a line between them that the test can cut: before the question arrives, or after. */
export function kit(disk: Disk = new TextDisk()) {
  const officeDisk = new TextDisk(), office = new Office({ disk: officeDisk, pieces: piecesOn(officeDisk), makeDay, people: PEOPLE, newToken: randomUUID, now: () => NOW });
  const line = { cut: undefined as undefined | "before" | "after" | ((ask: Ask) => "before" | "after" | undefined), asked: [] as string[] };
  const files = new Map<string, Uint8Array>(), phone = new Phone(disk, randomUUID, () => NOW);
  const sync = new Sync(phone, async (ask) => {
    const cut = typeof line.cut === "function" ? line.cut(ask) : line.cut;
    if (cut === "before") throw new Error("No signal");
    line.asked.push(`${ask.method} ${ask.path}`);
    const reply = structuredClone(office.handle(structuredClone(ask)));
    if (cut === "after") throw new Error("No signal");
    return reply;
  }, async (photo, from, length) => files.get(photo.uri)!.slice(from, from + length));
  const at = (id: string): Job => office.jobs().find((j) => j.id === id)!;
  /** Everything a job needs, up to the signature. */
  const work = (id: string, bytes = 1000) => {
    const said: (string | undefined)[] = [];
    said.push(phone.write(id, { kind: "status", to: "on_the_way" }), phone.write(id, { kind: "status", to: "in_progress" }));
    for (const step of phone.job(id)!.steps) {
      if (!step.photo) { said.push(phone.write(id, { kind: "step", step: step.id, done: true })); continue; }
      const photo = randomUUID(), uri = `file://${photo}`;
      files.set(uri, photoOf(bytes));
      said.push(phone.write(id, { kind: "photo", photo, stage: step.photo, bytes }, { uri }));
    }
    said.push(phone.write(id, { kind: "finish", name: "Marguerite Dell", path: "M10 10L20 20" }));
    return said.filter(Boolean);
  };
  return { office, phone, sync, line, files, at, work };
}
export async function signedIn(disk?: Disk) { const k = kit(disk); await k.sync.signIn("2480"); return k; }
