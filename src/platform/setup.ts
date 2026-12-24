import { Asset } from "expo-asset";
import { randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { addNetworkStateListener } from "expo-network";
import { deleteItemAsync, getItem, setItem } from "expo-secure-store";
import { openDatabaseSync } from "expo-sqlite";
import { AppState } from "react-native";
import { makeDay, PEOPLE } from "../core/day.ts";
import { SqlDisk } from "../core/disk.ts";
import { Office } from "../core/office.ts";
import { Phone } from "../core/phone.ts";
import { piecesOn } from "../core/pieces.ts";
import { Sync } from "../core/sync.ts";
import { webWire } from "../core/wire.ts";
import { nearWire, Practice, PracticeClock } from "./practice.ts";

const disk = (name: string) => {
  const db = openDatabaseSync(name);
  return new SqlDisk({ exec: (sql) => db.execSync(sql), run: (sql, values) => void db.runSync(sql, values), all: (sql, values) => db.getAllSync<{ body: string }>(sql, values) });
};
const SERVER = process.env.EXPO_PUBLIC_OFFICE_URL, TOKEN = "office-token", EVERY = 15_000;

const own = SERVER ? undefined : disk("practice-office.db");
export const practice = own ? new Practice(own.get("meta", "signal") ?? true, (signal) => own.commit([{ table: "meta", id: "signal", body: signal }])) : new Practice(undefined);
const clock = own && new PracticeClock(() => own.get<string>("meta", "began"), (began) => own.commit([{ table: "meta", id: "began", body: began }]));
export const office = own && clock && new Office({ disk: own, pieces: piecesOn(own), makeDay, people: PEOPLE, newToken: randomUUID, now: clock.now });
export const phone = new Phone(disk("phone.db"), randomUUID, clock?.now);
export const sync = new Sync(phone, SERVER ? webWire(SERVER) : nearWire(office!, practice), async (photo, from, length) => {
  const handle = new File(photo.uri).open();
  try { handle.offset = from; return await handle.readBytes(length); } finally { handle.close(); }
});
sync.token = getItem(TOKEN) ?? undefined;

export async function signIn(pin: string) {
  const answer = await sync.signIn(pin);
  if ("token" in answer) setItem(TOKEN, answer.token);
  return "error" in answer ? answer.error : undefined;
}
export async function signOut() { await deleteItemAsync(TOKEN); sync.token = undefined; phone.clear(); tidy(); }

/** Deletes the files of photos that this phone doesn’t need any more. */
function tidy() {
  const folder = new Directory(Paths.document, "photos"), needed = new Set(phone.state.photos.map((p) => p.uri));
  if (folder.exists) for (const file of folder.list()) if (file instanceof File && !needed.has(file.uri)) file.delete();
}

/** Puts everything back to the morning of the practice day. */
export async function startOver() { clock?.restart(); office?.reset(); await signOut(); }

/** Tries again when there may be a way through: the signal returns, the app opens, or some time has passed. */
export function keepGoing() {
  const net = addNetworkStateListener(({ isConnected }) => { if (isConnected) void sync.wake(); else sync.lost(); });
  const open = AppState.addEventListener("change", (state) => { if (state === "active") void sync.wake(); });
  const every = setInterval(() => { if (AppState.currentState === "active") void sync.kick(); }, EVERY);
  const off = practice.subscribe(() => { if (practice.signal) void sync.wake(); });
  const heard = office?.onChange(() => void sync.kick());
  tidy();
  void sync.kick();
  return () => { net.remove(); open.remove(); clearInterval(every); off(); heard?.(); };
}

/** Makes the photo smaller and moves it to where the system never cleans up. It stays there until the office has it. */
export async function keepPhoto(uri: string) {
  const small = await manipulateAsync(uri, [{ resize: { width: 1200 } }], { compress: 0.7, format: SaveFormat.JPEG });
  const folder = new Directory(Paths.document, "photos"), id = randomUUID();
  folder.create({ idempotent: true, intermediates: true });
  const file = new File(folder, `${id}.jpg`);
  await new File(small.uri).copy(file);
  return { id, uri: file.uri, bytes: file.size };
}
export async function samplePhoto(asset: number) {
  const { localUri } = await Asset.fromModule(asset).downloadAsync();
  return localUri!;
}
