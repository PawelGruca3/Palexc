import { ADDRESS, COMPANY, COMPANY_IN_FORMATION, CONTACT_EMAIL, FOUNDERS } from './site';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Mette i dati veri (o i segnaposto) nei testi legali scritti in Markdown con {{NOME}}. */
export function fillLegal(html: string, locale: keyof typeof COMPANY_IN_FORMATION = 'en'): string {
  return html
    .replaceAll('{{CONTACT_EMAIL}}', `<a href="mailto:${escape(CONTACT_EMAIL)}">${escape(CONTACT_EMAIL)}</a>`)
    .replaceAll('{{FOUNDERS}}', escape(FOUNDERS))
    .replaceAll('{{ADDRESS}}', escape(ADDRESS))
    .replaceAll('{{COMPANY}}', escape(COMPANY || COMPANY_IN_FORMATION[locale]));
}
