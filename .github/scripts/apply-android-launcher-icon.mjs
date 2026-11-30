import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const sourcePath = "public/adsplus-logo-white.svg";
if (!existsSync(sourcePath)) {
  throw new Error("The white transparent Ads+ logo is missing: " + sourcePath);
}

const svg = readFileSync(sourcePath, "utf8");
if (!svg.includes('viewBox="0 0 1040 1040"')) {
  throw new Error("Unexpected Ads+ supplied-logo vector viewBox.");
}
const pathMatch = svg.match(/<path\s+fill="#FFFFFF"\s+fill-rule="evenodd"\s+d="([^"]+)"\s*\/>/);
if (!pathMatch || pathMatch[1].length < 1000) {
  throw new Error("The supplied white Ads+ logo path could not be read.");
}
const logoPath = pathMatch[1];

const res = "android/app/src/main/res";
const androidNs = "http://schemas.android.com/apk/res/android";

function writeResource(relativePath, content) {
  const path = res + "/" + relativePath;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content + "\n", "utf8");
}

const vector = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<vector xmlns:android="' + androidNs + '"',
  '    android:width="108dp"',
  '    android:height="108dp"',
  '    android:viewportWidth="1040"',
  '    android:viewportHeight="1040">',
  '    <path android:fillColor="#FFFFFF" android:fillType="evenOdd" android:pathData="' + logoPath + '" />',
  '</vector>'
].join("\n");

// Android adaptive icons crop to a circular safe zone. Inset the whole supplied
// logo into the center so the a, plus and adsplus wordmark all stay visible.
const foreground = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<inset xmlns:android="' + androidNs + '"',
  '    android:drawable="@drawable/adsplus_launcher_vector"',
  '    android:insetLeft="22dp"',
  '    android:insetTop="22dp"',
  '    android:insetRight="22dp"',
  '    android:insetBottom="22dp" />'
].join("\n");
writeResource("drawable/adsplus_launcher_vector.xml", vector);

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

console.log("PASS: exact white vector artwork loaded from public/adsplus-logo-white.svg.");
console.log("PASS: vector path length " + logoPath.length + "; no bitmap recompression or lossy conversion.");
console.log("PASS: mocha-brown legacy and Android adaptive launcher icons generated.");
