# Ads+ — isolated Netlify demo

This branch is a **separate, login-free UI preview** copied from the Ads+ user app.

## Isolation guarantees

- This branch does not change `main`, the Render staging branch, or `user.adsplusprof.me`.
- Firebase/Google sign-in is not imported or initialized by the demo app.
- The demo app makes no HTTP/API requests.
- Earnings and activity are sample values only.
- Payouts are disabled; feedback is a local preview only.
- The app is not connected to a real wallet, advertiser, user account, or payment provider.
- Search indexing is disabled in `index.html`.

## Navigation work

The existing Home, Earnings, Wallet, and Profile tabs are retained. Only the mobile bottom navigation is restyled as a floating dock with a moving gradient indicator and bounce/tilt/beat/wave icon feedback. The desktop sidebar and page layouts are retained.

## Netlify settings

The included `netlify.toml` configures:

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Node.js: `24`

No environment variables or secrets are required.

## Deploy this branch as a separate Netlify site

In Netlify, create a new site from Git and select:

- Repository: `shouryepratapsing/adsplus-user-app`
- Branch: `netlify-demo-floating-dock-20261202`

Do not select `main` or the Render staging branch. Netlify should read the build and publish settings from `netlify.toml`.
