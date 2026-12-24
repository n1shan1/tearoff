import { join, toBytes, toText } from "./bytes.ts";
import type { Disk } from "./disk.ts";
import type { Pieces } from "./office.ts";

/** Photos inside the same storage as everything else. For the practice office on the phone and in the browser. */
export const piecesOn = (disk: Disk): Pieces => {
  type Row = { id: string; text: string; length: number };
  const of = (id: string) => disk.all<Row>("piece").filter((row) => row.id.startsWith(`${id}:`));
  return {
    have: (id) => of(id).reduce((sum, row) => sum + row.length, 0),
    add: (id, from, bytes) => disk.commit([{ table: "piece", id: `${id}:${from}`, body: { id: `${id}:${from}`, text: toText(bytes), length: bytes.length } satisfies Row }]),
    read: (id) => { const rows = of(id); return rows.length ? join(rows.map((row) => toBytes(row.text))) : undefined; },
    clear: () => disk.commit(disk.all<Row>("piece").map(({ id }) => ({ table: "piece", id, gone: true as const }))),
  };
};
