import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { SqlDisk, type Sql } from "../src/core/disk.ts";
import type { Pieces } from "../src/core/office.ts";

export function openSql(path: string): Sql & { close(): void } {
  const db = new DatabaseSync(path);
  return { exec: (sql) => db.exec(sql), run: (sql, values) => void db.prepare(sql).run(...values), all: (sql, values) => db.prepare(sql).all(...values) as { body: string }[], close: () => db.close() };
}
export const openDisk = (path: string) => new SqlDisk(openSql(path));

/** Each photo is one file that grows piece by piece. */
export function filePieces(folder: string): Pieces {
  mkdirSync(folder, { recursive: true });
  const at = (id: string) => { if (!/^[\w-]+$/.test(id)) throw new Error("Not a photo id"); return join(folder, id); };
  return {
    have: (id) => (existsSync(at(id)) ? statSync(at(id)).size : 0),
    add: (id, _, bytes) => appendFileSync(at(id), bytes, { flush: true }),
    read: (id) => (existsSync(at(id)) ? new Uint8Array(readFileSync(at(id))) : undefined),
    clear: () => { rmSync(folder, { recursive: true, force: true }); mkdirSync(folder, { recursive: true }); },
  };
}
