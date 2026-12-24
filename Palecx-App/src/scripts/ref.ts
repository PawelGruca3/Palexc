import { isReferralCode } from '../lib/referral';

// Se una pagina è aperta con ?ref=<codice valido>, il codice passa a tutti i link interni del sito
// (così chi guarda "Come funziona" prima di iscriversi non lo perde) e ai link di iscrizione.
// Niente cookie né localStorage: il codice vive solo nel link (spec §10). Lo carica Base.astro.
const raw = new URLSearchParams(location.search).get('ref');
const code = raw?.trim().toUpperCase() ?? '';

if (isReferralCode(code)) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) {
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || url.pathname.startsWith('/api/')) continue;
    link.setAttribute('href', `${url.pathname}?ref=${code}${url.hash}`);
  }
}
