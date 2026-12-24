import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import {
  createQueryClient,
  UnconfirmedProvider,
  useAccount,
  useSessionCheck,
} from '@/account-state';
import { colors } from '@/ui/theme';
import { useReduceMotion } from '@/ui/use-reduce-motion';

const queryClient = createQueryClient();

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
  const reduceMotion = useReduceMotion();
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
