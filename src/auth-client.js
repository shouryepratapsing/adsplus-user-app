import { createAuthClient } from 'better-auth/react';
import { phoneNumberClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://adsplus-api-staging.onrender.com',
  plugins: [phoneNumberClient()],
  fetchOptions: { credentials: 'include' }
});
