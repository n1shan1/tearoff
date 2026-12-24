// Shows dist/ with the rewrites and headers of vercel.json, so the tests see what a visitor gets.
import { createReadStream, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { createGzip } from "node:zlib";

const root = join(import.meta.dirname, "../dist"), port = Number(process.argv[2] ?? 3012), { headers, rewrites } = JSON.parse(readFileSync(join(import.meta.dirname, "../vercel.json"), "utf8"));
const kinds = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp4": "video/mp4", ".ttf": "font/ttf", ".txt": "text/plain" };
const rules = rewrites.map(({ source, destination }) => ({ test: new RegExp(`^${source.replace(/:(\w+)\(([^)]*)\)/g, "(?<$1>$2)").replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`), to: destination }));
const file = (path) => { try { return statSync(path).isFile() ? path : undefined; } catch { return undefined; } };

createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  for (const { source, headers: list } of headers) if (new RegExp(`^${source}$`).test(path)) for (const { key, value } of list) res.setHeader(key, value);
  const real = join(root, normalize(path));
  let found = file(real) ?? file(`${real.replace(/\/$/, "")}.html`) ?? file(join(real, "index.html"));
  if (!found) for (const { test, to } of rules) { const hit = test.exec(path); if (hit) { path = to.replace(/:(\w+)/g, (_, key) => hit.groups[key]); found = file(join(root, `${path}.html`)); break; } }
  if (!found) { res.statusCode = 404; found = join(root, "+not-found.html"); }
  const kind = kinds[extname(found)] ?? "application/octet-stream", { size } = statSync(found), range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  res.setHeader("Content-Type", kind);
  if (range) { const from = Number(range[1]), to = Math.min(size - 1, Number(range[2] || size - 1)); res.writeHead(206, { "Content-Range": `bytes ${from}-${to}/${size}`, "Content-Length": to - from + 1, "Accept-Ranges": "bytes" }); return createReadStream(found, { start: from, end: to }).pipe(res); }
  if (/text|json|javascript/.test(kind) && /gzip/.test(req.headers["accept-encoding"] ?? "")) { res.setHeader("Content-Encoding", "gzip"); return createReadStream(found).pipe(createGzip()).pipe(res); }
  createReadStream(found).pipe(res);
}).listen(port, () => console.log(`http://localhost:${port}`));
