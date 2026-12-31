const { existsSync } = require("node:fs");
const path = require("node:path");

/**
 * Everything fixed is in app.json. This adds the file that push on Android needs,
 * once the owner has downloaded it: see docs/renewal/NEEDS-YOU.md.
 */
module.exports = ({ config }) => {
  const google = "google-services.json";
  if (!existsSync(path.join(__dirname, google))) return config;
  return { ...config, android: { ...config.android, googleServicesFile: `./${google}` } };
};
