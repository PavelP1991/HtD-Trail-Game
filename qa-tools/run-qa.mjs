import puppeteer from "puppeteer-core";
import { resolve } from "node:path";

const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const root = resolve("..");
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const page = await browser.newPage();
const errors = [];
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

await page.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
await page.goto("http://127.0.0.1:4173/prototype.html", { waitUntil: "networkidle0" });

const desktop = await page.evaluate(() => ({
  title: document.title,
  heading: document.querySelector("h1")?.textContent?.trim(),
  levels: document.querySelectorAll(".level-button").length,
  locked: document.querySelectorAll(".level-button:disabled").length,
  overflow: document.documentElement.scrollWidth > window.innerWidth,
  tractorLoaded: document.querySelector("#overlay img")?.naturalWidth > 0,
  overlayVisible: getComputedStyle(document.querySelector("#overlay")).display !== "none",
  claimed: document.querySelector("#percent-copy")?.textContent,
  worldSize: document.querySelector("#field")?.dataset.worldSize,
  viewSize: document.querySelector("#field")?.dataset.viewSize,
  speedMultiplier: document.querySelector("#field")?.dataset.speedMultiplier,
  rockScale: document.querySelector("#field")?.dataset.rockScale,
  rockVariants: document.querySelector("#field")?.dataset.rockVariants,
  captureScale: document.querySelector("#field")?.dataset.captureScale,
  ownershipRenderer: document.querySelector("#field")?.dataset.ownershipRenderer,
  visualOwnedCells: Number.parseInt(document.querySelector("#field")?.dataset.visualOwnedCells || "0", 10),
  lakeExcludedCells: Number.parseInt(document.querySelector("#field")?.dataset.lakeExcludedCells || "0", 10),
  completionHiddenInitially: document.querySelector("#level-one-completion")?.hidden,
  completionQuote: document.querySelector("#level-one-completion blockquote")?.textContent?.trim(),
  completionAttribution: document.querySelector("#level-one-completion .soil-health-attribution")?.textContent?.replace(/\s+/g, " ").trim(),
  completionPrompt: document.querySelector("#level-one-completion .soil-health-prompt")?.textContent?.trim(),
  watchLabel: document.querySelector("#level-one-completion .watch-button")?.textContent?.trim(),
  watchHref: document.querySelector("#level-one-completion .watch-button")?.href,
  primaryColor: getComputedStyle(document.documentElement).getPropertyValue("--primary").trim(),
  primaryHoverColor: getComputedStyle(document.documentElement).getPropertyValue("--primary-hover").trim(),
  generatedAssets: performance.getEntriesByType("resource")
    .map((entry) => entry.name)
    .filter((name) => name.includes("rock-polished") || name.includes("rock-cluster") || name.includes("rock-split") || name.includes("cultivated-corn") || name.includes("unclaimed-field")),
}));

await page.screenshot({ path: resolve(root, "qa-desktop.png"), fullPage: true });

const canvas = await page.$("#field");
const regionSignature = (targetPage, bounds) => targetPage.$eval("#field", (element, sampleBounds) => {
  const context = element.getContext("2d");
  const pixels = context.getImageData(sampleBounds.x, sampleBounds.y, sampleBounds.width, sampleBounds.height).data;
  let hash = 2166136261;
  for (let index = 0; index < pixels.length; index += 4) {
    hash = Math.imul(hash ^ pixels[index], 16777619);
    hash = Math.imul(hash ^ pixels[index + 1], 16777619);
    hash = Math.imul(hash ^ pixels[index + 2], 16777619);
  }
  return hash >>> 0;
}, bounds);
const cornSample = { x: 432, y: 272, width: 128, height: 128 };
const lakeSample = { x: 600, y: 395, width: 210, height: 175 };
const cornFrameA = await regionSignature(page, cornSample);
const lakeFrameA = await regionSignature(page, lakeSample);
await new Promise((resolveWait) => setTimeout(resolveWait, 280));
const cornFrameB = await regionSignature(page, cornSample);
const lakeFrameB = await regionSignature(page, lakeSample);
const cornFramesStatic = cornFrameA === cornFrameB;
const lakeWaveFramesDiffer = lakeFrameA !== lakeFrameB;

await page.click("#overlay-button");
await new Promise((resolveWait) => setTimeout(resolveWait, 50));
const motionFrameA = await canvas.screenshot({ path: resolve(root, "qa-gameplay.png") });
await new Promise((resolveWait) => setTimeout(resolveWait, 80));
const motionFrameB = await canvas.screenshot();
const smoothFramesDiffer = Buffer.compare(Buffer.from(motionFrameA), Buffer.from(motionFrameB)) !== 0;
const canvasBounds = await canvas.boundingBox();
await page.mouse.move(canvasBounds.x + canvasBounds.width * 0.74, canvasBounds.y + canvasBounds.height * 0.74);
await new Promise((resolveWait) => setTimeout(resolveWait, 80));
const mouseHeading = await page.$eval("#field", (element) => ({
  x: Number.parseFloat(element.dataset.headingX || "0"),
  y: Number.parseFloat(element.dataset.headingY || "0"),
}));
await page.click("#restart-button");
await page.click("#overlay-button");
await new Promise((resolveWait) => setTimeout(resolveWait, 550));
await page.mouse.move(
  canvasBounds.x + canvasBounds.width * 0.5,
  canvasBounds.y + canvasBounds.height * 0.5 + (canvasBounds.height / 20) * 0.65,
);
await new Promise((resolveWait) => setTimeout(resolveWait, 130));
const trailClickResult = await page.evaluate(() => ({
  status: document.querySelector("#status-badge")?.textContent?.trim(),
  headingY: Number.parseFloat(document.querySelector("#field")?.dataset.headingY || "0"),
}));
await page.keyboard.press("ArrowDown");
await new Promise((resolveWait) => setTimeout(resolveWait, 130));
const physicalCrossResult = await page.evaluate(() => ({
  status: document.querySelector("#status-badge")?.textContent?.trim(),
  announcement: document.querySelector("#announcement")?.textContent?.trim(),
}));
await page.click("#restart-button");
await page.click("#overlay-button");
await new Promise((resolveWait) => setTimeout(resolveWait, 620));
await canvas.screenshot({ path: resolve(root, "qa-trail.png") });
await new Promise((resolveWait) => setTimeout(resolveWait, 160));
await page.keyboard.press("ArrowLeft");
await new Promise((resolveWait) => setTimeout(resolveWait, 400));
await canvas.screenshot({ path: resolve(root, "qa-trail-turn.png") });
await new Promise((resolveWait) => setTimeout(resolveWait, 380));
await page.keyboard.press("ArrowDown");
await new Promise((resolveWait) => setTimeout(resolveWait, 1000));
await page.keyboard.press("ArrowRight");
await page.waitForFunction((initialClaimed) => {
  const claimed = Number.parseFloat(document.querySelector("#percent-copy")?.textContent || "0");
  const regions = Number.parseInt(document.querySelector("#field")?.dataset.claimedRegions || "0", 10);
  return claimed > initialClaimed && regions > 0;
}, { timeout: 2500 }, Number.parseFloat(desktop.claimed));
const playingStatus = await page.$eval("#status-badge", (element) => element.textContent?.trim());
const capturePercent = Number.parseFloat(await page.$eval("#percent-copy", (element) => element.textContent || "0"));
const claimedRegionsAfterCapture = Number.parseInt(await page.$eval("#field", (element) => element.dataset.claimedRegions || "0"), 10);
const claimWindingAfterCapture = await page.$eval("#field", (element) => element.dataset.claimWinding || "none");
const visualOwnedCellsAfterCapture = Number.parseInt(await page.$eval("#field", (element) => element.dataset.visualOwnedCells || "0"), 10);
const ownedPercentSnapshotAfterCapture = Number.parseFloat(await page.$eval("#field", (element) => element.dataset.ownedPercentSnapshot || "0"));
await canvas.screenshot({ path: resolve(root, "qa-capture.png") });
await page.keyboard.press("KeyP");
const pausedStatus = await page.$eval("#status-badge", (element) => element.textContent?.trim());
await page.click("#restart-button");

await page.click("#overlay-button");
await page.mouse.move(canvasBounds.x + canvasBounds.width * 0.733, canvasBounds.y + canvasBounds.height * 0.75);
await new Promise((resolveWait) => setTimeout(resolveWait, 1250));
const lakeCollision = await page.evaluate(() => ({
  status: document.querySelector("#status-badge")?.textContent?.trim(),
  announcement: document.querySelector("#announcement")?.textContent?.trim(),
}));

await page.click('[data-tier="subscriber"]');
const subscriber = await page.evaluate(() => ({
  locked: document.querySelectorAll(".level-button:disabled").length,
  summary: document.querySelector("#access-summary")?.textContent?.trim(),
  upgradeHidden: document.querySelector("#upgrade-note")?.hidden,
}));

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.reload({ waitUntil: "networkidle0" });
const mobile = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > window.innerWidth,
  controlsDisplay: getComputedStyle(document.querySelector(".mobile-controls")).display,
  canvasWidth: Math.round(document.querySelector("canvas").getBoundingClientRect().width),
  headingWidth: Math.round(document.querySelector("h1").getBoundingClientRect().width),
  viewport: window.innerWidth,
}));
await page.screenshot({ path: resolve(root, "qa-mobile.png"), fullPage: true });
await page.evaluate(() => {
  document.querySelector("#level-one-completion").hidden = false;
  document.querySelector("#overlay-panel").classList.add("completion-panel");
  document.querySelector("#overlay").classList.add("completion-overlay", "win-overlay");
  document.querySelector("#overlay-kicker").textContent = "Level complete";
  document.querySelector("#overlay-title").textContent = "That field is yours.";
  document.querySelector("#overlay-copy").textContent = "You claimed 70.0 percent of the field.";
  document.querySelector("#overlay-button").className = "secondary-button";
  document.querySelector("#overlay-button").textContent = "Play next level";
});
const mobileCompletion = await page.evaluate(() => {
  const overlay = document.querySelector("#overlay");
  const panel = document.querySelector("#overlay-panel");
  return {
    panelHeight: Math.round(panel.getBoundingClientRect().height),
    overlayHeight: Math.round(overlay.getBoundingClientRect().height),
    panelScrollable: panel.scrollHeight > panel.clientHeight,
  };
});
await page.screenshot({ path: resolve(root, "qa-mobile-completion.png"), fullPage: true });

const reducedPage = await browser.newPage();
await reducedPage.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
await reducedPage.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
await reducedPage.goto("http://127.0.0.1:4173/prototype.html", { waitUntil: "networkidle0" });
const reducedCornFrameA = await regionSignature(reducedPage, cornSample);
const reducedLakeFrameA = await regionSignature(reducedPage, lakeSample);
await new Promise((resolveWait) => setTimeout(resolveWait, 280));
const reducedCornFrameB = await regionSignature(reducedPage, cornSample);
const reducedLakeFrameB = await regionSignature(reducedPage, lakeSample);
const reducedMotion = {
  cornStatic: reducedCornFrameA === reducedCornFrameB,
  lakeStatic: reducedLakeFrameA === reducedLakeFrameB,
};
await reducedPage.close();

await browser.close();

const checks = {
  desktop,
  interaction: { playingStatus, pausedStatus, capturePercent, ownedPercentSnapshotAfterCapture, claimedRegionsAfterCapture, claimWindingAfterCapture, visualOwnedCellsAfterCapture, cornFramesStatic, lakeWaveFramesDiffer, smoothFramesDiffer, mouseHeading, trailClickResult, physicalCrossResult, lakeCollision },
  subscriber,
  mobile,
  mobileCompletion,
  reducedMotion,
  errors,
};

const failures = [];
if (desktop.levels !== 20) failures.push("Expected 20 levels");
if (desktop.locked !== 17) failures.push("Guest access should lock 17 levels");
if (desktop.overflow || mobile.overflow) failures.push("Horizontal viewport overflow detected");
if (!desktop.tractorLoaded) failures.push("Tractor image did not load");
if (desktop.title !== "Heal the Dirt: The Trail Game prototype") failures.push("Game title was not updated");
if (desktop.heading !== "Be a regenerative farmer. Avoid rocks, chemical slimes and others.") failures.push("Regenerative farming headline was not updated");
if (desktop.generatedAssets.length !== 5) failures.push("All three rock variants and field textures did not load");
if (desktop.worldSize !== "60x40" || desktop.viewSize !== "30x20") failures.push("World and camera viewport sizes are incorrect");
if (desktop.speedMultiplier !== "1.35") failures.push("Tractor speed multiplier is not 1.35");
if (desktop.rockScale !== "2") failures.push("Rock scale is not 2x");
if (desktop.rockVariants !== "3") failures.push("Every map must use three rock variants");
if (desktop.captureScale !== "4") failures.push("Territory capture is not using the smooth high-resolution mask");
if (desktop.ownershipRenderer !== "capture-mask") failures.push("Claimed-field visuals are not sourced from the complete ownership mask");
if (desktop.lakeExcludedCells <= 0) failures.push("The first-level lake was not excluded from claimable field area");
if (!desktop.completionHiddenInitially) failures.push("The first-level completion message should be hidden before winning");
if (desktop.completionQuote !== "“You can’t have human health without soil health.”") failures.push("The soil-health quote is incorrect");
if (desktop.completionAttribution !== "—Dr. Ben EdwardsFamily doctor, Texas") failures.push("The soil-health attribution is incorrect");
if (desktop.completionPrompt !== "Do you want to know more?" || desktop.watchLabel !== 'Watch "Heal the Dirt" Now') failures.push("The documentary prompt or button label is incorrect");
if (desktop.watchHref !== "https://www.theepochtimes.com/epochtv/heal-the-dirt-how-farmers-are-detoxing-america-6027593") failures.push("The documentary button URL is incorrect");
if (desktop.primaryColor.toLowerCase() !== "#29a360" || desktop.primaryHoverColor.toLowerCase() !== "#00632c") failures.push("The requested green brand palette is not active");
if (!lakeWaveFramesDiffer) failures.push("Lake waves are not animating");
if (!cornFramesStatic) failures.push("Claimed corn should remain static");
if (!smoothFramesDiffer) failures.push("Tractor did not render continuous frame-to-frame movement");
if (mouseHeading.x < 0.2 || mouseHeading.y < 0.2) failures.push("Mouse steering did not produce a free-angle diagonal heading");
if (trailClickResult.status !== "In field" || trailClickResult.headingY > -0.9) failures.push("Clicking the visible trail caused a false self-crossing crash");
if (physicalCrossResult.status !== "Tractor stopped" || !physicalCrossResult.announcement?.includes("own furrow")) failures.push("A physical self-crossing did not stop the tractor");
if (playingStatus !== "In field" || pausedStatus !== "Paused") failures.push("Gameplay status controls failed");
if (capturePercent <= Number.parseFloat(desktop.claimed)) failures.push("Territory capture did not increase claimed area");
if (claimedRegionsAfterCapture < 1) failures.push("Captured territory did not preserve the tractor's smooth route shape");
if (claimWindingAfterCapture !== "clockwise") failures.push("Captured territory was not normalized before clipping");
if (visualOwnedCellsAfterCapture <= desktop.visualOwnedCells) failures.push("The claimed-field visual mask was not rebuilt after capture");
if (lakeCollision.status !== "Tractor stopped" || !lakeCollision.announcement?.includes("lake")) failures.push("The first-level lake did not collide with the tractor");
if (subscriber.locked !== 0 || !subscriber.upgradeHidden) failures.push("Subscriber entitlement state failed");
if (mobile.controlsDisplay === "none") failures.push("Mobile controls are hidden");
if (mobileCompletion.panelHeight > mobileCompletion.overlayHeight || !mobileCompletion.panelScrollable) failures.push("The first-level completion message does not fit the mobile game overlay");
if (!reducedMotion.cornStatic || !reducedMotion.lakeStatic) failures.push("Reduced-motion mode did not freeze ambient field animation");
if (errors.length) failures.push("Browser console errors detected");

console.log(JSON.stringify({ ...checks, failures }, null, 2));
if (failures.length) process.exitCode = 1;
