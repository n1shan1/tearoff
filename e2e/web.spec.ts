import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { draw, listen, press, problems, tooWide, work } from "./kit";

const side = async (page: import("@playwright/test").Page, name: "The phone" | "The office") => { const b = page.getByRole("button", { name, exact: true }); if (await b.isVisible()) { await b.click(); await page.locator(name === "The phone" ? "[data-phone]" : "section[aria-label='The office']").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" })); } };

test("the tour does a job offline, and the office gets it afterwards", async ({ page }) => {
  const heard = listen(page), phone = page.frameLocator("iframe"), desk = page.getByRole("region", { name: "The office" });
  await page.goto("/"); await expect(phone.getByText("Open this sheet")).toBeVisible();
  await page.getByRole("button", { name: "Show me one job" }).click();
  await expect(page.getByRole("switch", { name: "Signal" })).not.toBeChecked();
  await expect(phone.getByText("Off the pad, and safe on this phone.")).toBeVisible({ timeout: 30_000 });
  await side(page, "The office"); await expect(desk.getByText("Done", { exact: true })).toHaveCount(0); await side(page, "The phone");
  await expect(page.getByRole("switch", { name: "Signal" })).toBeChecked({ timeout: 10_000 });
  await expect(desk.getByText("Done", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(desk.getByRole("img", { name: "Signature of Marguerite Dell" })).toBeVisible();
  await expect(desk.locator("figure img")).toHaveCount(2);
  await expect.poll(() => desk.locator("figure img").evaluateAll((all) => all.every((i) => (i as HTMLImageElement).naturalWidth > 100))).toBe(true);
  expect(heard).toEqual([]);
});

test("doing it by hand, with the switch on the page", async ({ page }) => {
  const phone = page.frameLocator("iframe"), desk = page.getByRole("region", { name: "The office" }), signal = page.getByRole("switch", { name: "Signal" });
  await page.goto("/"); await expect(phone.getByText("Open this sheet")).toBeVisible();
  await signal.focus(); await page.keyboard.press("Space"); await expect(signal).not.toBeChecked();
  await work(phone); await draw(page, phone); await press(phone, "Tear off the sheet"); await press(phone, "Back to today");
  await expect(phone.getByText("8 copies on this phone")).toBeVisible();
  await side(page, "The office"); await expect(desk.getByText(/No news from Theo/)).toBeVisible();
  await signal.click();
  await expect(desk.getByText("Done", { exact: true })).toBeVisible({ timeout: 15_000 });
  await side(page, "The phone"); await expect(phone.getByText("The office has everything")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(phone.getByText("Open this sheet")).toBeVisible(); await expect(phone.getByText("40718")).toBeVisible();
  await side(page, "The office"); await expect(desk.getByText("Done", { exact: true })).toHaveCount(0);
});

test("the desk cancels a job while the phone is out of reach", async ({ page }) => {
  const phone = page.frameLocator("iframe"), desk = page.getByRole("region", { name: "The office" }), signal = page.getByRole("switch", { name: "Signal" });
  await page.goto("/"); await expect(phone.getByText("Open this sheet")).toBeVisible();
  await signal.click(); await press(phone, "Open this sheet"); await press(phone, "Start driving");
  await side(page, "The office"); await desk.getByRole("button", { name: "Cancel the job" }).click(); await expect(desk.getByText("Cancelled", { exact: true })).toBeVisible();
  await signal.click(); await side(page, "The phone");
  await expect(phone.getByRole("heading", { name: "The office cancelled this job" })).toBeVisible({ timeout: 10_000 });
  await press(phone, "Tell the office I did the work");
  await side(page, "The office"); await expect(desk.getByText("On the way, after you cancelled")).toBeVisible();
  await expect(desk.getByText("The work had started by then.", { exact: false })).toBeVisible();
});

test("each problem on the way is explained in words", async ({ page }) => {
  await page.goto("/");
  for (const [name, text] of [["The copy gets lost", "still yellow"], ["The answer gets lost", "saves nothing twice"], ["Half a photo", "No piece is sent twice"], ["The office cancels meanwhile", "Nothing is overwritten"]]) { await page.getByRole("button", { name }).click(); await expect(page.getByText(text)).toBeVisible(); }
});

test("names, contrast and width of the page", async ({ page }) => {
  await page.goto("/"); await expect(page.frameLocator("iframe").getByText("Open this sheet")).toBeVisible();
  await expect(page).toHaveTitle(/Tearoff/); await expect(page.locator('meta[name="description"]')).toHaveCount(1); await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await problems(page)).toEqual([]);
  await page.getByRole("switch", { name: "Signal" }).click(); await page.waitForTimeout(600); expect(await problems(page)).toEqual([]);
  for (const width of [320, 768, 1024, 1280, 1920]) { await page.setViewportSize({ width, height: 800 }); expect(await tooWide(page), `${width}`).toBeLessThanOrEqual(0); }
  for (const path of ["/airplane.mp4", "/airplane.jpg", "/card.jpg", "/apple.png", "/favicon.ico"]) expect((await page.request.get(path)).status(), path).toBe(200);
});

test("with less motion, the tour still gets there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/");
  await expect(page.frameLocator("iframe").getByText("Open this sheet")).toBeVisible();
  await page.getByRole("button", { name: "Show me one job" }).click();
  await expect(page.getByRole("region", { name: "The office" }).getByText("Done", { exact: true })).toBeVisible({ timeout: 35_000 });
});

test("the office page shows the jobs of the real server, and hears from the phone", async ({ page }) => {
  const server = spawn(process.execPath, ["server/main.ts"], { env: { ...process.env, PORT: "0", OFFICE_DATA: mkdtempSync(join(tmpdir(), "tearoff-")) } }), heard = listen(page);
  const base = await new Promise<string>((done) => server.stdout.on("data", (text) => { const at = /http:\/\/localhost:\d+/.exec(String(text)); if (at) done(at[0]); }));
  try {
    await page.goto(base); await expect(page.getByRole("heading", { level: 1, name: "The office" })).toBeVisible(); await expect(page.getByText("Slipped slates")).toBeVisible();
    const { token } = await (await fetch(`${base}/sign-in`, { method: "POST", body: '{"pin":"2480"}' })).json();
    await fetch(`${base}/actions`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: "1", job: "job-40719", at: new Date().toISOString(), saw: 1, kind: "note", text: "Two more are loose" }) });
    await expect(page.getByText("Two more are loose", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Cancel the job" }).click(); await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    expect(await problems(page)).toEqual([]); expect(heard).toEqual([]);
  } finally { server.kill(); }
});

test("the office page without a server explains itself", async ({ page }) => { await page.goto("/desk"); await expect(page.getByText("There is no office at this address")).toBeVisible(); });
