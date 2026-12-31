const { withAndroidManifest } = require("expo/config-plugins");

const WRITE = "android.permission.WRITE_EXTERNAL_STORAGE";

/**
 * Two libraries ask for all files on the phone. Tipsy only needs it for the camera
 * on Android 9 and older; newer ones have the photo picker. Reading files is
 * blocked in app.json.
 */
module.exports = (config) =>
  withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    const others = (manifest["uses-permission"] ?? []).filter((p) => p.$["android:name"] !== WRITE);
    manifest["uses-permission"] = [
      ...others,
      { $: { "android:name": WRITE, "android:maxSdkVersion": "28", "tools:replace": "android:maxSdkVersion" } },
    ];
    return c;
  });
