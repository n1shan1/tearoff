import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import { makeDay, PEOPLE } from "../src/core/day.ts";
import { Office } from "../src/core/office.ts";
import { filePieces, openDisk } from "./disk.ts";

const MOST = 600 * 1024, DIST = join(import.meta.dirname, "../dist");
const KINDS: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png", ".ico": "image/x-icon" };
const RULES = "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'";
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|10\.0\.2\.2)(:\d+)?$/;

async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) { size += (part as Buffer).length; if (size > MOST) return; parts.push(part as Buffer); }
  return Buffer.concat(parts);
}
const json = (res: ServerResponse, status: number, body: unknown) => res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }).end(JSON.stringify(body));

/** HTTP around the office. `key` protects the office's own page; without one, only this computer may open it. */
export function startOffice({ folder, port, host = "127.0.0.1", key }: { folder: string; port: number; host?: string; key?: string }) {
  mkdirSync(folder, { recursive: true });
  const office = new Office({ disk: openDisk(join(folder, "office.db")), pieces: filePieces(join(folder, "photos")), makeDay, people: PEOPLE, newToken: () => randomBytes(32).toString("hex") });
  const mayManage = (req: IncomingMessage, url: URL) => {
    if (!key) return LOCAL.test(req.headers.host ?? "") && (!req.headers.origin || LOCAL.test(new URL(req.headers.origin).host));
    const given = Buffer.from(url.searchParams.get("key") ?? String(req.headers["x-office-key"] ?? "")), wanted = Buffer.from(key);
    return given.length === wanted.length && timingSafeEqual(given, wanted);
  };

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://office"), method = req.method ?? "GET";
      // The scripts, styles and fonts of the office page, from the last build. There is nothing secret in them.
      if (method === "GET" && /^\/(_expo|fonts|assets|favicon\.ico)/.test(url.pathname)) {
        const path = join(DIST, normalize(decodeURIComponent(url.pathname))), kind = KINDS[extname(path)];
        return path.startsWith(DIST) && kind && existsSync(path) && statSync(path).isFile() ? void res.writeHead(200, { "Content-Type": kind, "X-Content-Type-Options": "nosniff" }).end(readFileSync(path)) : json(res, 404, { error: "Not here." });
      }
      if (url.pathname === "/") return void res.writeHead(302, { Location: `/desk${url.search}` }).end();
      if (url.pathname === "/desk" || url.pathname.startsWith("/office")) {
        if (!mayManage(req, url)) return json(res, 403, { error: "This page is for the office." });
        if (url.pathname === "/desk") {
          const page = join(DIST, "desk.html");
          return existsSync(page) ? void res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": RULES, "Referrer-Policy": "no-referrer" }).end(readFileSync(page)) : void res.writeHead(503, { "Content-Type": "text/plain" }).end("The office is running. Its page isn’t built yet: run npm run build once.");
        }
        if (method === "GET" && url.pathname === "/office/day") return json(res, 200, { jobs: office.jobs(), photos: office.complete() });
        if (method === "GET" && url.pathname === "/office/events") {
          res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" }).write(": hello\n\n");
          const off = office.onChange(() => res.write("data: changed\n\n"));
          return void req.on("close", off);
        }
        const photo = /^\/office\/photos\/([\w-]+)$/.exec(url.pathname);
        if (method === "GET" && photo) {
          const bytes = office.photo(photo[1]);
          return bytes ? void res.writeHead(200, { "Content-Type": bytes[0] === 0xff ? "image/jpeg" : "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" }).end(bytes) : json(res, 404, { error: "Not here yet." });
        }
        if (method !== "POST") return json(res, 405, { error: "Not possible." });
        const raw = await readBody(req), body = raw?.length ? JSON.parse(raw.toString()) as { starts?: string; reason?: string } : {};
        const job = /^\/office\/jobs\/([\w-]+)\/(move|cancel)$/.exec(url.pathname);
        try {
          if (url.pathname === "/office/reset") office.reset();
          else if (job?.[2] === "move") office.move(job[1], String(body.starts));
          else if (job?.[2] === "cancel") office.cancel(job[1], String(body.reason ?? ""));
          else return json(res, 404, { error: "Not here." });
        } catch (error) { return json(res, 409, { error: (error as Error).message }); }
        return json(res, 200, {});
      }
      const raw = method === "GET" ? undefined : await readBody(req);
      if (method !== "GET" && !raw) return json(res, 413, { error: "Too large." });
      const isPhoto = method === "PUT", token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization ?? "")?.[1];
      const reply = office.handle({ method, path: url.pathname + url.search, token, ...(isPhoto ? { bytes: new Uint8Array(raw!) } : raw?.length ? { body: JSON.parse(raw.toString()) } : {}) });
      json(res, reply.status, reply.body);
    } catch (error) {
      if (error instanceof SyntaxError) return json(res, 400, { error: "This isn’t JSON." });
      console.error(error);
      if (!res.headersSent) json(res, 500, { error: "Something broke in the office." });
    }
  });
  return new Promise<{ office: Office; port: number; close: () => Promise<void> }>((ready) => server.listen(port, host, () => ready({
    office, port: (server.address() as { port: number }).port,
    close: () => new Promise((done) => { server.close(() => done()); server.closeAllConnections(); }),
  })));
}
