import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useReducedMotion } from 'react-native-reanimated';

import { UnconfirmedProvider, useAccount, useSessionCheck } from '@/account-state';
import { colors } from '@/ui/theme';

const queryClient = new QueryClient({
  // Report a failure at once and let the person retry, instead of retrying silently for a while.
  defaultOptions: { queries: { retry: false } },
});

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <UnconfirmedProvider>
        <StatusBar style="dark" />
        <Screens />
      </UnconfirmedProvider>
    </QueryClientProvider>
  );
}

function Screens() {
  const account = useAccount();
  const reduceMotion = useReducedMotion();
  useSessionCheck();
  // Reading the phone's storage takes a moment, too short to show anything for.
  if (account === undefined) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'fade' : 'default',
        contentStyle: { backgroundColor: colors.canvas },
      }}>
      <Stack.Protected guard={account !== null}>
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={account === null}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="confirm-email" />
      </Stack.Protected>
    </Stack>
  );
}
