import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, Button, StyleSheet, Text, View } from 'react-native';

import { data, serverUrl, ServerUnreachableError } from '@/data';

export default function HomeScreen() {
  const greeting = useQuery({
    queryKey: ['greeting'],
    queryFn: () => data.loadGreeting(),
    // The data layer already waits 10 seconds, so ask the person instead of retrying silently.
    retry: false,
  });

  return (
    <View style={styles.screen}>
      {greeting.isFetching ? (
        <ActivityIndicator accessibilityLabel="Loading" />
      ) : greeting.error ? (
        <>
          <Text accessibilityRole="alert" style={styles.message}>
            {greeting.error instanceof ServerUnreachableError
              ? "Sundown can't reach its server. Check your connection and try again."
              : 'Something went wrong on the server. Try again in a moment.'}
          </Text>
          <Button title="Try again" onPress={() => greeting.refetch()} />
        </>
      ) : (
        <Text style={styles.message}>{greeting.data}</Text>
      )}
      <Text style={styles.source}>Server: {serverUrl || 'this development server'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: '#f2f2f2',
  },
  message: { fontSize: 20, textAlign: 'center', color: '#1c1c1e' },
  source: { fontSize: 13, color: '#6b6b70' },
});
