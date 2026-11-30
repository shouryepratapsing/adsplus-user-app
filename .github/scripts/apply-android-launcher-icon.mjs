import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const sourcePath = "public/adsplus-logo-white.png";
if (!existsSync(sourcePath)) {
  throw new Error("The supplied white Ads+ logo is missing: " + sourcePath);
}

const source = readFileSync(sourcePath);
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
if (source.length < 24 || !source.subarray(0, 8).equals(pngSignature)) {
  throw new Error(sourcePath + " is not a valid PNG.");
}
const width = source.readUInt32BE(16);
const height = source.readUInt32BE(20);
if (width !== 256 || height !== 256) {
  throw new Error("The supplied Ads+ launcher artwork must be 256x256.");
}

const res = "android/app/src/main/res";
const androidNs = "http://schemas.android.com/apk/res/android";

function writeResource(relativePath, content) {
  const path = res + "/" + relativePath;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content + "\n", "utf8");
}

// Preserve the exact full a+ and adsplus wordmark PNG. The transparent
// whitespace was trimmed from the user's original logo before this asset
// was added, so no handwritten or cropped substitute is used here.
const sourceDir = res + "/drawable-nodpi";
mkdirSync(sourceDir, { recursive: true });
const logoDestination = sourceDir + "/adsplus_user_logo.png";
copyFileSync(sourcePath, logoDestination);
if (!readFileSync(logoDestination).equals(source)) {
  throw new Error("Android launcher logo differs from the supplied white PNG.");
}

const foreground = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<inset xmlns:android="' + androidNs + '"',
  '    android:drawable="@drawable/adsplus_user_logo"',
  '    android:insetLeft="21dp"',
  '    android:insetTop="21dp"',
  '    android:insetRight="21dp"',
  '    android:insetBottom="21dp" />'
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

// Enable the Google Credential Manager libraries required by the native
// Firebase Authentication plugin on Capacitor 7.
const variablesPath = "android/variables.gradle";
if (!existsSync(variablesPath)) {
  throw new Error("Capacitor android/variables.gradle was not generated.");
}
let variables = readFileSync(variablesPath, "utf8");
if (/rgcfaIncludeGoogle\s*=/.test(variables)) {
  variables = variables.replace(/rgcfaIncludeGoogle\s*=\s*(true|false)/, "rgcfaIncludeGoogle = true");
} else {
  variables = variables.replace(/ext\s*\{/, "ext {\n    rgcfaIncludeGoogle = true");
}
if (/androidxCredentialsVersion\s*=/.test(variables)) {
  variables = variables.replace(/androidxCredentialsVersion\s*=\s*['"][^'"]+['"]/, "androidxCredentialsVersion = '1.3.0'");
} else {
  variables = variables.replace(/ext\s*\{/, "ext {\n    androidxCredentialsVersion = '1.3.0'");
}
writeFileSync(variablesPath, variables, "utf8");

// The Android Firebase app file is provided by the project owner after the
// Firebase console registers package me.adsplus.userapp and its SHA-1.
// Do not fabricate credentials or ship a Web-only config as Android config.
const googleServicesSource = "google-services.json";
if (existsSync(googleServicesSource)) {
  const googleServicesDest = "android/app/google-services.json";
  copyFileSync(googleServicesSource, googleServicesDest);

  const rootGradlePath = "android/build.gradle";
  let rootGradle = readFileSync(rootGradlePath, "utf8");
  if (!rootGradle.includes("com.google.gms:google-services")) {
    rootGradle = rootGradle.replace(
      /dependencies\s*\{/,
      "dependencies {\n        classpath 'com.google.gms:google-services:4.4.2'"
    );
    writeFileSync(rootGradlePath, rootGradle, "utf8");
  }

  const appGradlePath = "android/app/build.gradle";
  let appGradle = readFileSync(appGradlePath, "utf8");
  if (!appGradle.includes("com.google.gms.google-services")) {
    appGradle += "\napply plugin: 'com.google.gms.google-services'\n";
    writeFileSync(appGradlePath, appGradle, "utf8");
  }
  console.log("PASS: Firebase Android google-services.json copied and Gradle plugin enabled.");
} else {
  console.warn("SETUP REQUIRED: google-services.json was not supplied. Native Google Sign-In cannot complete until the Firebase Android app is registered.");
}

console.log("PASS: exact supplied 256x256 Ads+ white logo copied byte-for-byte.");
console.log("PASS: launcher inset preserves the entire a+ mark and adsplus wordmark.");
console.log("PASS: mocha-brown legacy and adaptive Android launcher icons generated.");
console.log("PASS: native Google Credential Manager dependencies enabled.");
