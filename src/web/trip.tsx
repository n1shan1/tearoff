import { useEffect, useRef, useState } from "react";
import css from "./trip.module.css";

type Move = { who: "copy" | "answer"; from: number; to: number; lost?: true };
interface Case { name: string; says: string; then: string; moves: Move[]; end: "white" | "pink" }

/** Places on the line: 0 is the phone, 100 is the office. Each case is something a test does to the real code. */
const CASES: Case[] = [
  { name: "The copy gets lost", says: "The signal drops while a copy is on its way.", then: "The office never answered, so the copy is still yellow. The phone sends it again, and waits a little longer after each try.", moves: [{ who: "copy", from: 0, to: 55, lost: true }, { who: "copy", from: 0, to: 100 }, { who: "answer", from: 100, to: 0 }], end: "white" },
  { name: "The answer gets lost", says: "The office has the copy, but the phone never hears about it.", then: "The phone sends it again under the same number. The office sees that it has this number already, and saves nothing twice.", moves: [{ who: "copy", from: 0, to: 100 }, { who: "answer", from: 100, to: 45, lost: true }, { who: "copy", from: 0, to: 100 }, { who: "answer", from: 100, to: 0 }], end: "white" },
  { name: "Half a photo", says: "A photo travels in pieces, and the line breaks between two of them.", then: "The phone asks the office how much it has, and goes on from there. No piece is sent twice.", moves: [{ who: "copy", from: 0, to: 100 }, { who: "copy", from: 0, to: 40, lost: true }, { who: "answer", from: 100, to: 0 }, { who: "copy", from: 0, to: 100 }], end: "white" },
  { name: "The office cancels meanwhile", says: "The work is done, but the office cancelled the job an hour ago.", then: "Nothing is overwritten. A pink sheet lands on the phone, and the technician decides: tell the office about the work, or keep it.", moves: [{ who: "copy", from: 0, to: 100 }, { who: "answer", from: 100, to: 0 }], end: "pink" },
];

/** The way of a copy from the phone to the office, and four ways in which it can go wrong. */
export function Trip() {
  const [which, setWhich] = useState(0), [turn, setTurn] = useState(0), line = useRef<HTMLDivElement>(null), copy = useRef<HTMLDivElement>(null), answer = useRef<HTMLDivElement>(null), now = CASES[which];
  useEffect(() => {
    const parts = { copy: copy.current!, answer: answer.current! }, still = matchMedia("(prefers-reduced-motion: reduce)").matches, stop = new AbortController();
    const run = async () => {
      if (still) { parts.answer.style.opacity = "1"; parts.answer.style.transform = "none"; parts.copy.style.opacity = "0"; return; }
      parts.copy.style.opacity = parts.answer.style.opacity = "0";
      for (const { who, from, to, lost } of now.moves) {
        const wide = line.current!.clientWidth - parts[who].clientWidth, x = (at: number) => `translateX(${(wide * at) / 100}px)`;
        const go = parts[who].animate([{ transform: x(from), opacity: 1 }, { transform: x(to), opacity: 1 }], { duration: 260 + Math.abs(to - from) * 7, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" });
        stop.signal.addEventListener("abort", () => go.cancel());
        await go.finished;
        const end = parts[who].animate(lost ? [{ transform: x(to), opacity: 1 }, { transform: `${x(to)} translateY(46px) rotate(24deg)`, opacity: 0 }] : [{ transform: x(to), opacity: 1 }, { transform: x(to), opacity: who === "answer" ? 1 : 0 }], { duration: lost ? 420 : 160, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" });
        stop.signal.addEventListener("abort", () => end.cancel());
        await end.finished;
        await new Promise((next) => setTimeout(next, lost ? 520 : 120));
        if (stop.signal.aborted) return;
      }
    };
    parts.answer.style.background = now.end === "pink" ? "#ffa9ba" : "#ffffff"; parts.copy.style.background = "#ffe04a";
    const watch = new IntersectionObserver((changes) => { if (changes.some((one) => one.isIntersecting)) { watch.disconnect(); run().catch(() => {}); } }, { threshold: 0.5 });
    watch.observe(line.current!);
    return () => { watch.disconnect(); stop.abort(); };
  }, [now, turn]);
  return (
    <div className={css.trip}>
      <div role="group" aria-label="What goes wrong" className={css.cases}>
        {CASES.map((c, i) => <button key={c.name} type="button" aria-pressed={i === which} onClick={() => { setWhich(i); setTurn(turn + 1); }}>{c.name}</button>)}
      </div>
      <div>
        <div className={css.stage} aria-hidden>
          <span>Phone</span>
          <div ref={line} className={css.line}><div ref={copy} className={css.paper} data-who="copy">40718</div><div ref={answer} className={css.paper} data-who="answer">{now.end === "pink" ? "Cancelled" : "Got it"}</div></div>
          <span>Office</span>
        </div>
        <div aria-live="polite" className={css.says}><p><b>{now.says}</b></p><p>{now.then}</p></div>
      </div>
    </div>
  );
}
