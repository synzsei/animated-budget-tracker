import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { data, EmailNotConfirmedError } from '@/data';
import { ConfirmEmail } from '@/ui/confirm-email';
import { Field, Notice, Paragraph, PillButton, Screen, Title } from '@/ui/controls';
import { messageFor } from '@/ui/messages';
import { useSessionChange } from '@/ui/session';

export default function SignInScreen() {
  const router = useRouter();
  const { signedIn } = useSessionChange();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const account = { email: email.trim(), password };
  const signIn = useMutation({
    mutationFn: () => data.signIn(account),
    onSuccess: signedIn,
    onError: async (error) => {
      // The code from signing up may be long gone. If this fails, the next screen can send one.
      if (error instanceof EmailNotConfirmedError) await data.requestCode(account.email).catch(() => {});
    },
  });

  if (signIn.error instanceof EmailNotConfirmedError) {
    return <ConfirmEmail {...account} onBack={signIn.reset} />;
  }

  return (
    <Screen>
      <Title>Sundown</Title>
      <Paragraph>Sign in to see how you’re doing against your limits.</Paragraph>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      {signIn.error && <Notice problem text={messageFor(signIn.error)} />}
      <PillButton title="Sign in" busy={signIn.isPending} onPress={() => signIn.mutate()} />
      <PillButton quiet title="Create an account" onPress={() => router.push('/sign-up')} />
    </Screen>
  );
}
