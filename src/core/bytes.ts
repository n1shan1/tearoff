const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const VALUES = Object.fromEntries([...LETTERS].map((c, i) => [c, i]));

/** Bytes as text and back. Written out because the phone, the browser and the server share no built-in way that is fast on all three. */
export function toText(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += LETTERS[n >> 18] + LETTERS[(n >> 12) & 63] + (i + 1 < bytes.length ? LETTERS[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? LETTERS[n & 63] : "=");
  }
  return out;
}
export function toBytes(text: string): Uint8Array<ArrayBuffer> {
  const clean = text.replace(/=+$/, ""), out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  for (let i = 0, at = 0; i < clean.length; i += 4) {
    const n = (VALUES[clean[i]] << 18) | ((VALUES[clean[i + 1]] ?? 0) << 12) | ((VALUES[clean[i + 2]] ?? 0) << 6) | (VALUES[clean[i + 3]] ?? 0);
    for (const shift of [16, 8, 0]) if (at < out.length) out[at++] = (n >> shift) & 255;
  }
  return out;
}
export function join(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
