import { useEffect, useState, useSyncExternalStore } from "react";
import { clock } from "../core/rules.ts";
import type { Job } from "../core/types.ts";
import { STATUS } from "../parts/words";
import css from "./desk.module.css";
import { NOTHING, type Source } from "./source";

const over = (job: Job) => job.status === "completed" || job.status === "cancelled";
const same = (a: Job | undefined, b: Job) => JSON.stringify({ ...a, starts: 0, change: 0, version: 0 }) === JSON.stringify({ ...b, starts: 0, change: 0, version: 0 });
const later = (job: Job) => new Date(Date.parse(job.starts) + 90 * 60_000).toISOString();

/** The office's side: one row for each sheet, and the row that changed last lies open. */
export function Desk({ source, news, level = 2 }: { source?: Source; news?: string; level?: 1 | 2 }) {
  const { jobs, photos } = useSyncExternalStore(source?.subscribe ?? (() => () => {}), source?.state ?? (() => NOTHING), () => NOTHING), [chosen, setOpen] = useState<string | null>(), [problem, setProblem] = useState<string>();
  const Title = `h${level}` as const, open = chosen === undefined ? jobs.find((job) => !over(job))?.id : chosen;
  useEffect(() => {
    if (!source) return;
    let before = source.state().jobs;
    return source.subscribe(() => {
      const now = source.state().jobs, changed = now.find((job) => !same(before.find((b) => b.id === job.id), job));
      before = now;
      if (changed) setOpen(changed.id);
    });
  }, [source]);
  const act = (work: Promise<void>) => work.then(() => setProblem(undefined), (error: Error) => setProblem(error.message));
  return (
    <section className={css.desk} aria-label="The office">
      <header className={css.head}><Title>The office</Title><p aria-live="polite">{problem ?? news}</p></header>
      <ul className={css.rows}>
        {jobs.map((job) => (
          <li key={job.id} data-job={job.id} className={css.row} data-state={job.status}>
            <button type="button" className={css.line} aria-expanded={open === job.id} onClick={() => setOpen(open === job.id ? null : job.id)}>
              <span className={css.time}>{clock(job.starts)}</span>
              <span className={css.what}><b>{job.service}</b><span>{job.customer.name}</span></span>
              <span className={css.status}>{STATUS[job.status]}{job.afterCancel && ", after you cancelled"}</span>
            </button>
            {open === job.id && source && <Sheet job={job} photos={photos} source={source} act={act} />}
          </li>
        ))}
        {!jobs.length && Array.from({ length: 5 }, (_, i) => <li key={i} className={css.row} aria-hidden><div className={css.line} /></li>)}
      </ul>
    </section>
  );
}

function Sheet({ job, photos, source, act }: { job: Job; photos: Readonly<Record<string, string>>; source: Source; act: (work: Promise<void>) => void }) {
  const done = job.steps.filter((s) => s.done).length;
  return (
    <div className={css.sheet}>
      <div className={css.facts}>
        <p><span className={css.number}>{job.number}</span> {job.address.street}</p>
        <p>{done} of {job.steps.length} steps done</p>
        {job.notes.map((note) => <p key={note.id}>“{note.text}”, {clock(note.at)}</p>)}
        {job.change?.kind === "cancelled" && <p className={css.pink}>You cancelled it at {clock(job.change.at)}.{job.afterCancel && (job.status === "completed" ? " The work had been done by then." : " The work had started by then.")}</p>}
        {job.signature && <figure className={css.signed}><svg viewBox="0 0 320 130" role="img" aria-label={`Signature of ${job.signature.name}`}><path d={job.signature.path} /></svg><figcaption>{job.signature.name}, {clock(job.signature.at)}</figcaption></figure>}
        {!over(job) && <p className={css.actions}><button type="button" onClick={() => act(source.move(job.id, later(job)))}>Move it to {clock(later(job))}</button><button type="button" onClick={() => act(source.cancel(job.id, "The customer called. It can wait until spring."))}>Cancel the job</button></p>}
      </div>
      {job.photos.length > 0 && <div className={css.photos}>{job.photos.map(({ id, stage }) => <figure key={id} className={css.photo}>{photos[id] ? <img src={photos[id]} alt="" /> : <span>On its way</span>}<figcaption>{stage === "before" ? "Before" : "After"}</figcaption></figure>)}</div>}
    </div>
  );
}
