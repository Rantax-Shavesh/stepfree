/* Scripted 1080p capture of the StepFree demo.
 * Run with NODE_PATH pointing at a global playwright install:
 *   $env:NODE_PATH="D:\TQB_STUDIO\tools\npm-global\node_modules"; node scripts/demo/capture.cjs
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const project = path.join(__dirname, "..", "..");
const outDir = path.join(project, "demo-out");
const durations = JSON.parse(fs.readFileSync(path.join(outDir, "audio", "durations.json"), "utf8"));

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
  const endScene = async (id, gap = 0.4) => {
    const target = (durations[id] ?? 8) * 1000;
    const wait = target - (Date.now() - sceneStartedAt) + gap * 1000;
    if (wait > 0) await t(wait);
  };

  await page.goto("http://localhost:3000");
  await page.waitForSelector('svg[role="img"]');
  await t(700);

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
  await moveMouse(260, 520, 1100);
  await t(500);
  await click(page.locator("#from"));
  await t(700);
  await click(page.locator("#to"));
  await t(600);
  await endScene("solution");

  // 3. Route across floors.
  startScene("route");
  await page.selectOption("#from", "f1-lab");
  await t(500);
  await page.selectOption("#to", "f2-211");
  await t(1100);
  await clickFloor("Upper Floor");
  await t(1300);
  await moveMouse(980, 520, 900);
  await page.mouse.wheel(0, -240);
  await t(1500);
  await clickButton("Reset view");
  await t(700);
  await endScene("route");

  // 4. Elevator outage.
  startScene("outage");
  await clickText("Elevator A is out of service");
  await t(1000);
  await clickText("Show stairs route");
  await t(1600);
  await endScene("outage");

  // 5. Report a problem.
  startScene("report");
  await clickText("Step-free only");
  await t(500);
  await clickButton("Report");
  await t(700);
  await page.selectOption("#report-place", "f1-elevator");
  await t(700);
  await click(page.locator("#report-note"));
  await page.type("#report-note", "Door won't close", { delay: 45 });
  await t(400);
  await clickButton("Add report");
  await t(1400);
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

  await context.close();
  await browser.close();

  fs.writeFileSync(path.join(outDir, "marks.json"), JSON.stringify(marks, null, 2));
  console.log("marks:", marks.map((mark) => `${mark.id}@${mark.t.toFixed(1)}s`).join(" "));
})();
