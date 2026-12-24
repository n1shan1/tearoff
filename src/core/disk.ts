/** Where things are kept. A commit is saved whole or not at all. */
export type Change = { table: string; id: string; body: unknown } | { table: string; id: string; gone: true };
export interface Disk {
  /** Every row of a table, in the order it was first written. */
  all<T>(table: string): T[];
  get<T>(table: string, id: string): T | undefined;
  commit(changes: readonly Change[]): void;
}

/** Keeps tables as JSON behind two functions: in memory for tests, in the tab's storage for the web demo. */
export class TextDisk implements Disk {
  #tables: Record<string, [id: string, body: unknown][]>;
  #write: (text: string) => void;
  constructor(text: string | null = null, write: (text: string) => void = () => {}) {
    this.#tables = text ? JSON.parse(text) : {};
    this.#write = write;
  }
  all<T>(table: string) { return (this.#tables[table] ?? []).map(([, body]) => body as T); }
  get<T>(table: string, id: string) { return this.#tables[table]?.find((row) => row[0] === id)?.[1] as T | undefined; }
  commit(changes: readonly Change[]) {
    const next = { ...this.#tables };
    for (const change of changes) {
      const rows = next[change.table] ?? [], at = rows.findIndex((row) => row[0] === change.id);
      if ("gone" in change) next[change.table] = rows.filter((_, i) => i !== at);
      else next[change.table] = at < 0 ? [...rows, [change.id, change.body]] : rows.map((row, i) => (i === at ? [change.id, change.body] : row));
    }
    this.#write(JSON.stringify(next)); // Throws when the storage is full. Then nothing has changed.
    this.#tables = next;
  }
}

/** The few things both SQLite libraries can do: expo-sqlite on the phone, node:sqlite on the server and in the tests. */
export interface Sql {
  exec(sql: string): void;
  run(sql: string, values: (string | number)[]): void;
  all(sql: string, values: (string | number)[]): { body: string }[];
}

export class SqlDisk implements Disk {
  #sql: Sql;
  #known = new Set<string>();
  constructor(sql: Sql) {
    this.#sql = sql;
    // FULL waits until the data is on the disk, so a flat battery can't lose a note that the screen shows as saved.
    sql.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;");
  }
  #table(name: string) {
    if (!/^[a-z_]+$/.test(name)) throw new Error(`Not a table name: ${name}`);
    if (!this.#known.has(name)) this.#sql.exec(`CREATE TABLE IF NOT EXISTS ${name} (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, body TEXT NOT NULL)`);
    this.#known.add(name);
    return name;
  }
  all<T>(table: string) { return this.#sql.all(`SELECT body FROM ${this.#table(table)} ORDER BY seq`, []).map((row) => JSON.parse(row.body) as T); }
  get<T>(table: string, id: string) {
    const [row] = this.#sql.all(`SELECT body FROM ${this.#table(table)} WHERE id = ?`, [id]);
    return row && (JSON.parse(row.body) as T);
  }
  commit(changes: readonly Change[]) {
    changes.forEach((c) => this.#table(c.table));
    this.#sql.exec("BEGIN IMMEDIATE");
    try {
      for (const c of changes) {
        if ("gone" in c) this.#sql.run(`DELETE FROM ${c.table} WHERE id = ?`, [c.id]);
        else this.#sql.run(`INSERT INTO ${c.table} (id, body) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET body = excluded.body`, [c.id, JSON.stringify(c.body)]);
      }
      this.#sql.exec("COMMIT");
    } catch (error) {
      this.#sql.exec("ROLLBACK");
      throw error;
    }
  }
}
