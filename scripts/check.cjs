/**
 * `npm run check`: everything that must hold before a push, all at the same time.
 * Prints one line per part, and the full output of the parts that fail.
 */
const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const bin = (name) => path.join(root, "node_modules", name);

const parts = [
  ["types", bin("typescript/bin/tsc"), "--noEmit"],
  ["function types", bin("typescript/bin/tsc"), "--noEmit", "-p", "firebase/functions"],
  ["lint", bin("eslint/bin/eslint.js"), ".", "--max-warnings", "0"],
  ["tests", bin("jest/bin/jest.js"), "--maxWorkers=50%"],
  ["demo city", "scripts/check-demo.cjs"],
  ["security rules", "firebase/tests/run.mjs"],
];

const missing = ["", "firebase/functions", "firebase/tests"].filter(
  (dir) => !existsSync(path.join(root, dir, "node_modules")),
);
if (missing.length) {
  console.error("Packages are missing. Run: npm run setup");
  process.exit(1);
}

const run = ([name, ...args]) =>
  new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, args, { cwd: root });
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("close", (code) => {
      const ok = code === 0;
      console.log(`${ok ? "ok    " : "FAILED"} ${name} (${Math.round((Date.now() - started) / 1000)} s)`);
      resolve({ name, ok, output });
    });
  });

Promise.all(parts.map(run)).then((results) => {
  const failed = results.filter((r) => !r.ok);
  for (const { name, output } of failed) console.log(`\n===== ${name} =====\n${output.trim()}`);
  console.log(
    failed.length ? `\nFailed: ${failed.map((r) => r.name).join(", ")}` : "\nEverything passes.",
  );
  process.exit(failed.length ? 1 : 0);
});
