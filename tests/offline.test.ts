import { spawn } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { openDisk, openSql } from "../server/disk.ts";
import { SqlDisk, TextDisk } from "../src/core/disk.ts";
import { Phone } from "../src/core/phone.ts";
import { FIRST, folder, kit, photoOf, SECOND, signedIn } from "./kit.ts";

describe("without a signal", () => {
  it("opens the downloaded jobs and does a whole one", async () => {
    const { phone, line, work, at, sync } = await signedIn();
    line.cut = "before";
    expect(work(FIRST)).toEqual([]);
    expect(phone.job(FIRST)!.status).toBe("completed");
    expect(phone.job(FIRST)!.steps.every((s) => s.waiting)).toBe(true);
    expect(at(FIRST).status).toBe("scheduled");
    await sync.kick();
    expect(sync.signal).toMatchObject({ reach: "no", busy: false });
    expect(phone.state.copies).toHaveLength(9);
    sync.stop();
  });

  it("sends everything in order when the signal is back, photos included", async () => {
    const { phone, line, work, at, office, sync } = await signedIn();
    line.cut = "before"; work(FIRST, 300_000); await sync.kick();
    line.cut = undefined; await sync.wake();
    expect(phone.state.copies).toEqual([]);
    expect(phone.state.photos.every((p) => p.sent)).toBe(true);
    expect(at(FIRST)).toEqual(phone.job(FIRST));
    expect(at(FIRST).photos.map((p) => office.photo(p.id))).toEqual([photoOf(300_000), photoOf(300_000)]);
  });

  it("keeps what was written when the app is closed and opened again", async () => {
    const path = join(folder(), "phone.db"), { phone, line, work } = await signedIn(openDisk(path));
    line.cut = "before"; work(FIRST);
    const again = new Phone(openDisk(path), () => "x");
    expect(again.state).toEqual(phone.state);
    expect(again.state.copies).toHaveLength(9);
  });

  it("keeps every saved line when the app is killed in the middle of writing", async () => {
    const path = join(folder(), "phone.db"), child = spawn(process.execPath, [join(import.meta.dirname, "writer.ts"), path]);
    const said: string[] = [];
    await new Promise<void>((done, fail) => {
      let text = "";
      child.stderr.on("data", (e) => { if (!/Warning|trace-warnings/.test(String(e))) fail(new Error(String(e))); });
      child.stdout.on("data", (part) => { text += part; const lines = text.split("\n"); text = lines.pop()!; said.push(...lines); if (said.length > 60) child.kill("SIGKILL"); });
      child.on("exit", () => done());
    });
    const kept = new Set(new Phone(openDisk(path), () => "x").state.copies.map((c) => c.action.id));
    expect(said.length).toBeGreaterThan(60);
    expect(said.filter((id) => !kept.has(id))).toEqual([]);
  });

  it("changes nothing when the disk is full", async () => {
    let full = false;
    const { phone } = await signedIn(new TextDisk(null, () => { if (full) throw new Error("Full"); })), before = phone.state;
    full = true;
    expect(() => phone.write(FIRST, { kind: "note", text: "Copper is short" })).toThrow("Full");
    expect(phone.state).toBe(before);
  });
  it("saves a commit whole or not at all in SQLite too", () => {
    const disk = new SqlDisk(openSql(":memory:"));
    disk.commit([{ table: "job", id: "a", body: { n: 1 } }]);
    expect(() => disk.commit([{ table: "job", id: "b", body: { n: 2 } }, { table: "job", id: "c", body: undefined }])).toThrow();
    expect(disk.all("job")).toEqual([{ n: 1 }]);
    expect(() => disk.commit([{ table: "job; DROP TABLE job", id: "b", body: 1 }])).toThrow("Not a table name");
  });
});

describe("with a bad signal", () => {
  it("never saves an action twice when only the reply got lost", async () => {
    const { phone, line, at, sync } = await signedIn();
    line.cut = (ask) => (ask.path === "/actions" ? "after" : undefined);
    phone.write(FIRST, { kind: "note", text: "Copper is short" });
    await sync.kick(); await sync.wake(); await sync.wake();
    expect(at(FIRST).notes).toHaveLength(1);
    expect(phone.job(FIRST)!.notes).toHaveLength(1); // The job came back with the note, and the yellow copy is still here.
    line.cut = undefined; await sync.wake();
    expect(at(FIRST).notes).toHaveLength(1);
    expect(phone.state.copies).toEqual([]);
    expect(phone.job(FIRST)).toEqual(at(FIRST));
  });

  it("goes on with a photo where it stopped", async () => {
    const { phone, line, files, office, sync } = await signedIn(), bytes = photoOf(700_000);
    files.set("file://p", bytes);
    let puts = 0;
    line.cut = (ask) => (ask.method === "PUT" && ++puts === 4 ? "after" : undefined); // The fourth piece arrives, and its reply doesn't.
    phone.write(FIRST, { kind: "photo", photo: "p", stage: "before", bytes: bytes.length }, { uri: "file://p" });
    await sync.kick();
    expect(sync.signal.reach).toBe("no");
    expect(phone.state.photos[0]).toMatchObject({ sent: false, have: 3 * 128 * 1024 });
    await sync.wake();
    expect(office.photo("p")).toEqual(bytes);
    expect(line.asked.filter((a) => a.startsWith("PUT"))).toHaveLength(6); // 700,000 bytes are six pieces. None was sent twice.
    expect(phone.state.photos[0].sent).toBe(true);
  });

  it("survives a long day of random failures: every action arrives once, and both sides agree", async () => {
    for (let seed = 1; seed <= 40; seed++) {
      let x = seed * 2654435761;
      const chance = () => { x = (x ^ (x << 13)) >>> 0; x = (x ^ (x >>> 17)) >>> 0; x = (x ^ (x << 5)) >>> 0; return x / 2 ** 32; };
      const { phone, line, at, office, sync, files } = await signedIn(), wrote = new Map<string, string[]>();
      line.cut = () => (chance() < 0.25 ? "before" : chance() < 0.3 ? "after" : undefined);
      for (let i = 0; i < 40; i++) {
        const job = [FIRST, SECOND][Math.floor(chance() * 2)], roll = chance();
        if (roll < 0.6) { const text = `Note ${i}`; phone.write(job, { kind: "note", text }); wrote.set(job, [...(wrote.get(job) ?? []), text]); }
        else if (roll < 0.75) phone.write(job, { kind: "step", step: "ladder", done: chance() < 0.5 });
        else if (roll < 0.85) { const id = `p${i}`; files.set(id, photoOf(200_000 + i)); phone.write(job, { kind: "photo", photo: id, stage: "before", bytes: 200_000 + i }, { uri: id }); }
        else office.move(job, new Date(Date.parse(at(job).starts) + 900_000).toISOString());
        if (chance() < 0.5) await sync.wake();
      }
      line.cut = undefined; await sync.wake(); sync.stop();
      expect(phone.state.copies, `seed ${seed}`).toEqual([]);
      for (const id of [FIRST, SECOND]) {
        expect(phone.job(id), `seed ${seed}`).toEqual(at(id));
        expect(at(id).notes.map((n) => n.text), `seed ${seed}`).toEqual(wrote.get(id) ?? []);
        for (const p of at(id).photos) expect(office.photo(p.id)?.length, `seed ${seed}`).toBe(p.bytes);
      }
    }
  });

  it("waits longer after each failure, and at most a minute", async () => {
    const waits: number[] = [], real = globalThis.setTimeout, { sync, line } = await signedIn();
    globalThis.setTimeout = ((_: () => void, ms: number) => { waits.push(ms); return 0; }) as never;
    try { line.cut = "before"; for (let i = 0; i < 10; i++) await sync.kick(); } finally { globalThis.setTimeout = real; }
    waits.forEach((ms, i) => { const most = Math.min(60_000, 1000 * 2 ** i); expect(ms).toBeLessThanOrEqual(most); expect(ms).toBeGreaterThanOrEqual(most / 2); });
  });

  it("can't sign in without a signal, and says so", async () => {
    const { sync, line } = kit();
    line.cut = "before";
    expect(await sync.signIn("2480")).toEqual({ error: expect.stringContaining("needs a signal once") });
  });
});
