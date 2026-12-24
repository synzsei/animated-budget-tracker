import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { data, type Credentials, WrongEmailOrPasswordError } from '@/data';

import { Field, Notice, Paragraph, PillButton, Screen, Title } from './controls';
import { messageFor } from './messages';
import { useSessionChange } from './session';

/** The step between signing up, or signing in too early, and being signed in. */
export function ConfirmEmail({
  email,
  password,
  sendCodeFirst = false,
  onBack,
}: Credentials & { sendCodeFirst?: boolean; onBack: () => void }) {
  const { markSignedIn } = useSessionChange();
  const [code, setCode] = useState('');
  const confirm = useMutation({
    mutationFn: () => data.confirmEmail({ email, password, code }),
    onSuccess: markSignedIn,
  });
  const resend = useMutation({ mutationFn: () => data.requestCode(email) });
  const { mutate: sendCode } = resend;
  const problem = confirm.error ?? resend.error;

  useEffect(() => {
    if (sendCodeFirst) sendCode();
  }, [sendCodeFirst, sendCode]);

  return (
    <Screen>
      <Title>Check your email</Title>
      <Paragraph>
        {`Enter the 6-digit code we emailed to ${email}. It works for 10 minutes.`}
      </Paragraph>
      <Field
        label="6-digit code"
        value={code}
        onChangeText={setCode}
        autoFocus
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        keyboardType="number-pad"
        maxLength={6}
      />
      {problem ? (
        <Notice
          problem
          text={
            problem instanceof WrongEmailOrPasswordError
              ? 'This email already has an account with a different password. Go back and sign in with that one.'
              : messageFor(problem)
          }
        />
      ) : (
        resend.isSuccess && <Notice text="A new code is on its way. Earlier codes no longer work." />
      )}
      <PillButton
        title="Confirm"
        busy={confirm.isPending}
        onPress={() => {
          resend.reset();
          confirm.mutate();
        }}
      />
      <PillButton
        quiet
        title="Send a new code"
        busy={resend.isPending}
        onPress={() => {
          confirm.reset();
          sendCode();
        }}
      />
      <PillButton quiet title="Back" onPress={onBack} />
    </Screen>
  );
}
