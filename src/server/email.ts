export type Email = { to: string; subject: string; text: string };

export type EmailSender = { send(email: Email): Promise<void> };

let sender: EmailSender | undefined;

/** Reads its settings on first use, so importing this module never needs them. */
export function getEmailSender(): EmailSender {
  sender ??= createResendSender();
  return sender;
}

/** Lets tests collect emails instead of sending them. */
export function replaceEmailSender(replacement: EmailSender) {
  sender = replacement;
}

function createResendSender(): EmailSender {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('RESEND_API_KEY is not set');
  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error('EMAIL_FROM is not set');

  return {
    async send(email) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from, ...email }),
      });
      if (!response.ok) {
        throw new Error(`Resend refused an email: ${response.status} ${await response.text()}`);
      }
    },
  };
}
