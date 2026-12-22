/* Scripted 1080p capture of the StepFree demo.
 * Records the live site (or a local dev server) with Playwright:
 *   $env:BASE_URL="https://rantax-shavesh.github.io/stepfree/"
 *   $env:NODE_PATH="D:\TQB_STUDIO\tools\npm-global\node_modules"; node scripts/demo/capture.cjs
 * BASE_URL defaults to http://localhost:3000.
 */
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const project = path.join(__dirname, "..", "..");
const outDir = path.join(project, "demo-out");
const baseUrl = process.env.BASE_URL || "http://localhost:3000";
const durations = JSON.parse(fs.readFileSync(path.join(outDir, "audio", "durations.json"), "utf8"));
const cardUrl = (name) => pathToFileURL(path.join(__dirname, name)).href;

// Start from a clean video folder so assemble.mjs always picks this recording.
fs.rmSync(path.join(outDir, "video"), { recursive: true, force: true });

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: path.join(outDir, "video"), size: { width: 1920, height: 1080 } },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.log("pageerror:", error.message));

  const createdAt = Date.now();
  const marks = [];
  let sceneStartedAt = 0;

  const t = (ms) => page.waitForTimeout(ms);
  const moveMouse = async (x, y, ms = 600) => {
    await page.mouse.move(x, y, { steps: Math.max(8, Math.round(ms / 30)) });
  };
  const click = async (locator) => {
    const box = await locator.boundingBox();
    if (box) await moveMouse(box.x + box.width / 2, box.y + box.height / 2, 450);
    await locator.click();
  };
  const hover = async (locator, ms = 700) => {
    const box = await locator.boundingBox();
    if (box) await moveMouse(box.x + box.width / 2, box.y + box.height / 2, ms);
  };
  const clickText = (text) => click(page.getByText(text, { exact: true }).first());
  const clickButton = (name) => click(page.getByRole("button", { name }).first());
  const clickFloor = (name) => click(page.getByRole("button", { name: new RegExp(name) }).first());
  const drag = async (locator, dx, dy) => {
    const box = await locator.boundingBox();
    if (!box) return;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y, { steps: 12 });
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 18 });
    await page.mouse.up();
  };

  const startScene = (id) => {
    marks.push({ id, t: (Date.now() - createdAt) / 1000 });
    sceneStartedAt = Date.now();
    console.log("scene:", id);
  };
  // Wait until the scene has been running for `seconds`, so actions can be
  // paced against the narration instead of racing ahead of it.
  const pace = async (seconds) => {
    const wait = seconds * 1000 - (Date.now() - sceneStartedAt);
    if (wait > 0) await t(wait);
  };
  const endScene = async (id, gap = 0.4) => {
    const target = (durations[id] ?? 8) * 1000;
    const wait = target - (Date.now() - sceneStartedAt) + gap * 1000;
    if (wait > 0) await t(wait);
  };

  // 0. Title card, then straight into the app (the app is on screen within
  //    the first ~10 seconds, while the intro narration is still playing).
  await page.goto(cardUrl("title.html"));
  await page.waitForLoadState("load");
  await t(300);
  startScene("intro");
  await pace(8);
  await page.goto(baseUrl);
  await page.waitForSelector('svg[role="img"]');
  await t(400);
  await endScene("intro");

  // 1. Problem: quietly explore the map.
  startScene("problem");
  await moveMouse(1100, 520, 1400);
  await t(600);
  await page.mouse.wheel(0, -160);
  await t(1400);
  await moveMouse(760, 420, 1100);
  await endScene("problem");

  // 2. Solution: look over the panel.
  startScene("solution");
  await hover(page.locator("#from"), 1100);
  await t(400);
  await hover(page.locator("#to"), 800);
  await t(400);
  await hover(page.getByText("Cross-floor demo", { exact: true }), 700);
  await endScene("solution");

  // 3. Route across floors through Elevator B.
  startScene("route");
  await hover(page.locator("#from"), 500);
  await page.selectOption("#from", "f1-lab");
  await t(500);
  await page.selectOption("#to", "f2-211");
  await t(1100);
  await clickFloor("Upper Floor");
  await t(1300);
  await moveMouse(980, 520, 900);
  await page.mouse.wheel(0, -240);
  await t(1200);
  await page.mouse.move(1000, 600, { steps: 8 });
  await page.mouse.down();
  await page.mouse.move(920, 540, { steps: 14 });
  await page.mouse.up();
  await t(700);
  await clickFloor("Ground Floor");
  await t(900);
  await clickButton("Reset view");
  await t(500);
  await endScene("route");

  // 4. Elevator outage: the demo route uses Elevator B, so take B out
  //    first (reroute through A), then A too (no step-free route), then
  //    show the stairs route.
  startScene("outage");
  const outage = durations.outage ?? 16;
  await pace(outage * 0.1);
  await clickText("Elevator B is out of service");
  await pace(outage * 0.28);
  await clickFloor("Upper Floor");
  await pace(outage * 0.42);
  await clickFloor("Ground Floor");
  await pace(outage * 0.55);
  await clickText("Elevator A is out of service");
  await pace(outage * 0.8);
  await clickText("Show stairs route");
  await pace(outage * 0.9);
  await endScene("outage");

  // 5. Report a problem on the elevator the route uses.
  startScene("report");
  await clickText("Cross-floor demo");
  await t(700);
  await clickButton("Report");
  await t(700);
  await page.selectOption("#report-place", "f1-elevator-b");
  await t(600);
  await page.selectOption("#report-kind", "elevator");
  await t(600);
  await click(page.locator("#report-note"));
  await page.type("#report-note", "Door won't close", { delay: 45 });
  await t(400);
  await clickButton("Add report");
  await t(2000);
  await clickButton(/Remove report for/);
  await t(900);
  await endScene("report");

  // 6. Editor.
  startScene("editor");
  await clickFloor("Ground Floor");
  await t(500);
  await clickButton("Edit the map");
  await t(900);
  const gym = page.locator('[data-node-id="f1-gym"]');
  await drag(gym, 60, 40);
  await t(600);
  await gym.click();
  await t(700);
  await page.fill("#place-label", "Gym & Stage");
  await t(600);
  await clickButton("Connect");
  await t(400);
  await gym.click();
  await t(500);
  await page.locator('[data-node-id="f1-cafeteria"]').click();
  await t(1000);
  await clickButton(/Finish editing/);
  await t(500);
  await endScene("editor");

  // 7. Under the hood: slow look around.
  startScene("underhood");
  await moveMouse(1300, 500, 1600);
  await page.mouse.wheel(0, 140);
  await t(2200);
  await clickFloor("Upper Floor");
  await t(2200);
  await clickFloor("Ground Floor");
  await t(1500);
  await endScene("underhood");

  // 8. Close on the product.
  startScene("close");
  await clickButton("Reset view");
  await t(900);
  await moveMouse(960, 320, 1300);
  await t(1200);
  await endScene("close");

  // 9. End card with the live app and source links.
  await page.goto(cardUrl("endcard.html"));
  await page.waitForLoadState("load");
  await t(400);
  startScene("outro");
  await t(500);
  await endScene("outro");

  await context.close();
  await browser.close();

  fs.writeFileSync(path.join(outDir, "marks.json"), JSON.stringify(marks, null, 2));
  console.log("marks:", marks.map((mark) => `${mark.id}@${mark.t.toFixed(1)}s`).join(" "));
})();
