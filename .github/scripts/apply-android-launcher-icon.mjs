import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const favicon = readFileSync("public/favicon.svg", "utf8");
const requiredBrandParts = [
  'fill="#6f4e37"',
  "M15 45 29 16h7l14 29h-9l-3-7H27l-3 7z",
  "M49 9v12M43 15h12",
];
for (const part of requiredBrandParts) {
  if (!favicon.includes(part)) {
    throw new Error("Ads+ favicon brand source changed; review the launcher vector before building.");
  }
}

const res = "android/app/src/main/res";
const androidNs = "http://schemas.android.com/apk/res/android";

function writeResource(relativePath, content) {
  const path = res + "/" + relativePath;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content + "\n", "utf8");
}

const legacyVector =
  '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<vector xmlns:android="' + androidNs + '"\n' +
  '    android:width="48dp"\n' +
  '    android:height="48dp"\n' +
  '    android:viewportWidth="64"\n' +
  '    android:viewportHeight="64">\n' +
  '    <path android:fillColor="#6F4E37" android:pathData="M19,0H45A19,19 0,0 1 64,19V45A19,19 0,0 1 45,64H19A19,19 0,0 1 0,45V19A19,19 0,0 1 19,0Z" />\n' +
  '    <path android:fillColor="#FFFFFF" android:pathData="M15,45L29,16H36L50,45H41L38,38H27L24,45Z" />\n' +
  '    <path android:fillColor="#00000000" android:strokeColor="#E6E0F0" android:strokeWidth="4" android:strokeLineCap="round" android:pathData="M49,9V21M43,15H55" />\n' +
  '</vector>';

const adaptiveForeground =
  '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<vector xmlns:android="' + androidNs + '" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n' +
  '    <group android:scaleX="1.4" android:scaleY="1.4" android:translateX="9.2" android:translateY="7.7">\n' +
  '        <path android:fillColor="#FFFFFF" android:pathData="M15,45L29,16H36L50,45H41L38,38H27L24,45Z" />\n' +
  '        <path android:fillColor="#00000000" android:strokeColor="#E6E0F0" android:strokeWidth="4" android:strokeLineCap="round" android:pathData="M49,9V21M43,15H55" />\n' +
  '    </group>\n' +
  '</vector>';

const adaptiveIcon =
  '<?xml version="1.0" encoding="utf-8"?>\n' +
  '<adaptive-icon xmlns:android="' + androidNs + '">\n' +
  '    <background android:drawable="@color/adsplus_icon_background" />\n' +
  '    <foreground android:drawable="@drawable/adsplus_launcher_foreground" />\n' +
  '</adaptive-icon>';

writeResource("values/adsplus_launcher_colors.xml",
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="adsplus_icon_background">#6F4E37</color>\n</resources>');
writeResource("drawable/adsplus_launcher_foreground.xml", adaptiveForeground);
writeResource("mipmap-anydpi-v21/ic_launcher.xml", legacyVector);
writeResource("mipmap-anydpi-v21/ic_launcher_round.xml", legacyVector);
writeResource("mipmap-anydpi-v26/ic_launcher.xml", adaptiveIcon);
writeResource("mipmap-anydpi-v26/ic_launcher_round.xml", adaptiveIcon);

const manifestPath = "android/app/src/main/AndroidManifest.xml";
if (!existsSync(manifestPath)) throw new Error("Capacitor AndroidManifest.xml was not generated.");
let manifest = readFileSync(manifestPath, "utf8");
if (!manifest.includes('android:icon="@mipmap/ic_launcher"')) {
  throw new Error("AndroidManifest.xml does not reference @mipmap/ic_launcher.");
}
if (!manifest.includes("android:roundIcon=")) {
  manifest = manifest.replace(
    'android:icon="@mipmap/ic_launcher"',
    'android:icon="@mipmap/ic_launcher" android:roundIcon="@mipmap/ic_launcher_round"'
  );
  writeFileSync(manifestPath, manifest, "utf8");
}

console.log("Ads+ launcher branding applied: mocha-brown background, white A, lavender plus.");
