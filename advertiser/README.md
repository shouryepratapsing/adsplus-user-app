# Ads+ Studio — Advertiser app

Standalone Vite + React app in the \`advertiser/\` directory.

## Local development
\`\`\`sh
cd advertiser
npm install
npm run dev
\`\`\`

## Build
\`\`\`sh
npm run build
\`\`\`

## Netlify
Use this directory as the Netlify base directory:
- Base directory: \`advertiser\`
- Build command: \`npm run build\`
- Publish directory: \`dist\`

This app is intentionally isolated from the existing user app. Do not change
\`user.adsplusprof.me\` or the existing app's build settings when deploying it.

## Current behavior
- No login or signup screen is included by request.
- Dashboard, campaign wizard, analytics, wallet, transaction history, audience,
  settings and help use clearly labeled demo data.
- Demo campaign submission is local to the browser and does not activate a live ad.
- Payment buttons do not charge money.
- The API client exposes authenticated functions for the later login integration.
- Set \`VITE_ADSPLUS_API_URL\` to point to a staging API when integrating.

The current extension ad-serving endpoint charges on verified impressions using
its existing campaign rate field. Do not label this as CPM until impression-price
semantics are changed and verified end-to-end.