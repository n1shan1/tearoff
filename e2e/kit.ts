import AxeBuilder from "@axe-core/playwright";
import { expect, type FrameLocator, type Page } from "@playwright/test";

export type Screen = Page | FrameLocator;
export const press = (screen: Screen, name: string | RegExp) => screen.getByRole("button", { name, exact: typeof name === "string" }).last().click();
export const signIn = async (page: Page) => { await page.goto("/today"); for (const digit of "2480") await press(page, digit); await expect(page.getByText("Open this sheet")).toBeVisible(); };

/** The first job, up to the signature. */
export async function work(screen: Screen) {
  await press(screen, "Open this sheet"); await press(screen, "Start driving"); await press(screen, "I’m here");
  await press(screen, "Take the before photo"); await press(screen, "Take the photo"); await press(screen, "Keep this photo");
  for (const step of ["Ladder tied off at the top", "Old flashing off, wood checked for rot", "New step and counter flashing in"]) await press(screen, step);
  await press(screen, "Take the after photo"); await press(screen, "Take the photo"); await press(screen, "Keep this photo");
  await press(screen, "Get the signature");
}
export async function draw(page: Page, screen: Screen = page) {
  const field = screen.getByLabel(/^Signature field/);
  await expect(field).toBeVisible(); await page.waitForTimeout(450); // The screen slides in.
  const { x, y, width, height } = (await field.boundingBox())!;
  await page.mouse.move(x + width * 0.2, y + height * 0.5); await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(x + width * (0.2 + i * 0.03), y + height * (0.5 - Math.sin(i) * 0.25));
  await page.mouse.up();
  await expect(screen.getByLabel("Signature field, signed")).toBeVisible();
}
export const problems = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.failureSummary?.split("\n")[1] ?? ""}`).join(" | ")}`);
export const tooWide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
export function listen(page: Page) {
  const heard: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") heard.push(m.text()); }); page.on("pageerror", (e) => heard.push(e.message));
  return heard;
}
