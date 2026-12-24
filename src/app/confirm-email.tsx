import { useMutation } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';

import { codeLength } from '@/account-rules';
import { useConfirmEmail, useUnconfirmed } from '@/account-state';
import { data } from '@/data';
import { Button } from '@/ui/button';
import { explain } from '@/ui/explain';
import { ScrollingScreen } from '@/ui/scrolling-screen';
import { Message } from '@/ui/message';
import { TextField } from '@/ui/text-field';

export default function ConfirmEmailScreen() {
  const router = useRouter();
  const { unconfirmed } = useUnconfirmed();
  const [code, setCode] = useState('');
  const confirm = useConfirmEmail();
  const requestCode = useMutation({ mutationFn: data.requestNewCode });

  if (!unconfirmed) return <Redirect href="/sign-in" />;
  const { email, password } = unconfirmed;

  function submit() {
    requestCode.reset();
    confirm.mutate({ email, password, code });
  }

  function sendNewCode() {
    confirm.reset();
    setCode('');
    requestCode.mutate(email);
  }

  const problem = confirm.error ?? requestCode.error;

  return (
    <ScrollingScreen
      title="Check your email"
      intro={`Enter the ${codeLength}-digit code we sent to ${email.trim()}. If none arrives, you may already have an account with this address.`}>
      <TextField
        label="Code"
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, codeLength))}
        autoComplete="one-time-code"
        inputMode="numeric"
        textContentType="oneTimeCode"
        onSubmitEditing={submit}
      />
      {problem && <Message kind="problem">{explain(problem)}</Message>}
      {requestCode.isSuccess && (
        <Message kind="news">A new code is on its way. Earlier codes no longer work.</Message>
      )}
      <Button
        title="Confirm"
        onPress={submit}
        busy={confirm.isPending}
        disabled={code.length < codeLength}
      />
      <Button
        title="Send a new code"
        look="plain"
        onPress={sendNewCode}
        busy={requestCode.isPending}
      />
      <Button title="Sign in instead" look="link" onPress={() => router.dismissTo('/sign-in')} />
    </ScrollingScreen>
  );
}
