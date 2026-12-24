import { createAccounts, type SecureStorage } from './accounts';
import { createServerConnection, type Fetch } from './server-connection';

/** The only thing screens talk to. It hides how data is loaded and where it is kept. */
export function createDataLayer({
  serverUrl,
  secureStorage,
  fetch,
}: {
  serverUrl: string;
  secureStorage: SecureStorage;
  fetch: Fetch;
}) {
  const server = createServerConnection({ serverUrl, fetch });
  const { sessionHeaders, ...accounts } = createAccounts({ server, secureStorage });

  return {
    ...accounts,

    async loadGreeting(): Promise<string> {
      const { message } = await server.request('/api/greeting', {
        headers: await sessionHeaders(),
      });
      return message;
    },
  };
}
