import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { data, EmailNotConfirmedError } from '@/data';
import { ConfirmEmail } from '@/ui/confirm-email';
import { EmailField, Field, Notice, Paragraph, PillButton, Screen, Title } from '@/ui/controls';
import { messageFor } from '@/ui/messages';
import { useSessionChange } from '@/ui/session';

export default function SignInScreen() {
  const router = useRouter();
  const { markSignedIn } = useSessionChange();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const account = { email: email.trim(), password };
  const signIn = useMutation({ mutationFn: () => data.signIn(account), onSuccess: markSignedIn });

  if (signIn.error instanceof EmailNotConfirmedError) {
    // The code from signing up may be long gone.
    return <ConfirmEmail {...account} sendCodeFirst onBack={signIn.reset} />;
  }

  return (
    <Screen>
      <Title>Sundown</Title>
      <Paragraph>Sign in to see how you’re doing against your limits.</Paragraph>
      <EmailField value={email} onChangeText={setEmail} />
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
