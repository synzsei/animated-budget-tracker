import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import { minPasswordLength } from '@/account-rules';
import { useUnconfirmed } from '@/account-state';
import { data } from '@/data';
import { Button } from '@/ui/button';
import { explain } from '@/ui/explain';
import { ScrollingScreen } from '@/ui/scrolling-screen';
import { Message } from '@/ui/message';
import { TextField } from '@/ui/text-field';

export default function SignUpScreen() {
  const router = useRouter();
  const { setUnconfirmed } = useUnconfirmed();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signUp = useMutation({
    mutationFn: data.signUp,
    onSuccess: (_, credentials) => {
      setUnconfirmed(credentials);
      router.push('/confirm-email');
    },
  });

  const submit = () => signUp.mutate({ email, password });

  return (
    <ScrollingScreen
      title="Create your account"
      intro="We'll email you a code to make sure the address is yours.">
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
        hint={`At least ${minPasswordLength} characters`}
        value={password}
        onChangeText={setPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        textContentType="newPassword"
        onSubmitEditing={submit}
      />
      {signUp.error && <Message kind="problem">{explain(signUp.error)}</Message>}
      <Button
        title="Create account"
        onPress={submit}
        busy={signUp.isPending}
        disabled={!email || !password}
      />
      <Button
        title="I already have an account"
        look="link"
        onPress={() => router.dismissTo('/sign-in')}
      />
    </ScrollingScreen>
  );
}
