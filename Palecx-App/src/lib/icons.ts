// Icone lineari del sito (WS-2, 17/12/2026, master §4: "lineari, 1.25rem, tratto 1.5").
// Sito 12 (BASE): + alert (errori: icona + testo), verified, search, sun, moon, arrow.
// Griglia 24×24, solo tratti (nessun riempimento), estremi e angoli arrotondati. Le disegna
// src/components/ui/Icon.astro con `stroke="currentColor"`: prendono il colore del testo.
// Le piastrelle lucide 3D (three/icons.ts) sono state tolte.
export const ICONS = {
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  euro: ['M17.5 6.3A7 7 0 1 0 17.5 17.7', 'M4 10.5h9', 'M4 13.5h9'],
  shield: ['M12 3l7.5 2.8v5.6c0 4.6-3.1 8.4-7.5 9.6-4.4-1.2-7.5-5-7.5-9.6V5.8Z', 'M8.8 12.2l2.2 2.2 4.2-4.4'],
  steps: ['M4 19.5h4.5V15H13v-4.5h4.5V6H20'],
  grid: ['M4 4h6.5v6.5H4Z', 'M13.5 4H20v6.5h-6.5Z', 'M4 13.5h6.5V20H4Z', 'M13.5 13.5H20V20h-6.5Z'],
  law: ['M12 4v16', 'M5 7h14', 'M8 20h8', 'M5 7l-2.5 6a2.5 2.5 0 0 0 5 0Z', 'M19 7l-2.5 6a2.5 2.5 0 0 0 5 0Z'],
  medicine: ['M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5Z'],
  finance: ['M4 20h16', 'M6.5 16.5v-4', 'M11 16.5V9', 'M15.5 16.5v-6', 'M20 16.5V5'],
  code: ['M8.5 7L3.5 12l5 5', 'M15.5 7l5 5-5 5', 'M13.5 5l-3 14'],
  science: ['M9.5 3.5h5', 'M10.5 3.5v5.2L5 18.4A1.4 1.4 0 0 0 6.2 20.5h11.6a1.4 1.4 0 0 0 1.2-2.1l-5.5-9.7V3.5', 'M7.5 14.5h9'],
  languages: ['M4 5.5h16v10.5h-8.5L7 19.5V16H4Z', 'M8 10.5h8'],
  building: ['M4 20.5V6l8-2.5v17', 'M12 9.5l8 2.5v8.5', 'M3 20.5h18', 'M7.5 9h1.5', 'M7.5 12.5h1.5', 'M7.5 16h1.5'],
  person: ['M12 4a4 4 0 1 1 0 8 4 4 0 1 1 0-8Z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  chevron: ['M6.5 9.5L12 15l5.5-5.5'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  menu: ['M4 8.5h16', 'M4 15.5h16'],
  pause: ['M9 6v12', 'M15 6v12'],
  play: ['M8 5.5v13l10.5-6.5Z'],
  plus: ['M12 5v14', 'M5 12h14'],
  document: ['M6.5 3.5h7.5l4 4v13h-11.5Z', 'M14 3.5v4h4', 'M9.5 12h5', 'M9.5 15.5h5'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z', 'M12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5Z'],
  alert: ['M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 1 1 0-17Z', 'M12 8v5', 'M12 16.2v.01'],
  verified: ['M12 3l2.2 1.6 2.7-.1.8 2.6 2.2 1.6-.9 2.6.9 2.6-2.2 1.6-.8 2.6-2.7-.1L12 21l-2.2-1.6-2.7.1-.8-2.6-2.2-1.6.9-2.6-.9-2.6 2.2-1.6.8-2.6 2.7.1Z', 'M8.8 12.2l2.2 2.2 4.2-4.4'],
  search: ['M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 1 1 0-13Z', 'M15.3 15.3L20 20'],
  sun: ['M12 8a4 4 0 1 1 0 8 4 4 0 1 1 0-8Z', 'M12 2.5v2', 'M12 19.5v2', 'M2.5 12h2', 'M19.5 12h2', 'M5.3 5.3l1.4 1.4', 'M17.3 17.3l1.4 1.4', 'M5.3 18.7l1.4-1.4', 'M17.3 6.7l1.4-1.4'],
  moon: ['M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  notEqual: ['M5 9.5h14', 'M5 14.5h14', 'M15.5 5l-7 14'],
  eyeOff: ['M3.5 3.5l17 17', 'M10 5.8A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7', 'M6.6 6.9C4 8.6 2.5 12 2.5 12S6 18.5 12 18.5a9.5 9.5 0 0 0 4.4-1.1'],
  map: ['M4 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z', 'M16 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z', 'M16 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z', 'M7.8 11l8.4-4', 'M7.8 13l8.4 4'],
  threads: ['M3.5 6c8 0 8 3.5 17 1', 'M3.5 12c8 0 8-1 17-1', 'M3.5 18c8 0 8-4.5 17-1'],
  clock: ['M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 1 1 0-17Z', 'M12 7.5V12l3 2'],
} as const;

export type IconName = keyof typeof ICONS;

export const isIconName = (value: string): value is IconName => value in ICONS;
