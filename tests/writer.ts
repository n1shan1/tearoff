// Started by a test and killed while it writes. It prints an id only after the phone said that it is saved.
import { randomUUID } from "node:crypto";
import { openDisk } from "../server/disk.ts";
import { makeDay } from "../src/core/day.ts";
import { Phone } from "../src/core/phone.ts";

const phone = new Phone(openDisk(process.argv[2]), randomUUID);
phone.receive(makeDay("2026-12-24T13:00:00.000Z"), "2026-12-24T13:00:00.000Z");
for (;;) {
  phone.write("job-40718", { kind: "note", text: "One more" });
  process.stdout.write(`${phone.state.copies.at(-1)!.action.id}\n`);
  await new Promise((next) => setImmediate(next));
}
