import Constants from 'expo-constants';
import * as secureStorage from 'expo-secure-store';

import { createDataLayer } from './data-layer';

export type { Credentials } from './data-layer';
export * from './errors';

const serverUrl = process.env.EXPO_PUBLIC_SERVER_URL || developmentServerUrl();

export const data = createDataLayer({
  serverUrl,
  fetch: (url, init) => fetch(url, init),
  secureStorage,
});

/** The computer that is serving the app, which runs the API routes too. */
function developmentServerUrl() {
  return `http://${Constants.expoConfig?.hostUri ?? 'localhost:8081'}`;
}
