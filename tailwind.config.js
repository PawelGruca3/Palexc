/** @type {import('tailwindcss').Config} */
// Canon CRM tokens (see .impeccable/surfaces/src-pages-home-tsx.md).
// Legacy names (teal, clay, canvas, paper, line, stone) are kept as aliases so every existing page re-skins.
const neutral = {
  50: '#FAFAFB',
  100: '#F3F3F5',
  200: '#E8E8EC',
  300: '#D6D6DC',
  400: '#9A9AA3',
  500: '#6E6E78',
  600: '#5C5C66',
  700: '#3F3F47',
  800: '#2A2A30',
  900: '#17171A',
  950: '#0E0E10',
}

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17171A',
        canvas: '#F6F6F7',
        paper: '#FFFFFF',
        line: '#E8E8EC',
        clay: '#D93036',
        stone: neutral,
        accent: { DEFAULT: '#2F6BEB', deep: '#2457C5', soft: '#EEF3FE' },
        teal: { DEFAULT: '#2F6BEB', deep: '#2457C5', soft: '#EEF3FE' },
        track: { eval: '#0E9384', test: '#7A5AF8' },
        state: { late: '#E5484D', none: '#D97706', ok: '#18A058' },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['11px', '16px'],
        xs: ['12px', '16px'],
        sm: ['13px', '20px'],
        base: ['14px', '22px'],
        lg: ['16px', '24px'],
        xl: ['20px', '28px'],
        '2xl': ['24px', '30px'],
        '3xl': ['28px', '34px'],
      },
      borderRadius: { DEFAULT: '6px', md: '6px', lg: '8px', xl: '12px' },
      boxShadow: {
        card: 'none',
        pop: '0 0 0 1px rgba(15,15,20,.06), 0 12px 32px -8px rgba(15,15,20,.18)',
        lift: '0 1px 2px rgba(15,15,20,.06)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(.16,1,.3,1)' },
    },
  },
  plugins: [],
}
