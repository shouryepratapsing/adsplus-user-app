import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Build Android's native vector directly from the exact repository artwork.
// This avoids re-encoding a PNG as text, and keeps the full a+, plus and wordmark.
const sourcePath = "public/adsplus-logo-white.svg";
if (!existsSync(sourcePath)) {
  throw new Error("The supplied white Ads+ logo SVG is missing: " + sourcePath);
}
const svg = readFileSync(sourcePath, "utf8");
if (!svg.includes('viewBox="0 0 1040 1040"')) {
  throw new Error("Unexpected Ads+ logo SVG viewBox.");
}
const pathMatch = svg.match(/<path\s+fill="#FFFFFF"\s+fill-rule="evenodd"\s+d="([^"]+)"\s*\/>/);
if (!pathMatch || pathMatch[1].length < 1000) {
  throw new Error("Could not read the supplied full white Ads+ logo vector path.");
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
writeResource("drawable/adsplus_launcher_vector.xml", vector);

const foreground = [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<inset xmlns:android="' + androidNs + '"',
  '    android:drawable="@drawable/adsplus_launcher_vector"',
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

// Capacitor's template also creates density-specific Android robot icons.
// Remove those stale fallbacks so every supported Android API uses the Ads+
// legacy layer-list (API 21–25) or the Ads+ adaptive icon (API 26+).
for (const density of ["ldpi", "mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]) {
  for (const name of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]) {
    const staleIcon = res + "/mipmap-" + density + "/" + name;
    if (existsSync(staleIcon)) unlinkSync(staleIcon);
  }
}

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

// Firebase Android client config is committed in a dedicated folder so the
// generated Capacitor project receives it on every CI build.
const googleServicesSource = "firebase/google-services.json";
if (!existsSync(googleServicesSource)) {
  throw new Error("Missing firebase/google-services.json; native Google Sign-In cannot be built.");
}
const googleServices = JSON.parse(readFileSync(googleServicesSource, "utf8"));
if (googleServices?.project_info?.project_id !== "adsplus-user-app") {
  throw new Error("Firebase Android config belongs to a different Firebase project.");
}
const androidClient = (googleServices.client || []).find(
  (client) => client?.client_info?.android_client_info?.package_name === "me.adsplus.userapp"
);
if (!androidClient) {
  throw new Error("Firebase Android config does not contain package me.adsplus.userapp.");
}
const androidOauth = (androidClient.oauth_client || []).find(
  (client) => client?.client_type === 1 && client?.android_info?.package_name === "me.adsplus.userapp"
);
if (!androidOauth || !/^[a-f0-9]{40}$/i.test(androidOauth.android_info.certificate_hash || "")) {
  throw new Error("Firebase Android config is missing a valid SHA-1 OAuth client for me.adsplus.userapp.");
}
const googleServicesDest = "android/app/google-services.json";
copyFileSync(googleServicesSource, googleServicesDest);

const rootGradlePath = "android/build.gradle";
let rootGradle = readFileSync(rootGradlePath, "utf8");
if (!rootGradle.includes("com.google.gms:google-services")) {
  if (!/dependencies\s*\{/.test(rootGradle)) {
    throw new Error("Could not locate root Gradle dependencies block for Google Services plugin.");
  }
  rootGradle = rootGradle.replace(
    /dependencies\s*\{/,
    "dependencies {\n        classpath 'com.google.gms:google-services:4.4.2'"
  );
  writeFileSync(rootGradlePath, rootGradle, "utf8");
}
if (!rootGradle.includes("com.google.gms:google-services")) {
  throw new Error("Google Services Gradle classpath was not added.");
}

const appGradlePath = "android/app/build.gradle";
let appGradle = readFileSync(appGradlePath, "utf8");

// Bind Android's debug variant explicitly to the same cached keystore whose
// SHA-1 was registered in Firebase. Do not rely on AGP's implicit debug key.
if (!appGradle.includes("adsplusStableDebugSigning")) {
  const androidBlock = /android\\s*\\{/;
  const buildTypesBlock = /buildTypes\\s*\\{/;
  if (!androidBlock.test(appGradle) || !buildTypesBlock.test(appGradle)) {
    throw new Error("Could not locate Android and buildTypes blocks for stable debug signing.");
  }
  appGradle = appGradle.replace(
    androidBlock,
    'android {\\n    // adsplusStableDebugSigning\\n    signingConfigs {\\n        debug {\\n            storeFile file(System.getenv("HOME") + "/.android/debug.keystore")\\n            storePassword "android"\\n            keyAlias "androiddebugkey"\\n            keyPassword "android"\\n        }\\n    }'
  );
  appGradle = appGradle.replace(
    buildTypesBlock,
    'buildTypes {\\n        debug {\\n            signingConfig signingConfigs.debug\\n        }'
  );
  writeFileSync(appGradlePath, appGradle, "utf8");
}
if (!appGradle.includes("com.google.gms.google-services")) {
  appGradle += "\napply plugin: 'com.google.gms.google-services'\n";
  writeFileSync(appGradlePath, appGradle, "utf8");
}
if (!appGradle.includes("com.google.gms.google-services")) {
  throw new Error("Google Services Gradle plugin was not applied to the Android app.");
}
console.log("PASS: matching Firebase Android config copied; Google Services Gradle plugin enabled.");

console.log("PASS: launcher vector generated from public/adsplus-logo-white.svg.");
console.log("PASS: Android launcher uses a safe inset for the full a+ mark and adsplus wordmark.");
console.log("PASS: mocha-brown legacy and adaptive Android launcher icons generated; default Android bitmap fallbacks removed.");
console.log("PASS: native Google Credential Manager dependencies enabled.");
