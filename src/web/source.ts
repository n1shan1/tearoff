import type { Office } from "../core/office.ts";
import type { Job } from "../core/types.ts";

export interface DeskState { jobs: readonly Job[]; /** The addresses of the photos that have arrived completely. */ photos: Readonly<Record<string, string>> }
export const NOTHING: DeskState = { jobs: [], photos: {} };

/** What the desk needs from an office, wherever that office runs. */
export interface Source {
  state: () => DeskState;
  subscribe: (tell: () => void) => () => void;
  move: (id: string, starts: string) => Promise<void>;
  cancel: (id: string, reason: string) => Promise<void>;
  reset: () => Promise<void>;
}

function keep(first: DeskState) {
  let state = first;
  const listeners = new Set<() => void>();
  return { state: () => state, set: (next: DeskState) => { state = next; listeners.forEach((tell) => tell()); }, subscribe: (tell: () => void) => { listeners.add(tell); return () => void listeners.delete(tell); } };
}

/** The practice office, in this tab. */
export function nearSource(office: Office): Source {
  const known: Record<string, string> = {}, look = (): DeskState => ({ jobs: office.jobs(), photos: Object.fromEntries(office.complete().map((id) => [id, (known[id] ??= URL.createObjectURL(new Blob([office.photo(id)!], { type: "image/jpeg" })))])) });
  const { set, ...rest } = keep(look());
  office.onChange(() => set(look()));
  return { ...rest, move: async (id, starts) => office.move(id, starts), cancel: async (id, reason) => office.cancel(id, reason), reset: async () => office.reset() };
}

/** A real office behind this page's address: server/main.ts. */
export async function farSource(key: string): Promise<Source> {
  const headers = { "X-Office-Key": key }, query = key && `?key=${encodeURIComponent(key)}`;
  const load = async (): Promise<DeskState> => {
    const reply = await fetch("/office/day", { headers });
    if (!reply.ok) throw new Error("No office here");
    const { jobs, photos } = (await reply.json()) as { jobs: Job[]; photos: string[] };
    return { jobs, photos: Object.fromEntries(photos.map((id) => [id, `/office/photos/${id}${query}`])) };
  };
  const { set, ...rest } = keep(await load()), news = new EventSource(`/office/events${query}`);
  news.onopen = news.onmessage = () => void load().then(set, () => {}); // Also when the line opens again: something may have happened in between.
  const post = async (path: string, body: object = {}) => {
    const reply = await fetch(`/office/${path}`, { method: "POST", headers, body: JSON.stringify(body) });
    if (!reply.ok) throw new Error(((await reply.json()) as { error: string }).error);
  };
  return { ...rest, move: (id, starts) => post(`jobs/${id}/move`, { starts }), cancel: (id, reason) => post(`jobs/${id}/cancel`, { reason }), reset: () => post("reset") };
}
