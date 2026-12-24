import type { Wire } from "./sync.ts";

const PATIENCE = 15_000;

/** Questions over HTTP. A line that hangs counts as no line. */
export const webWire = (base: string): Wire => async ({ method, path, body, bytes, token }) => {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const reply = await fetch(base + path, {
      method, signal: stop.signal,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(bytes ? { "Content-Type": "application/octet-stream" } : body !== undefined && { "Content-Type": "application/json" }) },
      body: bytes ? (bytes as Uint8Array<ArrayBuffer>) : body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: reply.status, body: await reply.json() };
  } finally { clearTimeout(timer); }
};
