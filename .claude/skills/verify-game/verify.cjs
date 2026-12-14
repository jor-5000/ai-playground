#!/usr/bin/env node
// Drive the game in headless Chromium: run a list of steps, save screenshots,
// print eval results, and report console errors / failed requests.
//
// Usage:
//   node .claude/skills/verify-game/verify.cjs [--target dist|live] [--query "scenario=dog-pack"]
//                                              [--device "iPhone 13"] [--out DIR] [--steps "STEP;STEP;..."]
//
// --device emulates a Playwright device (viewport, touch, coarse pointer); default is a
// 900x600 desktop window with a mouse.
//
// Steps (semicolon-separated):
//   wait:MS             sleep
//   hold:KEY:MS         hold a key for MS
//   press:KEY           tap a key
//   click:X:Y           click at screen pixel (viewport is 900x600)
//   hover:X:Y           move the pointer over the centre of map tile (X, Y)
//   tile:X:Y            click the centre of map tile (X, Y)
//   idle                wait until the party has stopped walking and animations end
//   holdel:SEL:MS       press and hold the element matching CSS selector SEL for MS
//                       (e.g. an on-screen camera arrow), then release
//   shot:NAME           save screenshot OUT/NAME.png
//   eval:EXPR           print the result of a JS expression in the page
//                       (window.__game: see src/main.ts)
//
// Exits non-zero if the page logged errors or any request failed.

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const LIVE_URL = "https://jor-5000.github.io/ai-playground/";
const BASE = "/ai-playground/";
const REPO = path.resolve(__dirname, "../../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".txt": "text/plain" };

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
}

(async () => {
  const target = arg("target", "dist");
  const deviceName = arg("device", "");
  const query = arg("query", "");
  const out = path.resolve(arg("out", path.join(require("os").tmpdir(), "verify-game")));
  const steps = arg("steps", "wait:500;shot:start").split(";").map((x) => x.trim()).filter(Boolean);
  fs.mkdirSync(out, { recursive: true });

  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const browser = await chromium.launch(target === "live" ? { proxy } : {});
  const { devices } = require("playwright");
  if (deviceName && !devices[deviceName]) {
    console.error(`unknown device: ${deviceName}`);
    process.exit(2);
  }
  const context = await browser.newContext(deviceName ? devices[deviceName] : { viewport: { width: 900, height: 600 } });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
  page.on("response", (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()} ${r.url()}`));
  page.on("requestfailed", (r) => problems.push(`failed: ${r.url()}`));

  let url = LIVE_URL;
  if (target === "dist") {
    const root = path.join(REPO, "dist");
    if (!fs.existsSync(path.join(root, "index.html"))) {
      console.error("dist/ not found: run `npm run build` first");
      process.exit(2);
    }
    // Serve dist/ under /ai-playground/ exactly as GitHub Pages does, without a server.
    await page.route("http://game.test/**", (route) => {
      let p = new URL(route.request().url()).pathname;
      if (!p.startsWith(BASE)) return route.fulfill({ status: 404, body: "outside base path" });
      p = p.slice(BASE.length) || "index.html";
      const file = path.join(root, decodeURIComponent(p));
      if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "not found" });
      route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] || "application/octet-stream" });
    });
    url = `http://game.test${BASE}`;
  }

  if (query) url += `?${query}`;
  const res = await page.goto(url, { waitUntil: "networkidle" });
  console.log(`loaded ${url} -> ${res && res.status()}`);
  // A scenario starts the game; without one (or with an unknown id) the page shows the
  // scenario menu instead.
  await page.waitForFunction(() => window.__game !== undefined || document.querySelector("#menu .menu-item"), null, { timeout: 5000 })
    .catch(() => {});
  const started = await page.evaluate(() => window.__game !== undefined);
  if (/(^|&)scenario=/.test(query) && !started) problems.push("window.__game never appeared (unknown scenario, or the game failed to start)");
  if (!started && !(await page.$("#menu .menu-item"))) problems.push("neither the game nor the scenario menu appeared");

  for (const step of steps) {
    const [op, ...a] = step.split(":");
    switch (op) {
      case "wait": await page.waitForTimeout(+a[0]); break;
      case "hold": await page.keyboard.down(a[0]); await page.waitForTimeout(+a[1]); await page.keyboard.up(a[0]); break;
      case "press": await page.keyboard.press(a[0]); await page.waitForTimeout(50); break;
      case "click": await page.mouse.click(+a[0], +a[1]); await page.waitForTimeout(50); break;
      case "tile":
      case "hover": {
        // The game converts map tile -> screen pixel with its own camera.
        const pt = await page.evaluate(([x, y]) => window.__game.tileToScreen({ x, y }), [+a[0], +a[1]]);
        if (op === "tile") await page.mouse.click(pt.x, pt.y);
        else await page.mouse.move(pt.x, pt.y);
        await page.waitForTimeout(50);
        break;
      }
      case "holdel": {
        const ms = +a[a.length - 1];
        const sel = a.slice(0, -1).join(":");
        const box = await page.locator(sel).boundingBox();
        if (!box) { console.error(`holdel: ${sel} not visible`); process.exitCode = 2; break; }
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up();
        await page.waitForTimeout(50);
        break;
      }
      case "idle":
        await page.waitForFunction(() => window.__game.state.destination === null, null, { timeout: 20000 });
        await page.waitForTimeout(400); // let the last step's animation finish
        break;
      case "shot": {
        const f = path.join(out, `${a[0]}.png`);
        await page.screenshot({ path: f });
        console.log(`screenshot ${f}`);
        break;
      }
      case "eval": {
        const expr = a.join(":");
        const v = await page.evaluate((e) => JSON.stringify((0, eval)(e)), expr);
        console.log(`eval ${expr} => ${v}`);
        break;
      }
      default: console.error(`unknown step: ${step}`); process.exitCode = 2;
    }
  }

  await browser.close();
  if (problems.length) {
    console.log("PROBLEMS:\n  " + problems.join("\n  "));
    process.exitCode = 1;
  } else {
    console.log("no errors");
  }
})();
