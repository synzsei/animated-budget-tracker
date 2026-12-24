import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { data } from '@/data';
import { useSignedIn } from '@/ui/session';

const queryClient = new QueryClient({
  // Report a failure at once and let the person retry, instead of retrying silently for a while.
  defaultOptions: { queries: { retry: false } },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Screens />
    </QueryClientProvider>
  );
}

function Screens() {
  const signedIn = useSignedIn();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    // Without a connection there is nothing to renew yet. The next launch tries again.
    if (signedIn) data.renewSession().catch(() => {});
  }, [signedIn]);

  // Read from the phone in a moment, so there is no need for a loading screen.
  if (signedIn === undefined) return null;

  return (
    <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? 'fade' : 'default' }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
    </Stack>
  );
}
