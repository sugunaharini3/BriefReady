/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f5f0e6',
        card: '#fffdf8',
        ink: '#1f1d18',
        soft: '#6b6558',
        rule: '#ddd3bf',
        teal: { DEFAULT: '#1d4f5e', dark: '#143a46' },
        ok: { DEFAULT: '#2c6b4a', bg: '#dcebd6' },
        warn: { DEFAULT: '#8f5a06', bg: '#fbe6ac' },
        gap: { DEFAULT: '#a03b2c', bg: '#f6d8d0' },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
