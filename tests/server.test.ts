import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { TextDisk } from "../src/core/disk.ts";
import { Phone } from "../src/core/phone.ts";
import { Sync } from "../src/core/sync.ts";
import { webWire } from "../src/core/wire.ts";
import { startOffice } from "../server/server.ts";
import { FIRST, folder, photoOf } from "./kit.ts";

const path = folder();
let server: Awaited<ReturnType<typeof startOffice>>, base: string, token: string;
const open = async () => { server = await startOffice({ folder: path, port: 0 }); base = `http://127.0.0.1:${server.port}`; };
beforeAll(async () => { await open(); token = (await (await fetch(`${base}/sign-in`, { method: "POST", body: '{"pin":"2480"}' })).json()).token; });
afterAll(() => server.close());
const ask = (to: string, init: RequestInit = {}) => fetch(base + to, { ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } });

describe("the server", () => {
  it("works with a real phone over HTTP, also after a restart in the middle", async () => {
    const photo = photoOf(400_000), phone = new Phone(new TextDisk(), randomUUID);
    const sync = new Sync(phone, (a) => webWire(base)(a), async (_, from, length) => photo.slice(from, from + length));
    await sync.signIn("2480");
    await server.close();
    phone.write(FIRST, { kind: "status", to: "on_the_way" });
    phone.write(FIRST, { kind: "photo", photo: "real", stage: "before", bytes: photo.length }, { uri: "x" });
    await sync.kick();
    expect(sync.signal.reach).toBe("no");
    await open();
    await sync.wake(); sync.stop();
    expect(phone.state.copies).toEqual([]);
    expect(phone.job(FIRST)).toMatchObject({ status: "on_the_way", photos: [{ id: "real" }] });
    const got = await fetch(`${base}/office/photos/real`);
    expect(got.headers.get("content-type")).toBe("image/jpeg");
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(photo);
  });
  it("answers nobody without a token", async () => {
    for (const to of ["/day", "/photos/real"]) expect((await fetch(base + to)).status).toBe(401);
    expect((await fetch(`${base}/actions`, { method: "POST", body: "{}" })).status).toBe(401);
    expect((await fetch(`${base}/day`, { headers: { Authorization: `Bearer ${"0".repeat(64)}` } })).status).toBe(401);
  });
  it("refuses what isn't JSON, isn't an action, isn't a photo or is too large", async () => {
    expect((await ask("/actions", { method: "POST", body: "{" })).status).toBe(400);
    expect((await ask("/actions", { method: "POST", body: "{}" })).status).toBe(400);
    expect((await ask("/actions", { method: "POST", body: "x".repeat(700_000) })).status).toBe(413);
    expect((await ask("/photos/unknown?from=0", { method: "PUT", body: "x" })).status).toBe(404);
    await ask("/actions", { method: "POST", body: JSON.stringify({ id: "p", job: FIRST, at: new Date().toISOString(), saw: 1, kind: "photo", photo: "fake", stage: "after", bytes: 9 }) });
    expect((await ask("/photos/fake?from=0", { method: "PUT", body: "<script>x" })).status).toBe(415);
    expect((await ask("/photos/fake?from=0", { method: "PUT", body: "x".repeat(10) })).status).toBe(413);
  });
  it("keeps other websites away from the office's buttons", async () => {
    const cancel = (headers: HeadersInit) => fetch(`${base}/office/jobs/job-40722/cancel`, { method: "POST", body: "{}", headers });
    expect((await cancel({ Origin: "https://evil.example" })).status).toBe(403);
    expect((await cancel({ Origin: base })).status).toBe(200);
    expect((await cancel({ Origin: base })).status).toBe(409); // Already cancelled.
  });
  it("asks for the key when it has one", async () => {
    const shared = await startOffice({ folder: folder(), port: 0, key: "a long key" }), at = `http://127.0.0.1:${shared.port}`;
    expect((await fetch(`${at}/office/day`)).status).toBe(403);
    expect((await fetch(`${at}/office/day`, { headers: { "X-Office-Key": "a wrong k!" } })).status).toBe(403);
    expect((await fetch(`${at}/office/day`, { headers: { "X-Office-Key": "a long key" } })).status).toBe(200);
    await shared.close();
  });
  it("slows down someone who guesses PINs", async () => {
    const tries = [];
    for (let i = 0; i < 6; i++) tries.push((await fetch(`${base}/sign-in`, { method: "POST", body: '{"pin":"0000"}' })).status);
    expect(tries).toEqual([401, 401, 401, 401, 401, 429]);
  });
});
