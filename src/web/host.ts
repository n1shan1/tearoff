import type { Office } from "../core/office.ts";
import type { Practice } from "../platform/practice.ts";
import type { FromOffice, FromPhone } from "../platform/setup.web.ts";

const SLOW = 260;

/** The page around the phone: it carries the phone's questions to the office, as long as there is a signal. */
export function hostPhone(frame: HTMLIFrameElement, office: Office, practice: Practice, on: { arrived: (job: string) => void; tour: (running: boolean) => void }) {
  const tell = (message: FromOffice) => frame.contentWindow?.postMessage(message, location.origin);
  const pause = () => new Promise((done) => setTimeout(done, SLOW / 2));
  const hear = async ({ origin, source, data }: MessageEvent<FromPhone>) => {
    if (origin !== location.origin || source !== frame.contentWindow || !data?.tearoff) return;
    if (data.tearoff === "hello") tell({ tearoff: "signal", on: practice.signal !== false });
    if (data.tearoff === "signal" && data.on !== practice.signal) practice.set(data.on);
    if (data.tearoff === "tour") on.tour(false);
    if (data.tearoff !== "ask") return;
    const { n, ask } = data;
    if (practice.signal) await pause();
    if (!practice.signal) return tell({ tearoff: "reply", n });
    const reply = office.handle(ask);
    if (ask.path === "/actions" && (reply.body as { outcome?: string }).outcome === "done") on.arrived((ask.body as { job: string }).job);
    await pause();
    tell({ tearoff: "reply", n, reply: practice.signal ? reply : undefined });
  };
  addEventListener("message", hear);
  const off = practice.subscribe(() => tell({ tearoff: "signal", on: practice.signal !== false })), change = office.onChange(() => tell({ tearoff: "changed" }));
  return { tell, stop: () => { removeEventListener("message", hear); off(); change(); } };
}
