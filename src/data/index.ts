import { createDataLayer } from './data-layer';

export { ServerUnreachableError } from './errors';

/** Empty means the development server that is serving the app. */
export const serverUrl = process.env.EXPO_PUBLIC_SERVER_URL ?? '';

export const data = createDataLayer({ serverUrl, fetch: (url, init) => fetch(url, init) });
