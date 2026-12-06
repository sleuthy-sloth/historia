/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: { DEFAULT: '#f6f0e1', deep: '#ece2cc', card: '#fffdf6', line: '#ddd2b8' },
        ink: { DEFAULT: '#2a2318', soft: '#5d5342', faint: '#8b7f68' },
        rust: { DEFAULT: '#a44a24', light: '#c06a3e', dark: '#7e3517' },
        gold: { DEFAULT: '#a8842c', light: '#c9a44a', pale: '#f0e2b8' },
        leaf: { DEFAULT: '#4f6b3a', light: '#6d8a52' },
      },
      fontFamily: {
        serif: ['"EB Garamond"', 'Georgia', 'serif'],
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(42, 35, 24, 0.12), 0 4px 12px rgba(42, 35, 24, 0.08)',
      },
    },
  },
  plugins: [],
}
