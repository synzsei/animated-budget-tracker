import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { useAccount, useSignOut } from '@/account-state';
import { data, serverUrl } from '@/data';
import { Button } from '@/ui/button';
import { explain } from '@/ui/explain';
import { ScrollingScreen } from '@/ui/scrolling-screen';
import { Message } from '@/ui/message';
import { colors } from '@/ui/theme';

export default function HomeScreen() {
  const account = useAccount();
  const greeting = useQuery({ queryKey: ['greeting'], queryFn: data.loadGreeting });
  const signOut = useSignOut();

  return (
    <ScrollingScreen title="You're signed in" intro={account?.email ?? ''}>
      {greeting.isFetching ? (
        <ActivityIndicator accessibilityLabel="Loading" color={colors.ink} />
      ) : greeting.error ? (
        <>
          <Message kind="problem">{explain(greeting.error)}</Message>
          <Button title="Try again" look="plain" onPress={() => greeting.refetch()} />
        </>
      ) : (
        <Text style={styles.greeting}>{greeting.data}</Text>
      )}
      {signOut.error && <Message kind="problem">{explain(signOut.error)}</Message>}
      <Button title="Sign out" onPress={() => signOut.mutate()} busy={signOut.isPending} />
      <Text style={styles.source}>Server: {serverUrl || 'this development server'}</Text>
    </ScrollingScreen>
  );
}

const styles = StyleSheet.create({
  greeting: { fontSize: 20, color: colors.ink },
  source: { fontSize: 13, color: colors.quietInk },
});
