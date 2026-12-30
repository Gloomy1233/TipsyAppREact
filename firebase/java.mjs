// Finds a Java the Firebase emulators can run on.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

const exe = process.platform === "win32" ? "java.exe" : "java";

/** Real folder and major version of a java. Oracle's one on PATH is only a launcher: stopping it
 *  would leave the emulator running. */
const inspect = (java) => {
  const { stderr } = spawnSync(java, ["-XshowSettings:properties", "-version"], { encoding: "utf8" });
  return {
    bin: join(/java\.home = (.+)/.exec(stderr ?? "")?.[1]?.trim() ?? "", "bin"),
    major: Number(/version "(\d+)/.exec(stderr ?? "")?.[1] ?? 0),
  };
};

/** Folder with a Java 11 or newer. An old one often comes first on PATH, so look further. */
export function findJava() {
  const jdks = join(homedir(), ".jdks");
  const homes = [
    process.env.JAVA_HOME,
    ...(existsSync(jdks) ? readdirSync(jdks).map((d) => join(jdks, d)) : []),
  ].filter(Boolean);
  const bins = [...(process.env.PATH ?? "").split(delimiter), ...homes.map((h) => join(h, "bin"))];
  const found = bins
    .filter((bin) => bin && existsSync(join(bin, exe)))
    .map((bin) => inspect(join(bin, exe)))
    .filter((j) => j.major >= 11);
  // From Java 16 on, the emulator can crash on Windows (it fails to open a local socket).
  return (found.find((j) => j.major < 16) ?? found[0])?.bin;
}
