/**
 * Takes real pictures of the app in the demo city, in a browser nobody sees.
 * Needs the demo's dev server: EXPO_PUBLIC_USE_DEMO=1, `npx expo start --offline`.
 *
 *   node scripts/shoot.cjs <file of shots> [--only name,name] [--out folder]
 *                          [--look neon] [--theme dark] [--width 390] [--height 844] [--port 9333]
 *
 * The file exports a list of `{ name, as?, go?, do?, full? }`. `do` gets the page's helpers.
 */
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const WebSocket = require("ws");

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? fallback : args[at + 1];
};
const BASE = flag("base", "http://localhost:8081");
const WIDTH = Number(flag("width", 390));
const HEIGHT = Number(flag("height", 844));
const PORT = Number(flag("port", 9333));
// The browser's own density. One that is only emulated cuts off the map, which is a page in a frame.
const SCALE = Number(flag("scale", 1.5));
const QUALITY = Number(flag("quality", 80));
const OUT = path.resolve(flag("out", "docs/guide"));
const only = flag("only", "").split(",").filter(Boolean);

const BROWSERS = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function open() {
  const browser = BROWSERS.find((file) => fs.existsSync(file));
  if (!browser) throw new Error("No Edge or Chrome found");
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "tipsy-shots-"));
  const child = spawn(
    browser,
    ["--headless=new", `--force-device-scale-factor=${SCALE}`, `--remote-debugging-port=${PORT}`, `--user-data-dir=${home}`, "--no-first-run", "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "about:blank"],
    { stdio: "ignore" },
  );
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    const list = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).catch(() => []);
    target = list.find((t) => t.type === "page");
  }
  if (!target) throw new Error("The browser didn't start");
  const socket = new WebSocket(target.webSocketDebuggerUrl, { maxPayload: 1 << 28 });
  await new Promise((done, fail) => socket.once("open", done).once("error", fail));
  let last = 0;
  const waiting = new Map();
  const problems = [];
  socket.on("message", (raw) => {
    const message = JSON.parse(raw);
    if (message.id) {
      const { done, fail } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else done(message.result);
    } else if (message.method === "Runtime.exceptionThrown") {
      problems.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    } else if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
      problems.push(message.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300));
    }
  });
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      const id = ++last;
      waiting.set(id, { done, fail });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const close = async () => {
    await Promise.race([send("Browser.close").catch(() => {}), sleep(1500)]);
    socket.terminate();
    child.kill();
    await sleep(400);
    // Only a folder of its own in the system's place for such things. What is still held goes with the next cleanup.
    try {
      fs.rmSync(home, { recursive: true, force: true });
    } catch {}
  };
  return { send, close, problems };
}

/** In the page: the smallest visible thing that says these words, by its label or its text. */
const FIND = `(words, nth = 0) => {
  const low = words.toLowerCase();
  const seen = [...document.querySelectorAll("*")].filter((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  });
  const says = (e) => e.getAttribute("aria-label") ?? (e.childElementCount === 0 ? e.textContent : null) ?? e.getAttribute("placeholder") ?? "";
  const on = (e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && (e.contains(top) || top.contains(e)); };
  const hits = seen.filter((e) => says(e).trim().toLowerCase() === low).concat(seen.filter((e) => says(e).toLowerCase().includes(low)));
  const hit = [...new Set(hits)].filter(on)[nth];
  if (!hit) return null;
  const r = hit.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}`;

async function main() {
  const shots = require(path.resolve(args[0])).filter((s) => !only.length || only.includes(s.name));
  const { send, close, problems } = await open();
  const js = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const find = (words, nth) => js(`(${FIND})(${JSON.stringify(words)}, ${nth ?? 0})`);
  const page = {
    js,
    sleep,
    /** Waits until the words are on the screen. */
    async see(words, ms = 8000) {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        const at = await find(words);
        if (at) return at;
        await sleep(200);
      }
      throw new Error(`Not on the screen: "${words}"`);
    },
    async tapAt(x, y) {
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      await sleep(450);
    },
    async tap(words, nth) {
      await page.see(words);
      const at = await find(words, nth);
      if (!at) throw new Error(`Nothing to tap: "${words}"`);
      await page.tapAt(at.x, at.y);
    },
    async type(text) {
      await send("Input.insertText", { text });
      await sleep(150);
    },
    async go(route) {
      await send("Page.navigate", { url: `${BASE}/${route.replace(/^\//, "")}` });
      await sleep(600);
      await js(`new Promise((done) => { const t = setInterval(() => { if (document.body && document.body.innerText.trim().length > 20) { clearInterval(t); done(true); } }, 100); setTimeout(() => { clearInterval(t); done(false); }, 60000); })`);
      await sleep(1100);
    },
    /** Brings the words into the middle of the screen, in whichever list holds them. */
    async scrollTo(words, block = "center") {
      const found = await js(`(() => { const low = ${JSON.stringify(words.toLowerCase())}; const e = [...document.querySelectorAll("*")].filter((e) => e.childElementCount === 0 && e.textContent.trim().toLowerCase().includes(low) && e.getClientRects().length).at(0); if (!e) return false; e.scrollIntoView({ block: "${block}" }); return true; })()`);
      if (!found) throw new Error(`Nowhere on the page: "${words}"`);
      await sleep(500);
    },
    async wheel(dy) {
      await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: WIDTH / 2, y: HEIGHT / 2, deltaX: 0, deltaY: dy });
      await sleep(700);
    },
    async signIn(handle) {
      // As the app keeps it on the phone: signing in by hand for every picture takes ten times as long.
      await js(`(() => { localStorage.setItem("tipsy.backend.demo", "true"); })()`);
      await page.go("settings");
      if (await find("Sign out")) await page.tap("Sign out");
      await page.go("login");
      await page.tap("Email");
      await page.type(`${handle}@tipsy.demo`);
      await page.tap("Password");
      await page.type("tipsy-demo");
      await page.tap("Sign in", 1).catch(() => page.tap("Sign in"));
      await sleep(1800);
    },
    async shot(name) {
      fs.mkdirSync(OUT, { recursive: true });
      const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: QUALITY });
      fs.writeFileSync(path.join(OUT, `${name}.jpg`), Buffer.from(data, "base64"));
    },
  };
  let failed = 0;
  try {
    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 0, mobile: false });
    await page.go("welcome");
    await js(`(() => { localStorage.setItem("tipsy.look", ${JSON.stringify(flag("look", "neon"))}); localStorage.setItem("tipsy.theme", ${JSON.stringify(flag("theme", "dark"))}); })()`);
    await page.go("welcome");
    let who = null;
    let lost = false;
    for (const s of shots) {
      const began = Date.now();
      // It goes on from a picture that didn't work out.
      if (lost && !s.go) {
        failed++;
        console.log(`SKIPPED ${s.name}`);
        continue;
      }
      lost = false;
      try {
        const as = s.as === undefined ? "me" : s.as;
        if (as !== who) {
          if (who && as === null) {
            await page.go("settings");
            await page.scrollTo("Sign out");
            await page.tap("Sign out");
            // "Sign out?"
            await page.tap("Sign out");
            // Or the next page opens before the browser has forgotten who I am.
            await sleep(2500);
          } else if (as === "me" && who === null) {
            await page.go("welcome");
            await page.tap(s.demo ?? ((await find("Explore the demo city")) ? "Explore the demo city" : "Look around first"));
            await sleep(2500);
          } else if (as) await page.signIn(as === "me" ? "alex" : as);
          who = as;
        }
        if (s.go) await page.go(s.go);
        if (s.do) await s.do(page);
        if (s.shot !== false) await page.shot(s.name);
        console.log(`${s.name}  ${((Date.now() - began) / 1000).toFixed(1)}s`);
      } catch (e) {
        failed++;
        lost = true;
        await page.shot(`failed-${s.name}`).catch(() => {});
        console.log(`FAILED ${s.name}: ${e.message}`);
      }
    }
  } finally {
    await close();
  }
  const seen = [...new Set(problems)];
  if (seen.length) console.log(`\nThe page complained ${problems.length} times:\n${seen.slice(0, 12).map((p) => `- ${p.slice(0, 240)}`).join("\n")}`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
