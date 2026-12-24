import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useSignIn, useUnconfirmed } from '@/account-state';
import { data, RefusedError } from '@/data';
import { Button } from '@/ui/button';
import { explain } from '@/ui/explain';
import { FormScreen } from '@/ui/form-screen';
import { Message } from '@/ui/message';
import { TextField } from '@/ui/text-field';

export default function SignInScreen() {
  const router = useRouter();
  const { setUnconfirmed } = useUnconfirmed();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signIn = useSignIn();
  const requestCode = useMutation({ mutationFn: data.requestNewCode });

  const unconfirmed =
    signIn.error instanceof RefusedError && signIn.error.reason === 'email-not-confirmed';

  function submit() {
    signIn.mutate(
      { email, password },
      {
        onError: (error) => {
          if (!(error instanceof RefusedError) || error.reason !== 'email-not-confirmed') return;
          // The code from signing up has probably expired. If this fails, the next screen can retry.
          requestCode.mutate(email);
          setUnconfirmed({ email, password });
          router.push('/confirm-email');
        },
      },
    );
  }

  return (
    <FormScreen title="Welcome back" intro="Sign in to your Sundown account.">
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        inputMode="email"
        textContentType="username"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoComplete="current-password"
        secureTextEntry
        textContentType="password"
        onSubmitEditing={submit}
      />
      {signIn.error && !unconfirmed && <Message kind="problem">{explain(signIn.error)}</Message>}
      <Button
        title="Sign in"
        onPress={submit}
        busy={signIn.isPending}
        disabled={!email || !password}
      />
      <Button title="Create an account" look="link" onPress={() => router.push('/sign-up')} />
    </FormScreen>
  );
}
