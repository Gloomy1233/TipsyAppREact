/**
 * Stops `firebase deploy --only hosting` while a page still has something in
 * [SQUARE BRACKETS] for the owner to fill in. `npm run web:check` lists them.
 */
const fs = require("node:fs");
const path = require("node:path");

const web = path.resolve(__dirname, "../web");
const open = [];
for (const file of fs.readdirSync(web, { recursive: true })) {
  if (!String(file).endsWith(".html")) continue;
  const page = fs.readFileSync(path.join(web, String(file)), "utf8").replace(/<script>[\s\S]*?<\/script>/g, "");
  const gaps = [...new Set(page.match(/\[[A-Z0-9][^\]<]{3,}\]/g) ?? [])];
  for (const gap of gaps) open.push(`web/${String(file).replace(/\\/g, "/")}  ${gap}`);
}
if (open.length) {
  console.error(`Still to fill in:\n${open.join("\n")}`);
  process.exit(1);
}
console.log("The web pages are complete.");
