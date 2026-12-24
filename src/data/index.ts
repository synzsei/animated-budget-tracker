import * as SecureStore from 'expo-secure-store';

import { createDataLayer } from './data-layer';

export type { Account, Credentials } from './accounts';
export { RefusedError, ServerUnreachableError, SignedOutError, type RefusalReason } from './errors';

/** Empty means the development server that is serving the app. */
export const serverUrl = process.env.EXPO_PUBLIC_SERVER_URL ?? '';

export const data = createDataLayer({
  serverUrl: serverUrl || developmentServerUrl(),
  secureStorage: SecureStore,
  fetch: (url, init) => fetch(url, init),
});

/** Expo describes the server that sent the app in `location`. A built app has none. */
function developmentServerUrl(): string {
  const { location } = globalThis as { location?: { origin?: string } };
  return location?.origin ?? '';
}
