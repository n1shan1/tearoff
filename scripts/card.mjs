// The picture for shared links: public/card.jpg. It uses a frame of the Android film.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const data = (file, kind) => `data:${kind};base64,${readFileSync(new URL(`../public/${file}`, import.meta.url)).toString("base64")}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face { font-family: Tall; src: url(${data("fonts/sofia-sans-extra-condensed.woff2", "font/woff2")}); font-weight: 1 1000; }
@font-face { font-family: Plain; src: url(${data("fonts/sofia-sans.woff2", "font/woff2")}); font-weight: 1 1000; }
body { margin: 0; width: 1200px; height: 630px; background: #c7ced3; color: #141b56; position: relative; overflow: hidden; }
h1 { font: 800 164px/.86 Tall; letter-spacing: -.012em; margin: 0; position: absolute; left: 64px; top: 84px; }
p { font: 500 31px/1.35 Plain; margin: 0; position: absolute; left: 66px; bottom: 62px; width: 560px; }
img { position: absolute; right: 78px; top: 48px; width: 400px; border: 12px solid #141b56; border-radius: 38px; }
</style><h1>No signal.<br>Nothing lost.</h1><p>Tearoff, a job sheet app for roofers and other field crews. Concept project.</p><img src="${data("airplane.jpg", "image/jpeg")}">`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL("../public/card.jpg", import.meta.url).pathname, type: "jpeg", quality: 82 });
await browser.close();
