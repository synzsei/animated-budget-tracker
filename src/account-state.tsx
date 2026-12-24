import {
  QueryCache,
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { data, SignedOutError, type Account, type Credentials } from '@/data';

const accountKey = ['account'];

export function createQueryClient(): QueryClient {
  const queryClient = new QueryClient({
    // Report a failure at once and let the person retry, instead of retrying silently for a while.
    defaultOptions: { queries: { retry: false } },
    queryCache: new QueryCache({
      onError: (error) => {
        if (error instanceof SignedOutError) checkSession(queryClient);
      },
    }),
  });
  return queryClient;
}

/** Goes back to signing in if the session no longer holds. */
async function checkSession(queryClient: QueryClient) {
  try {
    if (!(await data.checkSession())) forgetEverything(queryClient);
  } catch (error) {
    console.error(error);
  }
}

/** Who is signed in: undefined until the phone's storage was read, null for nobody. */
export function useAccount(): Account | null | undefined {
  const account = useQuery({
    queryKey: accountKey,
    queryFn: data.loadAccount,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  // Without readable storage there is no session to use, so signing in again is the way out.
  return account.isError ? null : account.data;
}

/** Once per launch, checks that the session still holds. Until then the stored one counts. */
export function useSessionCheck() {
  const queryClient = useQueryClient();
  useEffect(() => {
    checkSession(queryClient);
  }, [queryClient]);
}

export function useSignIn() {
  return useMutation({ mutationFn: data.signIn, onSuccess: useSignedInHandler() });
}

export function useConfirmEmail() {
  return useMutation({ mutationFn: data.confirmEmail, onSuccess: useSignedInHandler() });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: data.signOut,
    onSuccess: () => forgetEverything(queryClient),
  });
}

function useSignedInHandler() {
  const queryClient = useQueryClient();
  const { setUnconfirmed } = useUnconfirmed();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: accountKey });
    setUnconfirmed(null);
  };
}

/** Drops all data in memory, so that the next person to sign in can't see any of it. */
function forgetEverything(queryClient: QueryClient) {
  queryClient.setQueryData(accountKey, null);
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== accountKey[0] });
}

const UnconfirmedContext = createContext<{
  unconfirmed: Credentials | null;
  setUnconfirmed: (credentials: Credentials | null) => void;
} | null>(null);

/**
 * Holds what was typed at sign-up until the code is entered, because confirming needs it again.
 * It stays in memory only, out of storage and out of the address of a screen.
 */
export function UnconfirmedProvider({ children }: { children: ReactNode }) {
  const [unconfirmed, setUnconfirmed] = useState<Credentials | null>(null);
  return (
    <UnconfirmedContext value={{ unconfirmed, setUnconfirmed }}>{children}</UnconfirmedContext>
  );
}

export function useUnconfirmed() {
  const context = use(UnconfirmedContext);
  if (!context) throw new Error('useUnconfirmed needs an UnconfirmedProvider around it');
  return context;
}
