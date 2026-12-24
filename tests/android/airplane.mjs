// A day in airplane mode, on an Android emulator or phone. It clears the data of Expo Go on that device.
//
//   npm run office                                                       (a fresh OFFICE_DATA folder)
//   EXPO_PUBLIC_OFFICE_URL=http://10.0.2.2:3010 npx expo start --port 3009 --go --localhost --no-dev --minify
//   node tests/android/airplane.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const OFFICE = "http://localhost:3010", APP = "host.exp.exponent", began = Date.now();
const adb = (...args) => execFileSync(process.env.ADB ?? `${process.env.HOME}/Library/Android/sdk/platform-tools/adb`, args, { maxBuffer: 5e7 }).toString();
const shell = (line) => adb("shell", line), say = (text) => console.log(`${((Date.now() - began) / 1000).toFixed(0).padStart(4)} s  ${text}`);
const day = async () => (await (await fetch(`${OFFICE}/office/day`)).json()).jobs, airplane = (on) => shell(`cmd connectivity airplane-mode ${on ? "enable" : "disable"}`);
const open = () => shell(`am force-stop ${APP}; am start -a android.intent.action.VIEW -d exp://127.0.0.1:3009 ${APP}`);

/** What a screen reader would find on the screen. */
function screen() {
  shell("uiautomator dump --compressed /sdcard/screen.xml");
  return [...shell("cat /sdcard/screen.xml").matchAll(/<node [^>]*>/g)].map(([node]) => {
    const get = (key) => node.match(new RegExp(` ${key}="([^"]*)"`))?.[1] ?? "", [l, t, r, b] = get("bounds").match(/\d+/g).map(Number);
    return { name: get("content-desc") || get("text"), id: get("resource-id"), click: get("clickable") === "true", l, t, r, b, at: `${Math.round((l + r) / 2)} ${Math.round((t + b) / 2)}` };
  });
}
async function find(what, patience = 15_000) {
  for (const end = Date.now() + patience; ; await wait(250)) {
    let nodes = [];
    try { nodes = screen(); } catch { /* The screen was moving. */ }
    const hits = nodes.filter((n) => (what instanceof RegExp ? what.test(n.name) : n.name === what || n.id === what)), hit = hits.find((n) => n.click) ?? hits[0];
    if (hit) return hit;
    if (Date.now() > end) throw new Error(`“${what}” isn’t on the screen: ${nodes.map((n) => n.name).filter(Boolean).join(" | ")}`);
  }
}
const tap = async (what, patience) => { shell(`input tap ${(await find(what, patience)).at}`); await wait(500); };

airplane(false);
adb("reverse", "tcp:3009", "tcp:3009");
await fetch(`${OFFICE}/office/reset`, { method: "POST" });
shell(`pm clear ${APP}; pm grant ${APP} android.permission.CAMERA`);
open();
await tap("Continue", 60_000); await tap("Close"); await find("Pick up your day"); await wait(800);
const keys = screen();
for (const digit of "2480") shell(`input tap ${keys.find((n) => n.name === digit).at}`);
await tap("Open this sheet"); await tap("Start driving");
say("signed in, and driving");

airplane(true);
await find(/^I’m here$/); await tap("I’m here"); await tap("Take the before photo"); await wait(1500);
for (let i = 0; i < 4; i++) { // Expo Go asks once, and so does Android.
  const ask = screen().find((n) => /^(Allow the camera|While using the app|Allow)$/i.test(n.name));
  if (ask) shell(`input tap ${ask.at}`);
  await wait(900);
}
await tap("Take the photo"); await tap("Keep this photo"); await wait(1000);
for (let i = 0; i < 3; i++) await tap("main");
say("airplane mode, a photo and three steps");
open();
await find(/^5 copies on this phone/, 30_000);
say("the app was killed and opened again, and has all 5 copies"); // I'm here, the photo and three steps.

await tap("Back to this job"); await tap("Take the after photo"); await wait(2500); await tap("Take the photo"); await tap("Keep this photo"); await wait(1000);
await tap("Get the signature");
const { l, t, r, b } = await find(/^Signature field/), point = (k) => `${Math.round(l + (r - l) * (0.15 + k * 0.6))} ${Math.round(t + (b - t) * (0.5 - Math.sin(k * 14) * 0.28))}`;
shell([`input motionevent DOWN ${point(0)}`, ...Array.from({ length: 26 }, (_, i) => `input motionevent MOVE ${point((i + 1) / 26)}`), `input motionevent UP ${point(1)}`].join("; "));
await tap("Tear off the sheet"); await find(/safe on this phone/); await tap("Back to today");
assert.equal((await day())[0].status, "on_the_way", "the office must not know anything yet");
say("signed and torn off, and the office knows nothing of it");

const back = Date.now();
airplane(false);
let first;
do { await wait(200); [first] = await day(); assert.ok(Date.now() - back < 60_000, "the copies didn’t arrive"); } while (first.status !== "completed" || !(await Promise.all(first.photos.map(async (p) => (await fetch(`${OFFICE}/office/photos/${p.id}`)).ok))).every(Boolean));
assert.equal(first.photos.length, 2);
assert.equal(first.steps.filter((s) => s.done).length, 5);
assert.ok(first.signature.path.split("L").length > 15, "the signature lost its middle");
for (const photo of first.photos) assert.equal((await (await fetch(`${OFFICE}/office/photos/${photo.id}`)).arrayBuffer()).byteLength, photo.bytes);
say(`the office has everything ${((Date.now() - back) / 1000).toFixed(1)} s after the signal`);

airplane(true);
await tap("Open this sheet"); await tap("Start driving"); await find("I’m here");
await fetch(`${OFFICE}/office/jobs/job-40719/cancel`, { method: "POST", body: JSON.stringify({ reason: "The customer called." }) });
airplane(false);
await find("The office cancelled this job", 30_000);
assert.equal((await day())[1].status, "cancelled", "nothing may be overwritten");
shell("input keyevent KEYCODE_BACK"); await wait(500);
await tap("Tell the office I did the work");
for (const end = Date.now() + 15_000; !(await day())[1].afterCancel; await wait(200)) assert.ok(Date.now() < end, "the work didn’t arrive");
say("a job the office had cancelled: asked, then told");
