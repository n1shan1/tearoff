/* "Show me one job": a dot that does a whole job on the phone. It presses the same buttons a hand would, and a real hand stops it. */

let run = 0;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const seen = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("[role]") === el; };
const find = (what: string) => [...document.querySelectorAll<HTMLElement>(what === "main" ? '[data-testid="main"]' : '[role="button"], [role="switch"]')].find((el) => seen(el) && (what === "main" || el.innerText.trim() === what || el.ariaLabel === what));

async function until<T>(look: () => T | undefined | false, turn: number): Promise<T> {
  for (let i = 0; i < 80; i++) { if (turn !== run) throw new Stopped(); const found = look(); if (found) return found; await wait(80); }
  throw new Stopped();
}
class Stopped extends Error {}

export function stopTour() { run++; document.getElementById("finger")?.remove(); }

export async function startTour() {
  stopTour();
  const turn = run, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finger = Object.assign(document.createElement("div"), { id: "finger", ariaHidden: "true" });
  finger.style.cssText = `position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px;border-radius:50%;background:rgba(20,27,86,.28);border:3px solid #fff;box-shadow:0 0 0 2px #141b56;box-sizing:border-box;pointer-events:none;z-index:99;transform:translate(${innerWidth / 2}px,${innerHeight + 40}px);transition:transform ${still ? 0 : 420}ms cubic-bezier(.77,0,.175,1)`;
  document.body.append(finger);
  const byHand = (e: Event) => { if (e.isTrusted) stopTour(); };
  addEventListener("pointerdown", byHand, true);
  const go = (x: number, y: number, small = false) => { finger.style.transform = `translate(${x}px,${y}px) scale(${small ? 0.72 : 1})`; };
  const press = async (what: string) => {
    const el = await until(() => find(what), turn), { left, top, width, height } = el.getBoundingClientRect(), x = left + width / 2, y = top + height / 2;
    go(x, y); await wait(520); go(x, y, true); await wait(110);
    if (turn !== run) throw new Stopped();
    el.click(); go(x, y); await wait(380);
  };
  try {
    if (!location.pathname.endsWith("/today")) { await press("Back to today").catch(() => {}); if (turn !== run) return; }
    for (let i = 0; i < 24; i++) {
      const pad = document.querySelector('[aria-label^="Signature field"]');
      if (pad && seenPad(pad)) { await sign(pad, go); await press("main"); break; }
      await press("main");
    }
    await until(() => /Off the pad/.test(document.body.innerText), turn); await wait(1400);
    await press("Back to today");
  } catch (error) { if (!(error instanceof Stopped)) throw error; } finally { removeEventListener("pointerdown", byHand, true); if (turn === run) stopTour(); }
}

const seenPad = (pad: Element) => pad.getBoundingClientRect().width > 0;

/** A signature with a mouse that isn't there. The field can't tell the difference. */
async function sign(pad: Element, go: (x: number, y: number, small?: boolean) => void) {
  const { left, top, width, height } = pad.getBoundingClientRect(), at = (t: number) => ({ clientX: left + width * (0.16 + t * 0.62), clientY: top + height * (0.52 - Math.sin(t * 21) * 0.26 * (1 - t * 0.65)) });
  const send = (type: string, t: number) => pad.dispatchEvent(new MouseEvent(type, { ...at(t), bubbles: true, cancelable: true, button: 0, buttons: type === "mouseup" ? 0 : 1 }));
  go(at(0).clientX, at(0).clientY); await wait(560);
  send("mousedown", 0);
  for (let i = 1; i <= 60; i++) { send("mousemove", i / 60); go(at(i / 60).clientX, at(i / 60).clientY, true); await wait(16); }
  send("mouseup", 1);
  await wait(300);
}
