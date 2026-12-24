import { join, toBytes, toText } from "../core/bytes.ts";
import { makeDay, PEOPLE } from "../core/day.ts";
import { TextDisk } from "../core/disk.ts";
import { Office, type Ask, type Reply } from "../core/office.ts";
import { Phone } from "../core/phone.ts";
import { piecesOn } from "../core/pieces.ts";
import { Sync, type Wire } from "../core/sync.ts";
import { startTour, stopTour } from "../web/tour.ts";
import { nearWire, Practice, PracticeClock } from "./practice.ts";

/* The web demo. Everything stays in this tab: the phone's storage, the office's storage, and the line between them. */

const here = typeof window !== "undefined", id = () => crypto.randomUUID();
const store = (name: string) => new TextDisk(here ? sessionStorage.getItem(name) : null, (text) => { if (here) sessionStorage.setItem(name, text); });
/** Inside the picture of a phone, the office is on the page around it. */
export const framed = here && window.parent !== window;

export const practice = new Practice(!here || sessionStorage.getItem("signal") !== "off", (on) => sessionStorage.setItem("signal", on ? "on" : "off"));
/** Both frames read the same storage, so the phone and the office have the same time. */
const clock = new PracticeClock(() => (here ? sessionStorage.getItem("began") : undefined), (began) => { if (here) sessionStorage.setItem("began", began); });
const makeOffice = () => { const disk = store("office"); return new Office({ disk, pieces: piecesOn(disk), makeDay, people: PEOPLE, newToken: id, now: clock.now }); };
export const office = here && !framed ? makeOffice() : undefined;
export const phone = new Phone(store("phone"), id, clock.now);

const waiting = new Map<number, (reply?: Reply) => void>();
let count = 0;
const frameWire: Wire = (ask) => new Promise((done, fail) => {
  const n = ++count;
  waiting.set(n, (reply) => { waiting.delete(n); if (reply) done(reply); else fail(new Error("No signal")); });
  window.parent.postMessage({ tearoff: "ask", n, ask }, location.origin);
});
export type FromOffice = { tearoff: "reply"; n: number; reply?: Reply } | { tearoff: "signal"; on: boolean } | { tearoff: "changed" } | { tearoff: "again" } | { tearoff: "tour"; go: boolean };
export type FromPhone = { tearoff: "ask"; n: number; ask: Ask } | { tearoff: "hello" } | { tearoff: "signal"; on: boolean } | { tearoff: "tour"; go: boolean };

export const sync = new Sync(phone, office ? nearWire(office, practice) : frameWire, async (photo, from, length) => toBytes(photo.uri.slice(photo.uri.indexOf(",") + 1)).slice(from, from + length));
sync.token = (here && sessionStorage.getItem("token")) || undefined;

export async function signIn(pin: string) {
  const answer = await sync.signIn(pin);
  if ("token" in answer) sessionStorage.setItem("token", answer.token);
  return "error" in answer ? answer.error : undefined;
}
export async function signOut() { sessionStorage.removeItem("token"); sync.token = undefined; phone.clear(); }

/** Puts everything back to the morning of the practice day. */
export async function startOver() { clock.restart(); office?.reset(); await signOut(); }

export function keepGoing() {
  const heard = (e: MessageEvent<FromOffice>) => {
    if (e.origin !== location.origin || e.source !== window.parent) return;
    if (e.data?.tearoff === "reply") waiting.get(e.data.n)?.(e.data.reply);
    if (e.data?.tearoff === "signal" && practice.signal !== e.data.on) practice.set(e.data.on);
    if (e.data?.tearoff === "changed" && practice.signal) void sync.kick();
    if (e.data?.tearoff === "again") void signOut().then(() => location.replace("/today"));
    if (e.data?.tearoff === "tour") { if (e.data.go) void startTour().then(() => window.parent.postMessage({ tearoff: "tour", go: false }, location.origin)); else stopTour(); }
  };
  if (framed) { addEventListener("message", heard); window.parent.postMessage({ tearoff: "hello" }, location.origin); if (!sync.token) void signIn(PEOPLE[0].pin); }
  const off = practice.subscribe(() => {
    if (framed) window.parent.postMessage({ tearoff: "signal", on: practice.signal }, location.origin);
    void sync.wake();
  });
  const change = office?.onChange(() => { if (practice.signal) void sync.kick(); });
  void sync.kick();
  return () => { removeEventListener("message", heard); off(); change?.(); };
}

/** A picture as text, because the tab's storage holds nothing else. */
export async function keepPhoto(uri: string) {
  const picture = await createImageBitmap(await (await fetch(uri)).blob()), width = Math.min(660, picture.width), height = Math.round((picture.height * width) / picture.width);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  canvas.getContext("2d")!.drawImage(picture, 0, 0, width, height);
  const blob = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("No picture"))), "image/jpeg", 0.6));
  const bytes = join([new Uint8Array(await blob.arrayBuffer())]);
  return { id: id(), uri: `data:image/jpeg;base64,${toText(bytes)}`, bytes: bytes.length };
}
export async function samplePhoto(asset: number | string | { uri: string }) { return typeof asset === "object" ? asset.uri : String(asset); }
