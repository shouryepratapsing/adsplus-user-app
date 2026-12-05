# Better Auth client integration

The browser user app and Advertiser Studio use the Ads+ API's Better Auth session endpoint at `/api/auth`.

- Browser sessions are HttpOnly, Secure, SameSite cookies; the frontend does not persist access tokens in localStorage.
- Browser API calls use `credentials: include`.
- Google OAuth and email/password use the same Better Auth identity.
- Email sign-up is not usable until the verification email has been confirmed.
- Existing Firebase-linked Ads+ user UUIDs are resolved server-side by verified email and preserved by the API identity bridge.
- The Android native app and browser extension remain on the Firebase bearer-token compatibility path until their separate migration and verification are complete.
- Do not change the public API origin or merge this feature branch into the staging deployment until the API migration, schema, mail delivery, OAuth, and build checks pass.
