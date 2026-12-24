import Head from "expo-router/head";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { clock } from "../core/rules.ts";
import { practice } from "../platform/day";
import { office, startOver } from "../platform/setup";
import "../global.css";
import { Desk } from "./desk";
import { hostPhone } from "./host";
import { useHydrated } from "./hydrated";
import css from "./landing.module.css";
import { nearSource } from "./source";
import { Trip } from "./trip";

const source = office && nearSource(office);
const TITLE = "Tearoff, a job sheet app that works without a signal", TEXT = "A phone app for roofers and other field crews. Turn the signal off, finish a job with photos and a signature, and watch it reach the office when the signal is back.";
const ADDRESS = process.env.EXPO_PUBLIC_SITE_URL ?? "";

export function Landing() {
  const on = useSyncExternalStore(practice.subscribe, () => practice.signal !== false, () => true), [tour, setTour] = useState(false), [since, setSince] = useState<string>(), [side, setSide] = useState<"phone" | "office">("phone");
  const ready = useHydrated(), frame = useRef<HTMLIFrameElement>(null), stage = useRef<HTMLDivElement>(null), host = useRef<ReturnType<typeof hostPhone>>(undefined);

  useEffect(() => {
    if (!office || !frame.current) return;
    host.current = hostPhone(frame.current, office, practice, { arrived: (job) => fly(stage.current!, job), tour: setTour });
    return () => host.current?.stop();
  }, []);
  const signal = useCallback((next: boolean) => { practice.set(next); if (!next) setSince(clock(office!.now())); }, []);
  const again = async () => { host.current?.tell({ tearoff: "tour", go: false }); setTour(false); practice.set(true); await startOver(); host.current?.tell({ tearoff: "again" }); };
  const show = async () => {
    if (tour) { host.current?.tell({ tearoff: "tour", go: false }); return setTour(false); }
    setSide("phone"); setTour(true); signal(false);
    requestAnimationFrame(() => { const phone = frame.current!.parentElement!, { top, bottom } = phone.getBoundingClientRect(); if (top < 0 || bottom > innerHeight) phone.scrollIntoView({ block: "center" }); });
    host.current?.tell({ tearoff: "tour", go: true });
  };
  // When the tour is over, the signal comes back, and the copies go to the office.
  const was = useRef(false);
  useEffect(() => { if (was.current && !tour && !on) { const back = setTimeout(() => { setSide("office"); practice.set(true); }, 1500); was.current = tour; return () => clearTimeout(back); } was.current = tour; }, [tour, on]);

  return (
    <div className={css.page} data-signal={on ? "on" : "off"}>
      <Head>
        <title>{TITLE}</title><meta name="description" content={TEXT} /><meta property="og:title" content={TITLE} /><meta property="og:description" content={TEXT} /><meta property="og:type" content="website" />
        <meta property="og:image" content={`${ADDRESS}/card.jpg`} /><meta name="twitter:card" content="summary_large_image" />{ADDRESS && <link rel="canonical" href={ADDRESS} />}<link rel="apple-touch-icon" href="/apple.png" />
      </Head>
      <a className={css.skip} href="#papers">Skip the demo</a>
      <header className={css.top}><b>Tearoff</b><p>Concept project. Harrow &amp; Pike Roofing and its customers are invented.</p></header>
      <main>
        <div className={css.hero} ref={stage}>
          <div className={css.intro}>
            <h1>No signal. Nothing lost.</h1>
            <p>Tearoff is the job sheet for people who work on roofs, in cellars and at the end of long driveways. Turn the signal off, finish a job on the phone, and watch what the office gets.</p>
            <button type="button" role="switch" aria-checked={on} aria-label="Signal" className={css.switch} onClick={() => signal(!on)}><span className={css.bars} aria-hidden>{[1, 2, 3, 4].map((i) => <i key={i} />)}</span><span>{on ? "Signal" : "No signal"}</span><span className={css.track} aria-hidden /></button>
            <p className={css.buttons}><button type="button" className={css.main} onClick={() => void show()} disabled={!ready}>{tour ? "Stop, I’ll do it" : "Show me one job"}</button><button type="button" className={css.quiet} onClick={() => void again()}>Start over</button></p>
          </div>
          <div className={css.sides} role="group" aria-label="Which side to show">{(["phone", "office"] as const).map((s) => <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{s === "phone" ? "The phone" : "The office"}</button>)}</div>
          <div className={css.phone} data-shown={side === "phone"} data-phone>{/* The phone needs this page’s office, so it starts after it. */}<iframe ref={frame} src={ready ? "/today" : undefined} title="The Tearoff app on a phone, ready to use" /></div>
          <div className={css.office} data-shown={side === "office"}><Desk source={source} news={on ? "In touch with Theo’s phone" : `No news from Theo${since ? ` since ${since}` : ""}`} /></div>
        </div>

        <section id="papers" className={css.papers}>
          <h2>The paper says where the work is</h2>
          <p>A work order pad has a white sheet and a yellow copy. Tearoff keeps that habit, so nobody has to read a sync icon.</p>
          <ul>
            <li><b>White</b><span>The office has it.</span></li>
            <li><b>Yellow</b><span>It’s only on this phone, for now.</span></li>
            <li><b>Pink</b><span>The office changed something. Read it before you go on.</span></li>
          </ul>
        </section>

        <section className={css.wrong}>
          <h2>What can go wrong on the way</h2>
          <p>Everything a technician taps is on the phone’s disk before the screen shows it. Then it goes to the office, one copy after the other. Pick a problem and see what happens.</p>
          <Trip />
        </section>

        <section className={css.proof}>
          <div className={css.film}><video src="/airplane.mp4" poster="/airplane.jpg" width={540} height={1170} controls muted playsInline preload="none" aria-label="Screen recording: a job is finished in airplane mode, the app is killed and opened again, and the copies reach the office" /></div>
          <div>
            <h2>The same in airplane mode</h2>
            <p>This is the app on an Android 13 emulator, talking to a real server. Airplane mode goes on, a job gets done, the app is killed and opened again. Then the signal comes back.</p>
            <h3>What the tests do to it</h3>
            <ul>
              <li><b>Cut the line in about half of all requests, through 1,600 random events.</b> Every note arrived once, and in order.</li>
              <li><b>Kill the app while it writes.</b> Every entry it had confirmed was there again.</li>
              <li><b>Break a photo in the middle.</b> It went on from there, and no piece was sent twice.</li>
              <li><b>Restart the server during a job.</b> The phone waited, then sent the rest.</li>
            </ul>
          </div>
        </section>

        <section className={css.limits}>
          <h2>What it doesn’t do</h2>
          <p>It has no route planning, no payroll, and it doesn’t follow anyone around: it never asks for the phone’s location. It ran on an Android emulator and in browsers. It hasn’t been tried on an iPhone, so there is no claim that it works there. In this web version the camera is a sample picture, and everything stays in this browser tab.</p>
        </section>
      </main>
      <footer className={css.foot}><p>Built by Nishant Dev. See <a href="https://www.nishantdev.online">the other projects</a>, or the website of the <a href="https://harrow.nishantdev.online">roofers in this story</a>.</p></footer>
    </div>
  );
}

/** A copy goes over: it leaves the phone yellow and arrives white, on the row of its job. */
function fly(stage: HTMLElement, job: string) {
  const phone = stage.querySelector("[data-phone]"), row = stage.querySelector(`[data-job="${job}"]`);
  if (!phone || !row || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = stage.getBoundingClientRect(), a = phone.getBoundingClientRect(), b = row.getBoundingClientRect();
  if (!a.width || !b.width) return; // On a small screen only one of them is there.
  const sheet = Object.assign(document.createElement("div"), { className: css.sheet, ariaHidden: "true" }), x = a.right - box.left - 60, y = a.top - box.top + a.height * 0.4;
  stage.append(sheet);
  sheet.animate([
    { transform: `translate(${x}px, ${y}px) rotate(-6deg)`, background: "#ffe04a" },
    { transform: `translate(${(x + b.left - box.left) / 2 + 20}px, ${Math.min(y, b.top - box.top) - 40}px) rotate(5deg)`, background: "#ffe04a", offset: 0.55 },
    { transform: `translate(${b.left - box.left + 24}px, ${b.top - box.top + 6}px) rotate(0deg)`, background: "#ffffff" },
  ], { duration: 620, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "forwards" }).finished.finally(() => sheet.remove());
}
