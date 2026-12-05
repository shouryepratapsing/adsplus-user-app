import { createAuthClient } from 'better-auth/react';
import { phoneNumberClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_ADSPLUS_API_URL || 'https://adsplus-api-staging.onrender.com',
  plugins: [phoneNumberClient()],
  fetchOptions: { credentials: 'include' }
});
