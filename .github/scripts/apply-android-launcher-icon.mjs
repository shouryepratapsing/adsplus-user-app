import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const sourcePath = "public/adsplus-user-logo-icon-256.png";
if (!existsSync(sourcePath)) {
  throw new Error("The user-supplied Ads+ launcher artwork is missing: " + sourcePath);
}

const source = readFileSync(sourcePath);
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
if (source.length < 24 || !source.subarray(0, 8).equals(pngSignature)) {
  throw new Error(sourcePath + " is not a valid PNG.");
}
const width = source.readUInt32BE(16);
const height = source.readUInt32BE(20);
if (width !== 256 || height !== 256) {
  throw new Error("The supplied logo launcher artwork must be 256x256 pixels.");
}

const res = "android/app/src/main/res";
const androidNs = "http://schemas.android.com/apk/res/android";

function writeResource(relativePath, content) {
  const path = res + "/" + relativePath;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content + "\n", "utf8");
}

const sourceDir = res + "/drawable-nodpi";
mkdirSync(sourceDir, { recursive: true });
const logoDestination = sourceDir + "/adsplus_user_logo.png";
copyFileSync(sourcePath, logoDestination);
if (!readFileSync(logoDestination).equals(source)) {
  throw new Error("Copied Android launcher artwork differs from the user-supplied PNG.");
}

const foreground = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<inset xmlns:android="' + androidNs + '"',
  '    android:drawable="@drawable/adsplus_user_logo"',
  '    android:insetLeft="12dp"',
  '    android:insetTop="12dp"',
  '    android:insetRight="12dp"',
  '    android:insetBottom="12dp" />'
].join("\n");

const background = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<resources>',
  '    <color name="adsplus_icon_background">#6F4E37</color>',
  '</resources>'
].join("\n");

const legacyIcon = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<layer-list xmlns:android="' + androidNs + '">',
  '    <item android:drawable="@color/adsplus_icon_background" />',
  '    <item android:drawable="@drawable/adsplus_launcher_foreground" />',
  '</layer-list>'
].join("\n");

const adaptiveIcon = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<adaptive-icon xmlns:android="' + androidNs + '">',
  '    <background android:drawable="@color/adsplus_icon_background" />',
  '    <foreground android:drawable="@drawable/adsplus_launcher_foreground" />',
  '</adaptive-icon>'
].join("\n");

writeResource("values/adsplus_launcher_colors.xml", background);
writeResource("drawable/adsplus_launcher_foreground.xml", foreground);
writeResource("mipmap-anydpi-v21/ic_launcher.xml", legacyIcon);
writeResource("mipmap-anydpi-v21/ic_launcher_round.xml", legacyIcon);
writeResource("mipmap-anydpi-v26/ic_launcher.xml", adaptiveIcon);
writeResource("mipmap-anydpi-v26/ic_launcher_round.xml", adaptiveIcon);

const manifestPath = "android/app/src/main/AndroidManifest.xml";
if (!existsSync(manifestPath)) {
  throw new Error("Capacitor AndroidManifest.xml was not generated.");
}
let manifest = readFileSync(manifestPath, "utf8");
if (!manifest.includes('android:icon="@mipmap/ic_launcher"')) {
  throw new Error("AndroidManifest.xml does not reference @mipmap/ic_launcher.");
}
if (!manifest.includes('android:roundIcon="@mipmap/ic_launcher_round"')) {
  manifest = manifest.replace(
    'android:icon="@mipmap/ic_launcher"',
    'android:icon="@mipmap/ic_launcher" android:roundIcon="@mipmap/ic_launcher_round"'
  );
  writeFileSync(manifestPath, manifest, "utf8");
}

console.log("PASS: exact user-supplied Ads+ logo PNG copied byte-for-byte.");
console.log("PASS: Android launcher artwork dimensions verified (" + width + "x" + height + ").");
console.log("PASS: Android legacy and adaptive launcher icons use the supplied white wordmark on mocha-brown.");
