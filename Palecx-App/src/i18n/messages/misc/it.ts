// Testi dell'area "misc" (it). Proprietario: WS-6H. Struttura: vedi src/i18n/index.ts.
import type { en } from './en';

export const it = {
  titles: {
    privacy: 'Informativa privacy',
    imprint: 'Note legali',
  },
  meta: {
    privacy: 'Come PALECX tratta i tuoi dati: cosa raccogliamo per la lista d’attesa, come funziona la verifica con Didit, quali fornitori usiamo e per quanto tempo.',
    imprint: 'Note legali di PALECX ai sensi del § 5 DDG: chi gestisce il sito, l’indirizzo a Berlino e come scriverci per la lista d’attesa o per i progetti.',
  },
  email: {
    result: {
      subject: 'L’esito del tuo test PALECX',
      reply: 'Pensi che ci sia un errore? Rispondi a questa email entro 30 giorni e una persona lo riguarda.',
    },
    verify: {
      subject: 'Conferma la tua email per PALECX',
      greeting: 'Ciao {firstName},',
      intro: 'Grazie per l’iscrizione a PALECX. Conferma il tuo indirizzo email, poi verifica l’identità con la carta d’identità o il passaporto e un breve selfie.',
      button: 'Conferma email',
      expiry: 'Il link funziona una sola volta e vale 24 ore. Se è scaduto, iscriviti di nuovo con la stessa email e te ne mandiamo uno nuovo.',
      ignore: 'Se non ti sei iscritto tu, ignora questa email. Senza conferma cancelliamo i dati dopo 7 giorni.',
      signoff: 'Il team di PALECX',
    },
  },
  notFound: {
    title: 'Questa pagina non esiste',
    text: 'Il link potrebbe essere vecchio o scritto male.',
    home: 'Vai alla home',
    language: 'Italiano',
    choose: 'Lingua',
  },
  legal: {
    updated: 'Ultimo aggiornamento: 15 dicembre 2026',
    summaryLabel: 'In breve',
    indexLabel: 'In questa pagina',
    summary: {
      privacy: [
        'Usiamo i tuoi dati per la lista d’attesa e per scriverti quando c’è un progetto adatto al tuo profilo.',
        'Didit controlla documento e selfie. Noi non vediamo né conserviamo le foto.',
        'Le aziende non ricevono mai i tuoi dati personali.',
        'Un solo cookie tecnico, dopo che hai confermato l’email. Statistiche senza cookie e senza profili.',
        'Le iscrizioni non confermate si cancellano dopo 7 giorni. Se ci chiedi di cancellare i tuoi dati, lo facciamo entro 30 giorni.',
      ],
      imprint: [
        'PALECX è un’azienda in formazione a Berlino, nata da due studenti della CODE University.',
        'Qui sotto: chi risponde del sito e come scriverci.',
      ],
    },
    more: {
      title: 'Leggi anche',
      privacy: 'Cosa raccogliamo, chi tratta i dati e per quanto tempo.',
      imprint: 'Chi gestisce PALECX e come scriverci.',
    },
  },
} satisfies typeof en;
