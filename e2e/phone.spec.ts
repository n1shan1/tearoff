import { expect, test } from "@playwright/test";
import { draw, listen, press, problems, signIn, tooWide, work } from "./kit";

test("a whole job without a signal, and the copies go out when it’s back", async ({ page }) => {
  const heard = listen(page);
  await signIn(page);
  await press(page, /The office has everything/); await page.getByRole("switch", { name: "Signal" }).click();
  await expect(page.getByRole("switch", { name: "Signal" })).not.toBeChecked();
  await press(page, "Back to today");
  await work(page);
  await press(page, "Tear off the sheet"); await expect(page.getByRole("alert")).toHaveText("The customer hasn’t signed yet.");
  await draw(page); await press(page, "Tear off the sheet");
  await expect(page.getByText("Off the pad, and safe on this phone.")).toBeVisible();
  await press(page, "Back to today");
  await expect(page.getByText("8 copies on this phone")).toBeVisible();
  await page.reload();
  await expect(page.getByText("8 copies on this phone")).toBeVisible(); // Closed and opened again.
  await press(page, /8 copies on this phone/);
  await expect(page.getByText("Started driving")).toBeVisible();
  await expect(page.getByText("Signed by Marguerite Dell")).toBeVisible();
  await page.getByRole("switch", { name: "Signal" }).click();
  await expect(page.getByText("Nothing to send")).toBeVisible({ timeout: 15_000 });
  await press(page, "Back to today");
  await expect(page.getByText(/^Signed at/)).toBeVisible();
  expect(heard).toEqual([]);
});

test("a wrong PIN says so, and the next try works", async ({ page }) => {
  await page.goto("/today");
  for (const digit of "1111") await press(page, digit);
  await expect(page.getByText("That PIN isn’t right.")).toBeVisible();
  for (const digit of "2480") await press(page, digit);
  await expect(page.getByText("Open this sheet")).toBeVisible();
});

test("notes stay in order, and steps can be ticked and unticked", async ({ page }) => {
  await signIn(page); await press(page, "Open this sheet");
  await expect(page.getByRole("checkbox", { name: "Ladder tied off at the top" })).toBeDisabled();
  await press(page, "Start driving"); await press(page, "I’m here");
  const ladder = page.getByRole("checkbox", { name: "Ladder tied off at the top" });
  await ladder.click(); await expect(ladder).toBeChecked(); await ladder.click(); await expect(ladder).not.toBeChecked();
  for (const text of ["Copper is short", "Bring two sheets"]) { await page.getByLabel("New note").fill(text); await press(page, "Write it down"); }
  await expect(page.getByText(/Copper is short|Bring two sheets/)).toHaveText([/Copper/, /Bring/]);
});

test("the office moves and cancels a job", async ({ page }) => {
  await signIn(page); await press(page, /The office has everything/);
  await press(page, "Move it");
  await expect(page.getByRole("heading", { name: "The office moved this job" })).toBeVisible();
  await expect(page.getByText("9:30 am").last()).toBeVisible(); await page.waitForTimeout(500);
  expect(await problems(page)).toEqual([]);
  await press(page, "I’ve seen it");
  await page.getByRole("switch", { name: "Signal" }).click();
  await press(page, "Back to today"); await press(page, "Open this sheet"); await press(page, "Start driving"); await press(page, "Back to today"); await press(page, /1 copy on this phone/);
  await press(page, "Cancel it"); await page.getByRole("switch", { name: "Signal" }).click();
  await expect(page.getByText("You had already written 1 copy for it.", { exact: false })).toBeVisible();
  await press(page, "Keep them here, unsent");
  await expect(page.getByText("Kept here on purpose, after a cancellation")).toBeVisible();
});

test("signing out with unsent copies asks first", async ({ page }) => {
  await signIn(page); await press(page, /The office has everything/); await page.getByRole("switch", { name: "Signal" }).click();
  await press(page, "Back to today"); await press(page, "Open this sheet"); await press(page, "Start driving"); await press(page, "Back to today"); await press(page, /1 copy on this phone/);
  await press(page, "Sign out"); await expect(page.getByText("1 copy would be deleted.")).toBeVisible();
  await press(page, "Stay signed in"); await expect(page.getByText("1 copy to send")).toBeVisible();
  await press(page, "Sign out"); await press(page, "Delete and sign out");
  await expect(page.getByText("Pick up your day")).toBeVisible();
});

test("a full phone says so, and shows nothing that it didn’t save", async ({ page }) => {
  await signIn(page); await press(page, "Open this sheet");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); }; });
  await press(page, "Start driving");
  await expect(page.getByRole("alert")).toContainText("no space left");
  await expect(page.getByRole("button", { name: "Start driving" })).toBeVisible();
});

test("an address that doesn’t exist on this phone", async ({ page }) => {
  await signIn(page);
  await page.goto("/job/job-1"); await expect(page.getByText("This job isn’t on this phone.", { exact: false })).toBeVisible();
  await page.goto("/job/job-40718/finish"); await expect(page.getByText("Some required steps are still open.", { exact: false })).toBeVisible();
});

test("every screen: names, contrast and width", async ({ page }) => {
  const check = async (where: string) => { await page.waitForTimeout(500); expect(await problems(page), where).toEqual([]); expect(await tooWide(page), where).toBeLessThanOrEqual(0); };
  await page.goto("/today"); await expect(page.getByText("Pick up your day")).toBeVisible(); await check("sign in");
  await signIn(page); await check("today");
  await press(page, "Open this sheet"); await check("job");
  await press(page, "Start driving"); await press(page, "I’m here"); await check("job, working"); await press(page, "Take the before photo"); await check("camera"); await press(page, "Take the photo"); await expect(page.getByText("Keep this photo")).toBeVisible(); await check("photo");
  await press(page, "Keep this photo"); await page.goto("/copies"); await check("copies");
});
