/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1c1917',
        canvas: '#f3efe7',
        paper: '#fffcf8',
        line: '#e4ddd2',
        clay: '#8f3d2b',
        teal: {
          DEFAULT: '#0f4c4c',
          deep: '#0b3333',
          soft: '#e7f1f0',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'Segoe UI', 'sans-serif'],
        serif: ['"Source Serif 4"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(28, 25, 23, 0.04)',
      },
    },
  },
  plugins: [],
}
