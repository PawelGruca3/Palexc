// Testi dell'area "misc" (de). Proprietario: WS-6H. Struttura: vedi src/i18n/index.ts.
import type { en } from './en';

export const de = {
  titles: {
    privacy: 'Datenschutzerklärung',
    imprint: 'Impressum',
  },
  meta: {
    privacy: 'Wie PALECX mit deinen Daten umgeht: was wir für die Warteliste erheben, wie die Prüfung mit Didit läuft, welche Dienste wir nutzen und wie lange.',
    imprint: 'Impressum von PALECX nach § 5 DDG: wer die Website betreibt, die Anschrift in Berlin und wie du uns per E-Mail zur Warteliste oder zu Projekten erreichst.',
  },
  email: {
    result: {
      subject: 'Dein Ergebnis vom PALECX-Test',
      reply: 'Stimmt etwas nicht? Antworte innerhalb von 30 Tagen auf diese E-Mail, dann schaut es sich ein Mensch noch einmal an.',
    },
    verify: {
      subject: 'Bestätige deine E-Mail für PALECX',
      greeting: 'Hallo {firstName},',
      intro: 'Danke für deine Anmeldung bei PALECX. Bestätige deine E-Mail-Adresse und danach deine Identität mit Personalausweis oder Reisepass und einem kurzen Selfie.',
      button: 'E-Mail bestätigen',
      expiry: 'Der Link funktioniert einmal und gilt 24 Stunden. Ist er abgelaufen, melde dich mit derselben E-Mail noch einmal an, dann schicken wir dir einen neuen.',
      ignore: 'Wenn du dich nicht angemeldet hast, ignoriere diese E-Mail. Ohne Bestätigung löschen wir die Daten nach 7 Tagen.',
      signoff: 'Dein PALECX-Team',
    },
  },
  notFound: {
    title: 'Diese Seite gibt es nicht',
    text: 'Der Link ist vielleicht alt oder falsch geschrieben.',
    home: 'Zur Startseite',
    language: 'Deutsch',
    choose: 'Sprache',
  },
  legal: {
    updated: 'Stand: 15. Dezember 2026',
    summaryLabel: 'Kurz gesagt',
    indexLabel: 'Auf dieser Seite',
    summary: {
      privacy: [
        'Wir nutzen deine Daten für die Warteliste und um dich zu kontaktieren, wenn ein Projekt zu deinem Profil passt.',
        'Didit prüft Ausweis und Selfie. Wir sehen und speichern die Fotos nie.',
        'Unternehmen erhalten nie deine personenbezogenen Daten.',
        'Ein einziges technisches Cookie, erst nachdem du deine E-Mail bestätigt hast. Statistik ohne Cookies und ohne Profile.',
        'Unbestätigte Anmeldungen löschen wir nach 7 Tagen. Auf Wunsch löschen wir deine Daten innerhalb von 30 Tagen.',
      ],
      imprint: [
        'PALECX ist ein Unternehmen in Gründung in Berlin, gestartet von zwei Studierenden der CODE University.',
        'Unten steht, wer für die Website verantwortlich ist und wie du uns erreichst.',
      ],
    },
    more: {
      title: 'Mehr dazu',
      privacy: 'Was wir erheben, wer die Daten verarbeitet und wie lange.',
      imprint: 'Wer PALECX betreibt und wie du uns erreichst.',
    },
  },
} satisfies typeof en;
