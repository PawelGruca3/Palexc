export interface OutgoingMail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface Mailer {
  send(mail: OutgoingMail): Promise<void>;
}

export const RESEND_URL = 'https://api.resend.com/emails';

export function resendMailer(apiKey: string, from: string, fetchImpl: typeof fetch = fetch): Mailer {
  return {
    async send({ to, subject, html, text }) {
      const res = await fetchImpl(RESEND_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
      });
      if (!res.ok) throw new Error(`Resend: HTTP ${res.status}`);
    },
  };
}

/** Mailer finto (MOCK_EXTERNAL=1): salva le email in una lista letta da /api/test/mail. */
export function memoryMailer(outbox: (OutgoingMail & { sentAt: Date })[]): Mailer {
  return {
    async send(mail) {
      outbox.push({ ...mail, sentAt: new Date() });
    },
  };
}
