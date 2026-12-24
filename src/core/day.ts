import type { Job, Step } from "./types.ts";

/** Concept data. Harrow & Pike, its customers and their streets are invented, and the phone numbers can't be called. */
export const PEOPLE = [{ id: "theo", name: "Theo Marsh", pin: "2480" }] as const;

const before: Step = { id: "before", text: "Photo before you start", required: true, photo: "before", done: false };
const after: Step = { id: "after", text: "Photo when you’re done", required: true, photo: "after", done: false };
const step = (id: string, text: string, required = true): Step => ({ id, text, required, done: false });

interface Plan { number: number; time: [hour: number, minute: number]; minutes: number; service: string; customer: string; phone: string; street: string; request: string; access?: string; steps: Step[] }
const DAY: Plan[] = [
  { number: 40718, time: [8, 0], minutes: 90, service: "Chimney flashing", customer: "Marguerite Dell", phone: "(614) 555-0142", street: "18 Alder Court",
    request: "There’s a brown stain on the bedroom ceiling, next to the chimney. It grows after every storm.", access: "Side gate is open. The dog is friendly and loud.",
    steps: [before, step("ladder", "Ladder tied off at the top"), step("old", "Old flashing off, wood checked for rot"), step("new", "New step and counter flashing in"), step("hose", "Hose test, ten minutes", false), after] },
  { number: 40719, time: [10, 0], minutes: 60, service: "Slipped slates", customer: "Owen Prather", phone: "(614) 555-0117", street: "241 Quarry Lane",
    request: "Three slates are in the flower bed. I think more are loose near the top.",
    steps: [before, step("ladder", "Ladder tied off at the top"), step("tap", "Tap the slates around the gap, mark the loose ones"), step("hooks", "New slates on copper hooks"), after] },
  { number: 40720, time: [12, 30], minutes: 45, service: "Gutter repair", customer: "Rosa Lindqvist", phone: "(614) 555-0163", street: "7 Miller’s Reach",
    request: "Water runs over the corner above the front door, right where people stand.",
    steps: [before, step("clear", "Gutter cleared, downspout runs"), step("joint", "Corner joint cleaned and sealed"), step("fall", "Water runs to the outlet", false), after] },
  { number: 40721, time: [14, 30], minutes: 60, service: "Storm inspection", customer: "Arun Pillai", phone: "(614) 555-0128", street: "93 Tern Street",
    request: "The insurer wants pictures before Friday. We had the hail on Tuesday.", access: "Call from the driveway. The bell is broken.",
    steps: [before, step("slopes", "All four slopes walked or seen from the ladder"), step("marks", "Hail marks counted in a ten-foot square"), step("inside", "Attic checked for wet wood", false), after] },
  { number: 40722, time: [16, 0], minutes: 60, service: "Skylight leak", customer: "Hanna Voss", phone: "(614) 555-0185", street: "5 Beacon Hill Road",
    request: "It drips on the stairs, but only when the wind comes from the west.",
    steps: [before, step("ladder", "Ladder tied off at the top"), step("seal", "Old sealant out, frame dry"), step("skirt", "Lower skirt lifted and bedded again"), after] },
];

/** The moment when the clock of the business shows this time, on the business's today. */
export function atWork(now: string, hour: number, minute: number): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(now)).map((p) => [p.type, Number(p.value)]));
  const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute), offset = Math.round((shown - Date.parse(now)) / 900_000) * 900_000;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, hour, minute) - offset).toISOString();
}

export const makeDay = (now: string): Job[] => DAY.map((p) => ({
  id: `job-${p.number}`, number: p.number, service: p.service, customer: { name: p.customer, phone: p.phone }, address: { street: p.street, city: "Dublin, OH 43017" },
  starts: atWork(now, ...p.time), minutes: p.minutes, request: p.request, ...(p.access && { access: p.access }), status: "scheduled", steps: p.steps, notes: [], photos: [], version: 1,
}));
