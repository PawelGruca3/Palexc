import { t } from '../i18n';
import type { Locale } from '../i18n/locales';

export interface MailContent {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);

// Stile in linea: i programmi di posta ignorano i fogli di stile. Stesso aspetto del sito (WS-6H,
// master §2 e §8): fondo nero, finestra #0a0a0a con il filo, PALECX in serif, bottone chiaro con
// testo nero. Solo colori della palette; il filo è rgba(214,232,250,.17) (dove non è supportato,
// Outlook, la finestra resta senza bordo e si legge lo stesso).
const BG = '#000000';
const SURFACE = '#0a0a0a';
const TEXT = '#f0f0f0';
const TEXT_2 = '#a1a4a5';
const TEXT_3 = '#8a8a8a';
const LINE = 'rgba(214,232,250,0.17)';
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const SERIF = "Georgia,'Times New Roman',serif";

function layout(locale: Locale, body: string, preheader = ''): string {
  const footer = t(locale).footer.formation;
  return `<!doctype html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"></head>
<body style="margin:0;padding:0;background:${BG};color:${TEXT};">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>\n` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};">
<tr><td style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;">
<tr><td style="padding:0 4px 24px;font-family:${SERIF};font-size:20px;letter-spacing:0.08em;color:${TEXT};">PALECX</td></tr>
<tr><td style="background:${SURFACE};border:1px solid ${LINE};border-radius:20px;padding:32px 28px;font-family:${SANS};font-size:16px;line-height:1.6;color:${TEXT_2};">
${body}
</td></tr>
<tr><td style="padding:24px 4px 0;font-family:${SANS};font-size:14px;line-height:1.45;color:${TEXT_3};">${escapeHtml(footer)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export const mailTemplates = {
  verify(locale: Locale, { firstName, link }: { firstName: string; link: string }): MailContent {
    const m = t(locale).email.verify;
    const greeting = fill(m.greeting, { firstName });
    const safeLink = escapeHtml(link);
    const html = layout(
      locale,
      `<p style="margin:0 0 16px;color:${TEXT};">${escapeHtml(greeting)}</p>
<p style="margin:0 0 28px;">${escapeHtml(m.intro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 28px;"><tr><td style="background:${TEXT};border-radius:14px;">
<a href="${safeLink}" style="display:inline-block;padding:13px 24px;font-family:${SANS};font-size:16px;font-weight:600;line-height:1.4;color:${BG};text-decoration:none;border-radius:14px;">${escapeHtml(m.button)}</a>
</td></tr></table>
<p style="margin:0 0 20px;font-size:14px;line-height:1.45;color:${TEXT_3};word-break:break-all;"><a href="${safeLink}" style="color:${TEXT_2};">${safeLink}</a></p>
<p style="margin:0 0 16px;padding-top:20px;border-top:1px solid ${LINE};font-size:14px;line-height:1.45;color:${TEXT_3};">${escapeHtml(m.expiry)}</p>
<p style="margin:0 0 24px;font-size:14px;line-height:1.45;color:${TEXT_3};">${escapeHtml(m.ignore)}</p>
<p style="margin:0;color:${TEXT};">${escapeHtml(m.signoff)}</p>`,
      m.intro,
    );
    const text = [greeting, '', m.intro, '', `${m.button}: ${link}`, '', m.expiry, '', m.ignore, '', m.signoff].join('\n');
    return { subject: m.subject, html, text };
  },

  result(locale: Locale, { firstName, result, reason }: { firstName: string; result: 'pass' | 'fail'; reason: string }): MailContent {
    const { email, assessment: a } = t(locale);
    const m = email.result;
    const lines = [fill(email.verify.greeting, { firstName }), result === 'pass' ? a.passTitle : a.failTitle, `${a.reason}: ${reason}`, m.reply, email.verify.signoff];
    const html = layout(locale, lines.map((l) => `<p style="margin:0 0 16px;color:${TEXT};white-space:pre-wrap;">${escapeHtml(l)}</p>`).join('\n'));
    return { subject: m.subject, html, text: lines.join('\n\n') };
  },
};
