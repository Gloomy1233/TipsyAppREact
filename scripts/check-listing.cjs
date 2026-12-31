/** Counts the letters of every text in docs/release/listing.md against its limit. */
const fs = require("node:fs");
const path = require("node:path");

const text = fs.readFileSync(path.resolve(__dirname, "../docs/release/listing.md"), "utf8").replace(/\r/g, "");
let bad = 0;
for (const [, name, max, body] of text.matchAll(/```text (\S+) max=(\d+)\n([\s\S]*?)\n```/g)) {
  const length = [...body].length;
  if (length > Number(max)) bad++;
  console.log(`${length > Number(max) ? "TOO LONG" : "ok      "} ${name}: ${length} of ${max}`);
}
process.exit(bad ? 1 : 0);
