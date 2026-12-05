# Better Auth client migration plan

Working branch: `feature/better-auth-client-migration-20261205`  
Base: `main`  
Status: audit/preparation only; no production changes.

## Current client authentication surface

- `src/firebase.js` initializes Firebase JS Auth and GoogleAuthProvider.
- `src/main.jsx` listens with `onAuthStateChanged`, uses Firebase browser popup/redirect flows, and uses Capacitor Firebase Authentication for native Google sign-in.
- The client obtains Firebase ID tokens with `getIdToken(true)` and sends them to the Ads+ API.
- `src/AdminPanel.jsx` also obtains Firebase ID tokens for admin API calls.

## Target client behavior

- Use Better Auth browser client against the Ads+ API with credentialed requests and HttpOnly cookies.
- Do not persist bearer/access tokens in localStorage, sessionStorage, or IndexedDB.
- Keep native Android Google sign-in support, but exchange the Google credential with the API through a server-verified OAuth flow; never trust a client-supplied email or profile as account-link proof.
- Replace every API Bearer-token dependency consistently, including admin UI, and retain the existing UI/session state contract where possible.
- On logout, revoke the server session and clear client state.
- Handle email verification, password reset, expired sessions, and suspended accounts explicitly.

## Files requiring implementation review

- `src/firebase.js`
- `src/main.jsx`
- `src/AdminPanel.jsx`
- API client modules and any fetch wrappers that attach `Authorization: Bearer`
- Capacitor Android OAuth callback/configuration

## Safety gates

Do not remove Firebase dependencies or the existing Firebase login flow until the API Better Auth endpoints, native Google exchange, and all protected API routes have passed staging integration tests. No production build/deploy is part of this branch.
