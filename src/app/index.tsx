import { useMutation, useQuery } from '@tanstack/react-query';
import { ActivityIndicator } from 'react-native';

import { data, SignedOutError } from '@/data';
import { Notice, Paragraph, PillButton, Screen, Title } from '@/ui/controls';
import { messageFor } from '@/ui/messages';
import { useSessionChange } from '@/ui/session';

export default function HomeScreen() {
  const { markSignedOut } = useSessionChange();
  const greeting = useQuery({ queryKey: ['greeting'], queryFn: () => data.loadGreeting() });
  const signOut = useMutation({ mutationFn: () => data.signOut(), onSettled: markSignedOut });
  const sessionEnded = greeting.error instanceof SignedOutError;

  return (
    <Screen>
      <Title>You’re signed in</Title>
      {greeting.isFetching ? (
        <ActivityIndicator accessibilityLabel="Loading" />
      ) : greeting.error ? (
        <Notice problem text={messageFor(greeting.error)} />
      ) : (
        <Paragraph>{greeting.data}</Paragraph>
      )}
      {greeting.error && !sessionEnded && (
        <PillButton title="Try again" onPress={() => greeting.refetch()} />
      )}
      <PillButton
        quiet
        title={sessionEnded ? 'Sign in again' : 'Sign out'}
        busy={signOut.isPending}
        onPress={() => signOut.mutate()}
      />
    </Screen>
  );
}
