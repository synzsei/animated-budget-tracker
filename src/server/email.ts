export type Email = { to: string; subject: string; text: string };

export type EmailSender = { send(email: Email): Promise<void> };

let sender: EmailSender | undefined;

export function getEmailSender(): EmailSender {
  sender ??= connectToResend();
  return sender;
}

/** Lets tests read emails instead of sending them. */
export function replaceEmailSender(replacement: EmailSender) {
  sender = replacement;
}

function connectToResend(): EmailSender {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error('RESEND_API_KEY and EMAIL_FROM must both be set');

  return {
    async send(email) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, ...email }),
      });
      if (!response.ok) throw new Error(`Resend refused an email with status ${response.status}`);
    },
  };
}
