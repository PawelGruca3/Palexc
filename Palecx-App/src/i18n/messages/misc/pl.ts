// Testi dell'area "misc" (pl). Proprietario: WS-6H. Struttura: vedi src/i18n/index.ts.
import type { en } from './en';

export const pl = {
  titles: {
    privacy: 'Polityka prywatności',
    imprint: 'Nota prawna',
  },
  meta: {
    privacy: 'Jak PALECX przetwarza twoje dane: co zbieramy na listę oczekujących, jak działa weryfikacja Didit, z\u00a0jakich dostawców korzystamy i\u00a0jak długo.',
    imprint: 'Nota prawna PALECX zgodnie z\u00a0§ 5 DDG: kto prowadzi stronę, adres w\u00a0Berlinie i\u00a0jak napisać do nas e-mailem w\u00a0sprawie listy oczekujących lub projektów.',
  },
  email: {
    result: {
      subject: 'Wynik twojego testu PALECX',
      reply: 'Coś się nie zgadza? Odpowiedz na tego e-maila w ciągu 30 dni, a człowiek sprawdzi to jeszcze raz.',
    },
    verify: {
      subject: 'Potwierdź swój e-mail w\u00a0PALECX',
      greeting: 'Cześć {firstName},',
      intro: 'Dziękujemy za zapisanie się do PALECX. Potwierdź adres e-mail, a potem tożsamość: dowodem osobistym lub paszportem i krótkim selfie.',
      button: 'Potwierdź e-mail',
      expiry: 'Link działa jeden raz i\u00a0jest ważny 24 godziny. Jeśli wygasł, zapisz się ponownie tym samym adresem, a\u00a0wyślemy nowy.',
      ignore: 'Jeśli to nie Ty się zapisałeś, zignoruj tę wiadomość. Bez potwierdzenia usuwamy dane po 7 dniach.',
      signoff: 'Zespół PALECX',
    },
  },
  notFound: {
    title: 'Ta strona nie istnieje',
    text: 'Link może być stary albo błędnie wpisany.',
    home: 'Przejdź do strony głównej',
    language: 'Polski',
    choose: 'Język',
  },
  legal: {
    updated: 'Ostatnia aktualizacja: 15 grudnia 2026',
    summaryLabel: 'W\u00a0skrócie',
    indexLabel: 'Na tej stronie',
    summary: {
      privacy: [
        'Twoje dane wykorzystujemy do listy oczekujących i\u00a0do kontaktu, gdy pojawi się projekt pasujący do twojego profilu.',
        'Didit sprawdza dokument i\u00a0selfie. Nie widzimy ani nie przechowujemy zdjęć.',
        'Firmy nigdy nie dostają twoich danych osobowych.',
        'Jedno techniczne ciasteczko, dopiero po potwierdzeniu adresu e-mail. Statystyki bez ciasteczek i\u00a0bez profilowania.',
        'Niepotwierdzone zapisy usuwamy po 7 dniach. Na twoją prośbę usuwamy dane w\u00a0ciągu 30 dni.',
      ],
      imprint: [
        'PALECX to firma w\u00a0trakcie zakładania w\u00a0Berlinie, stworzona przez dwóch studentów CODE University.',
        'Poniżej: kto odpowiada za stronę i\u00a0jak się z\u00a0nami skontaktować.',
      ],
    },
    more: {
      title: 'Zobacz też',
      privacy: 'Co zbieramy, kto przetwarza dane i\u00a0jak długo.',
      imprint: 'Kto prowadzi PALECX i\u00a0jak się z\u00a0nami skontaktować.',
    },
  },
} satisfies typeof en;
