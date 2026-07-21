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
await page.waitForFunction(() => [...document.images].every((image) => image.complete));

const desktop = await page.evaluate(() => {
  const field = document.querySelector("#field");
  const completion = document.querySelector("#level-completion-message");
  const resourceNames = performance.getEntriesByType("resource").map((entry) => entry.name);
  const generatedAssets = [
    "rock-polished.webp", "rock-cluster.webp", "rock-split.webp", "cultivated-corn.webp",
    "unclaimed-field.webp", "rose-field.webp", "chemical-slime.webp",
  ];
  return {
    title: document.title,
    heading: document.querySelector("h1")?.textContent?.trim(),
    levelHeading: document.querySelector("#level-heading")?.textContent?.trim(),
    levels: document.querySelectorAll(".level-button").length,
    locked: document.querySelectorAll(".level-button:disabled").length,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    claimed: Number.parseFloat(document.querySelector("#percent-copy")?.textContent || "0"),
    worldSize: field?.dataset.worldSize,
    viewSize: field?.dataset.viewSize,
    speedMultiplier: field?.dataset.speedMultiplier,
    rockScale: field?.dataset.rockScale,
    rockVariants: field?.dataset.rockVariants,
    captureScale: field?.dataset.captureScale,
    ownershipRenderer: field?.dataset.ownershipRenderer,
    levelOne: {
      landscape: field?.dataset.landscape,
      rocks: Number(field?.dataset.rockCount),
      lakes: Number(field?.dataset.lakeCount),
      slimes: Number(field?.dataset.slimeCount),
      startingOwned: Number(field?.dataset.startingOwnedPercent),
    },
    completionHiddenInitially: completion?.hidden,
    completionQuote: completion?.querySelector("blockquote")?.textContent?.trim(),
    completionAttribution: completion?.querySelector(".soil-health-attribution")?.textContent?.replace(/\s+/g, " ").trim(),
    completionPrompt: completion?.querySelector(".soil-health-prompt")?.textContent?.trim(),
    watchLabel: completion?.querySelector(".watch-button")?.textContent?.trim(),
    watchHref: completion?.querySelector(".watch-button")?.href,
    primaryColor: getComputedStyle(document.documentElement).getPropertyValue("--primary").trim(),
    primaryHoverColor: getComputedStyle(document.documentElement).getPropertyValue("--primary-hover").trim(),
    loadedAssets: generatedAssets.filter((filename) => resourceNames.some((name) => name.includes(filename))),
  };
});

await page.screenshot({ path: resolve(root, "qa-desktop.png"), fullPage: true });

const canvas = await page.$("#field");
const canvasBounds = await canvas.boundingBox();
await page.click("#overlay-button");
await new Promise((resolveWait) => setTimeout(resolveWait, 60));
const motionFrameA = await canvas.screenshot({ path: resolve(root, "qa-gameplay.png") });
await new Promise((resolveWait) => setTimeout(resolveWait, 90));
const motionFrameB = await canvas.screenshot();
const smoothFramesDiffer = Buffer.compare(Buffer.from(motionFrameA), Buffer.from(motionFrameB)) !== 0;
await page.mouse.move(canvasBounds.x + canvasBounds.width * 0.74, canvasBounds.y + canvasBounds.height * 0.74);
await new Promise((resolveWait) => setTimeout(resolveWait, 80));
const mouseHeading = await page.$eval("#field", (field) => ({
  x: Number.parseFloat(field.dataset.headingX || "0"),
  y: Number.parseFloat(field.dataset.headingY || "0"),
}));

await page.click('[data-tier="subscriber"]');
const subscriber = await page.evaluate(() => ({
  locked: document.querySelectorAll(".level-button:disabled").length,
  summary: document.querySelector("#access-summary")?.textContent?.trim(),
  upgradeHidden: document.querySelector("#upgrade-note")?.hidden,
}));

const levelStates = [];
for (let levelId = 1; levelId <= 10; levelId += 1) {
  await page.click(`.level-button[data-level="${levelId}"]`);
  await new Promise((resolveWait) => setTimeout(resolveWait, 35));
  const state = await page.$eval("#field", (field) => ({
    id: Number(field.dataset.levelId),
    landscape: field.dataset.landscape,
    rocks: Number(field.dataset.rockCount),
    lakes: Number(field.dataset.lakeCount),
    slimes: Number(field.dataset.slimeCount),
    waterExcluded: Number(field.dataset.lakeExcludedCells),
    waterClaimed: Number(field.dataset.lakeClaimedCells),
    rosesExcluded: Number(field.dataset.roseExcludedCells),
    startingOwned: Number(field.dataset.startingOwnedPercent),
  }));
  levelStates.push(state);
  if ([2, 3, 4, 5, 9, 10].includes(levelId)) {
    await canvas.screenshot({ path: resolve(root, `qa-level-${levelId}.png`) });
  }
}

await page.click('.level-button[data-level="2"]');
const canvasSignature = () => page.$eval("#field", (field) => {
  const context = field.getContext("2d");
  const pixels = context.getImageData(0, 0, field.width, field.height).data;
  let hash = 2166136261;
  for (let index = 0; index < pixels.length; index += 16) {
    hash = Math.imul(hash ^ pixels[index], 16777619);
    hash = Math.imul(hash ^ pixels[index + 1], 16777619);
    hash = Math.imul(hash ^ pixels[index + 2], 16777619);
  }
  return hash >>> 0;
});
const lakeFrameA = await canvasSignature();
await new Promise((resolveWait) => setTimeout(resolveWait, 300));
const lakeFrameB = await canvasSignature();
const lakeWaveFramesDiffer = lakeFrameA !== lakeFrameB;

await page.click('.level-button[data-level="5"]');
const slimePositionsReady = await page.$eval("#field", (field) => field.dataset.slimePositions);
await page.click("#overlay-button");
await new Promise((resolveWait) => setTimeout(resolveWait, 450));
const slimeMotion = await page.$eval("#field", (field) => ({
  positions: field.dataset.slimePositions,
  status: document.querySelector("#status-badge")?.textContent?.trim(),
}));
await page.click("#restart-button");
const firstSlime = await page.$eval("#field", (field) => (field.dataset.slimePositions || "37,20").split(";")[0].split(",").map(Number));
await page.click("#overlay-button");
const slimeBounds = await canvas.boundingBox();
const slimeTargetX = ((firstSlime[0] + 0.5 - 14.5) * 32) / 960;
const slimeTargetY = ((firstSlime[1] + 0.5 - 9.5) * 32) / 640;
await page.mouse.move(slimeBounds.x + slimeBounds.width * slimeTargetX, slimeBounds.y + slimeBounds.height * slimeTargetY);
await new Promise((resolveWait) => setTimeout(resolveWait, 1900));
const slimeCollision = await page.evaluate(() => ({
  status: document.querySelector("#status-badge")?.textContent?.trim(),
  announcement: document.querySelector("#announcement")?.textContent?.trim(),
}));

await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.reload({ waitUntil: "networkidle0" });
const mobile = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > window.innerWidth,
  controlsDisplay: getComputedStyle(document.querySelector(".mobile-controls")).display,
  canvasWidth: Math.round(document.querySelector("canvas").getBoundingClientRect().width),
  viewport: window.innerWidth,
}));
await page.screenshot({ path: resolve(root, "qa-mobile.png"), fullPage: true });
await page.evaluate(() => {
  document.querySelector("#level-completion-message").hidden = false;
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
await reducedPage.click('[data-tier="subscriber"]');
await reducedPage.click('.level-button[data-level="2"]');
const reducedSignature = () => reducedPage.$eval("#field", (field) => {
  const pixels = field.getContext("2d").getImageData(0, 0, field.width, field.height).data;
  let hash = 2166136261;
  for (let index = 0; index < pixels.length; index += 16) hash = Math.imul(hash ^ pixels[index], 16777619);
  return hash >>> 0;
});
const reducedA = await reducedSignature();
await new Promise((resolveWait) => setTimeout(resolveWait, 300));
const reducedB = await reducedSignature();
await reducedPage.close();
await browser.close();

const failures = [];
if (desktop.levels !== 10 || desktop.levelHeading !== "Ten fields") failures.push("Expected a ten-level season");
if (desktop.locked !== 7) failures.push("Guest access should lock seven levels");
if (desktop.overflow || mobile.overflow) failures.push("Horizontal viewport overflow detected");
if (desktop.title !== "Heal the Dirt: The Trail Game prototype") failures.push("Game title is incorrect");
if (desktop.heading !== "Be a regenerative farmer. Avoid rocks, chemical slimes and others.") failures.push("Regenerative farming headline is incorrect");
if (desktop.loadedAssets.length !== 7) failures.push("The shared rock, field, rose, and slime assets did not all load");
if (desktop.worldSize !== "60x40" || desktop.viewSize !== "30x20") failures.push("World and camera viewport sizes are incorrect");
if (desktop.speedMultiplier !== "1.35" || desktop.rockScale !== "2" || desktop.rockVariants !== "3") failures.push("Movement or rock presentation settings regressed");
if (desktop.captureScale !== "4" || desktop.ownershipRenderer !== "capture-mask") failures.push("High-resolution territory mask is inactive");
if (desktop.levelOne.rocks !== 2 || desktop.levelOne.lakes !== 0 || desktop.levelOne.slimes !== 0) failures.push("Level one must contain exactly two rocks and no other hazards");
if (desktop.levelOne.startingOwned < 48 || desktop.levelOne.startingOwned > 52) failures.push("Level one should begin approximately half claimed");
if (!desktop.completionHiddenInitially) failures.push("Completion message should be hidden before winning");
if (desktop.completionQuote !== "“You can’t have human health without soil health.”") failures.push("Soil-health quote is incorrect");
if (desktop.completionAttribution !== "—Dr. Ben EdwardsFamily doctor, Texas") failures.push("Soil-health attribution is incorrect");
if (desktop.completionPrompt !== "Do you want to know more?" || desktop.watchLabel !== 'Watch "Heal the Dirt" Now') failures.push("Documentary CTA copy is incorrect");
if (desktop.watchHref !== "https://www.theepochtimes.com/epochtv/heal-the-dirt-how-farmers-are-detoxing-america-6027593") failures.push("Documentary CTA URL is incorrect");
if (desktop.primaryColor.toLowerCase() !== "#29a360" || desktop.primaryHoverColor.toLowerCase() !== "#00632c") failures.push("Brand palette is incorrect");
if (!smoothFramesDiffer || mouseHeading.x < 0.2 || mouseHeading.y < 0.2) failures.push("Smooth free-angle tractor movement failed");
if (subscriber.locked !== 0 || !subscriber.upgradeHidden) failures.push("Subscriber entitlement state failed");
if (levelStates.length !== 10 || levelStates.some((state, index) => state.id !== index + 1)) failures.push("Not every level resets from the level selector");
if (levelStates[1].lakes !== 4 || levelStates[1].waterExcluded < 15000) failures.push("Level two is not a four-lake plus-shaped field");
if (levelStates[2].lakes !== 1 || levelStates[2].waterExcluded < 12000 || levelStates[2].waterExcluded > 15000) failures.push("Level three lake should cover about 35 percent of the field");
if (levelStates.filter((state) => state.lakes > 0).some((state) => state.waterClaimed !== state.waterExcluded)) failures.push("Every lake cell must be counted as already claimed");
if (levelStates[1].startingOwned < 50 || levelStates[2].startingOwned < 34 || levelStates[2].startingOwned > 38) failures.push("Lake ownership is not included in the starting percentage");
if (levelStates[3].rosesExcluded < 15000 || levelStates[3].landscape !== "Twin circular meadows") failures.push("Level four rose-bound circle layout is incorrect");
if (levelStates[4].slimes !== 3) failures.push("Level five should have three chemical slimes");
if (!levelStates.slice(5).some((state) => state.lakes > 0) || !levelStates.slice(5).some((state) => state.rosesExcluded > 0) || !levelStates.slice(5).some((state) => state.slimes > 0)) failures.push("Levels six through ten need varied water, rose, and slime challenges");
if (!lakeWaveFramesDiffer || reducedA !== reducedB) failures.push("Professional lake animation or reduced-motion behavior failed");
if (slimePositionsReady === slimeMotion.positions || slimeMotion.status !== "In field") failures.push("Chemical slimes did not move safely after play began");
if (slimeCollision.status !== "Tractor stopped" || !slimeCollision.announcement?.includes("Chemical slime")) failures.push("Chemical slime did not stop the tractor or active trail on contact");
if (mobile.controlsDisplay === "none") failures.push("Mobile controls are hidden");
if (mobileCompletion.panelHeight > mobileCompletion.overlayHeight || !mobileCompletion.panelScrollable) failures.push("Completion CTA does not fit the mobile overlay");
if (errors.length) failures.push("Browser console errors detected");

console.log(JSON.stringify({ desktop, levelStates, subscriber, slimeMotion, slimeCollision, lakeWaveFramesDiffer, smoothFramesDiffer, mouseHeading, mobile, mobileCompletion, reducedMotionLakeStatic: reducedA === reducedB, errors, failures }, null, 2));
if (failures.length) process.exitCode = 1;
