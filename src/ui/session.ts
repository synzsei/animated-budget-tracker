import { useQuery, useQueryClient } from '@tanstack/react-query';

import { data } from '@/data';

const signedInKey = ['signed-in'];

/** Undefined until the phone's secure storage has been read. */
export function useSignedIn(): boolean | undefined {
  return useQuery({ queryKey: signedInKey, queryFn: () => data.isSignedIn(), staleTime: Infinity })
    .data;
}

/** Moves to the screens for a signed-in or signed-out user. Call it after signing in or out. */
export function useSessionChange() {
  const queries = useQueryClient();
  return {
    markSignedIn: () => queries.setQueryData(signedInKey, true),
    markSignedOut: () => {
      // What was loaded for this user is also held in memory.
      queries.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== signedInKey[0] });
      queries.setQueryData(signedInKey, false);
    },
  };
}
