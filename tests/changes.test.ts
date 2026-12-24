import { describe, expect, it } from "vitest";
import { toBytes, toText } from "../src/core/bytes.ts";
import { atWork, makeDay } from "../src/core/day.ts";
import { readAction } from "../src/core/office.ts";
import { apply, clock, missing, refusal } from "../src/core/rules.ts";
import type { Action } from "../src/core/types.ts";
import { FIRST, NOW, photoOf, SECOND, signedIn } from "./kit.ts";

describe("when the office changes a job", () => {
  it("stops the work on a cancelled job, and asks the technician", async () => {
    const { phone, line, work, at, office, sync } = await signedIn();
    line.cut = "before"; work(FIRST); office.cancel(FIRST, "Customer called, it stopped raining");
    const cancelled = at(FIRST);
    line.cut = undefined; await sync.wake();
    expect(at(FIRST)).toEqual(cancelled); // Nothing was overwritten.
    expect(phone.job(FIRST)!.status).toBe("cancelled");
    expect(phone.state.copies.map((c) => c.state)).toEqual(Array(9).fill("stopped"));
    expect(phone.state.notices).toEqual([expect.objectContaining({ job: FIRST, kind: "cancelled", reason: "Customer called, it stopped raining" })]);
    expect(phone.write(FIRST, { kind: "note", text: "Hello" })).toBe("The office cancelled this job.");
  });
  it("sends the work anyway, and the office sees that it came after the cancellation", async () => {
    const { phone, line, work, at, office, sync } = await signedIn();
    line.cut = "before"; work(FIRST); office.cancel(FIRST, "");
    line.cut = undefined; await sync.wake();
    phone.sendAnyway(FIRST); await sync.wake();
    expect(at(FIRST)).toMatchObject({ status: "completed", afterCancel: true, change: { kind: "cancelled" } });
    expect(phone.state).toMatchObject({ copies: [], notices: [] });
    expect(phone.job(FIRST)).toEqual(at(FIRST));
  });
  it("or keeps it on the phone, where it can still be found", async () => {
    const { phone, line, work, at, office, sync } = await signedIn();
    line.cut = "before"; work(FIRST); office.cancel(FIRST, "");
    line.cut = undefined; await sync.wake();
    phone.keepHere(FIRST); await sync.wake();
    expect(at(FIRST).status).toBe("cancelled");
    expect(phone.state.copies).toHaveLength(9);
    expect(phone.state.copies.every((c) => c.state === "aside")).toBe(true);
  });
  it("catches a cancellation that comes between two copies", async () => {
    const { phone, line, at, office, sync } = await signedIn();
    let sent = 0;
    line.cut = (ask) => { if (ask.path === "/actions" && ++sent === 2) office.cancel(FIRST, "Rain"); return undefined; };
    ["One", "Two", "Three"].forEach((text) => phone.write(FIRST, { kind: "note", text }));
    await sync.kick();
    expect(at(FIRST).notes.map((n) => n.text)).toEqual(["One"]);
    expect(phone.state.copies.map((c) => c.state)).toEqual(["stopped", "stopped"]);
  });
  it("takes the work on a job that was only moved, and shows both times", async () => {
    const { phone, line, at, office, sync } = await signedIn(), was = at(SECOND).starts;
    line.cut = "before"; phone.write(SECOND, { kind: "status", to: "on_the_way" });
    office.move(SECOND, "2026-12-24T18:00:00.000Z"); office.move(SECOND, "2026-12-24T19:30:00.000Z");
    line.cut = undefined; await sync.wake();
    expect(at(SECOND).status).toBe("on_the_way");
    expect(phone.state.notices).toEqual([expect.objectContaining({ kind: "moved", to: "2026-12-24T19:30:00.000Z" })]);
    expect(phone.state.office.map((j) => j.number)).toEqual([40718, 40720, 40719, 40721, 40722]); // In time order again.
    phone.dismiss(SECOND);
    expect(phone.state.notices).toEqual([]);
    expect(was).not.toBe(at(SECOND).starts);
  });
  it("shows the first time when a job was moved twice, one after the other", async () => {
    const { phone, at, office, sync } = await signedIn(), was = at(SECOND).starts;
    office.move(SECOND, "2026-12-24T18:00:00.000Z"); await sync.wake();
    office.move(SECOND, "2026-12-24T19:30:00.000Z"); await sync.wake();
    expect(phone.state.notices).toEqual([expect.objectContaining({ from: was, to: "2026-12-24T19:30:00.000Z" })]);
  });
  it("lets yesterday’s jobs go, but not before the office has their photos", async () => {
    const { phone, files, line, sync } = await signedIn(), tomorrow = makeDay(NOW).map((j) => ({ ...j, id: `new-${j.id}` }));
    files.set("file://p", photoOf(1000));
    line.cut = (ask) => (ask.method === "PUT" ? "before" : undefined);
    phone.write(FIRST, { kind: "photo", photo: "p", stage: "before", bytes: 1000 }, { uri: "file://p" });
    await sync.kick();
    phone.receive(tomorrow, NOW);
    expect(phone.state.office).toHaveLength(6); // Five new ones, and the one with the photo.
    phone.uploaded("p", 1000); phone.receive(tomorrow, NOW);
    expect(phone.state.office.map((j) => j.id)).toEqual(tomorrow.map((j) => j.id));
    expect(phone.state.photos).toEqual([]);
    sync.stop();
  });
  it("can't change a finished job", async () => {
    const { office, work, sync } = await signedIn();
    work(FIRST); await sync.wake();
    expect(() => office.cancel(FIRST, "")).toThrow("already finished");
    expect(() => office.move(SECOND, "soon")).toThrow("isn’t a time");
  });
  it("holds up only the job whose copy is refused", async () => {
    const { phone, at, sync, line } = await signedIn();
    line.cut = "before";
    phone.write(FIRST, { kind: "note", text: "Fine" }); phone.write(FIRST, { kind: "note", text: "Also fine" }); phone.write(SECOND, { kind: "note", text: "Other job" });
    phone.state.copies[0].action.id = ""; // A copy that got damaged.
    line.cut = undefined; await sync.wake();
    expect(at(SECOND).notes).toHaveLength(1);
    expect(at(FIRST).notes).toEqual([]);
  });
});

describe("the rules", () => {
  const job = makeDay(NOW)[0], act = (a: object) => ({ id: "a", job: job.id, at: NOW, saw: 1, ...a }) as Action;
  it("lets the customer sign only when the required steps are done", () => {
    expect(missing(job).map((s) => s.id)).toEqual(["before", "ladder", "old", "new", "after"]);
    expect(refusal(job, act({ kind: "finish", name: "M", path: "M0 0" }))).toBe("5 steps are still open.");
    const ready = { ...job, steps: job.steps.map((s) => ({ ...s, done: true })) };
    expect(refusal(ready, act({ kind: "finish", name: " ", path: "M0 0" }))).toContain("name and signature");
    expect(refusal(ready, act({ kind: "finish", name: "M", path: "M0 0" }))).toBeUndefined();
  });
  it("ticks a photo step only with a photo", () => {
    expect(refusal(job, act({ kind: "step", step: "before", done: true }))).toContain("Take the photo");
    expect(apply(job, act({ kind: "photo", photo: "p", stage: "before", bytes: 9 })).steps[0].done).toBe(true);
  });
  it("doesn't go back to an earlier status, or change a finished job", () => {
    expect(refusal({ ...job, status: "in_progress" }, act({ kind: "status", to: "on_the_way" }))).toContain("further along");
    expect(refusal({ ...job, status: "completed" }, act({ kind: "note", text: "x" }))).toContain("already finished");
  });
  it("does the same action twice without a second effect", () => {
    for (const a of [act({ kind: "note", text: "x" }), act({ kind: "photo", photo: "p", stage: "after", bytes: 9 }), act({ kind: "step", step: "ladder", done: true })]) expect(apply(apply(job, a), a)).toEqual(apply(job, a));
  });
  it("reads only real actions from the line", () => {
    const good = { id: "1", job: "j", at: NOW, saw: 1, kind: "note", text: "x" };
    expect(readAction(good)).toEqual(good);
    for (const bad of [null, "x", {}, { ...good, id: "" }, { ...good, at: "today" }, { ...good, saw: "1" }, { ...good, kind: "pay" }, { ...good, kind: "photo", photo: "../x", stage: "before", bytes: 1 }, { ...good, kind: "finish", name: "M", path: 'M0 0"/><script>' }]) expect(readAction(bad)).toBeUndefined();
    expect(readAction({ ...good, extra: 1 })).toEqual(good);
  });
  it("knows the time in Ohio, in winter and in summer", () => {
    expect(atWork("2026-12-24T03:00:00.000Z", 8, 0)).toBe("2026-12-23T13:00:00.000Z"); // Still the evening before.
    expect(atWork("2026-07-01T15:20:00.000Z", 8, 0)).toBe("2026-07-01T12:00:00.000Z");
    expect(clock("2026-12-24T13:00:00.000Z")).toBe("8:00 am");
    expect(clock("2026-12-24T17:30:00.000Z")).toBe("12:30 pm");
  });
  it("turns bytes into text and back", () => { for (const n of [0, 1, 2, 3, 4, 1000]) expect(toBytes(toText(photoOf(1000).slice(0, n)))).toEqual(photoOf(1000).slice(0, n)); });
});
