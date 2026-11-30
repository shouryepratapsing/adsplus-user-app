# Ads+ User App

React + Vite account dashboard with Overview, Earnings, Wallet, Profile, Help and an admin surface. Authentication uses Firebase Google Sign-In and the Ads+ API.

## Live-data safety
- No fake wallet balances or reward records are generated.
- Wallet balance is converted from server milli-paise to display paise with integer arithmetic.
- Payout history is loaded from the server and submissions include an idempotency key.
- Referral and coupon functionality is outside this release and is not exposed in the user interface.
- `public/adsplus-config.json` points the production app to `https://api.adsplusprof.me`; feature flags remain fail-closed until real advertiser verification.

## Development
```sh
npm install
npm run build
npm run dev -- --host 0.0.0.0
```
See [API-CONTRACT.md](./API-CONTRACT.md) for the current endpoint contract.

## Android Google Sign-In setup

The Android app uses the native Firebase Credential Manager flow and exchanges the Google ID token into the Firebase JavaScript session used by the Ads+ API.

Before native Google Sign-In can complete:

1. Register an Android app in the `adsplus-user-app` Firebase project with package name `me.adsplus.userapp`.
2. Add the SHA-1 certificate fingerprint used to sign the APK in Firebase Project Settings.
3. Enable the Google provider in Firebase Authentication.
4. Place the matching `google-services.json` at the repository root. The Android build script copies it into the generated Capacitor Android project and enables the Google Services Gradle plugin.

The JSON is a client configuration file, not a server credential. Restrict the Firebase/Google API key to the intended Android package and signing certificate. The Android build intentionally warns when the file is absent; a successful APK compile alone does not mean native Google Sign-In has been configured.
