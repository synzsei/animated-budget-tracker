import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { data } from '@/data';
import { ConfirmEmail } from '@/ui/confirm-email';
import { Field, Notice, Paragraph, PillButton, Screen, Title } from '@/ui/controls';
import { messageFor } from '@/ui/messages';

export default function SignUpScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const account = { email: email.trim(), password };
  const signUp = useMutation({ mutationFn: () => data.signUp(account) });

  if (signUp.isSuccess) return <ConfirmEmail {...account} onBack={signUp.reset} />;

  return (
    <Screen>
      <Title>Create your account</Title>
      <Paragraph>We’ll email you a code to confirm the address.</Paragraph>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
      />
      <Field
        label="Password, at least 8 characters"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      {signUp.error && <Notice problem text={messageFor(signUp.error)} />}
      <PillButton title="Sign up" busy={signUp.isPending} onPress={() => signUp.mutate()} />
      <PillButton quiet title="I already have an account" onPress={() => router.back()} />
    </Screen>
  );
}
