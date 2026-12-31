/**
 * Builds the release version of the Android app on this computer, to try it:
 *
 *   npm run release:build            an .apk for an emulator and for phones
 *   npm run release:build -- --aab   the bundle a store would get
 *
 * It is signed with a test key, so no store accepts it. The real one is made by
 * `eas build`: docs/renewal/NEEDS-YOU.md.
 */
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const windows = process.platform === "win32";
const bundle = process.argv.includes("--aab");

/** The first Java that is new enough and starts. The one in PATH here is too old. */
const java = [
  process.env.JAVA_HOME,
  "C:/Program Files/Android/Android Studio/jbr",
  "C:/Program Files/Android/Android Studio1/jbr",
  "/Applications/Android Studio.app/Contents/jbr/Contents/Home",
].find((home) => {
  if (!home) return false;
  const { status, stderr } = spawnSync(path.join(home, "bin/java"), ["-version"], { encoding: "utf8" });
  return status === 0 && Number(stderr.match(/version "(\d+)/)?.[1]) >= 17;
});
const sdk = [
  process.env.ANDROID_HOME,
  path.join(os.homedir(), "AppData/Local/Android/Sdk"),
  path.join(os.homedir(), "Library/Android/sdk"),
].find((dir) => dir && fs.existsSync(dir));
if (!java || !sdk) {
  console.error(`Not found: ${java ? "the Android SDK (ANDROID_HOME)" : "Java 17 or newer (JAVA_HOME)"}. Android Studio has both.`);
  process.exit(1);
}

// Java opens its local connections through files here. In some apps' private
// folders, such as the Claude app's, that fails with "loopback connection".
const sockets = path.join(os.homedir(), ".gradle", "tmp").replace(/\\/g, "/");
fs.mkdirSync(sockets, { recursive: true });

// Windows tools stop at paths of 260 characters. CMake shortens its file names to
// fit, but only when the folder it builds in leaves it enough room.
const shortPaths = path.join(os.homedir(), ".gradle", "tmp", "short-paths.gradle");
fs.writeFileSync(
  shortPaths,
  `allprojects {
  if (path == ":app") {
    plugins.withId("com.android.application") {
      android.externalNativeBuild.cmake.buildStagingDirectory = new File("${path.join(os.homedir(), ".gradle", "tipsy").replace(/\\/g, "/")}")
    }
  }
}
`,
);

const { base } = require("../eas.json").build;
const env = {
  ...process.env,
  // What `eas build` uses, so that nothing from .env gets in.
  EXPO_PUBLIC_EMULATOR_HOST: "",
  ...base.env,
  NODE_ENV: "production",
  JAVA_HOME: java,
  ANDROID_HOME: sdk,
  JAVA_TOOL_OPTIONS: `-Djdk.net.unixdomain.tmpdir=${sockets}`,
};
const run = (command, args, cwd) => execFileSync(command, args, { cwd, env, stdio: "inherit", shell: windows });

run("npx", ["expo", "prebuild", "--platform", "android", "--no-install"], root);
run(
  windows ? ".\\gradlew.bat" : "./gradlew",
  [
    bundle ? ":app:bundleRelease" : ":app:assembleRelease",
    ...(bundle ? [] : ["-PreactNativeArchitectures=arm64-v8a,x86_64"]),
    "-Pandroid.enableJetifier=false",
    "--no-configuration-cache",
    ...(windows ? ["--init-script", `"${shortPaths}"`] : []),
    `"-Dorg.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g -Djdk.net.unixdomain.tmpdir=${sockets}"`,
    "--console=plain",
    "-q",
  ],
  path.join(root, "android"),
);
run("node", ["scripts/check-release.cjs"], root);
