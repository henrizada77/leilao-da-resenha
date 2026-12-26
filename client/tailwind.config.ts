import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        arena: {
          bg: '#080B13',
          surface: '#111726',
          elevated: '#182136',
          border: 'rgba(255, 255, 255, 0.09)',
        },
        lime: {
          neon: '#84FF00',
          bright: '#9BFF33',
          deep: '#132B06',
        },
        gold: {
          trophy: '#FFD028',
        },
        crimson: {
          urgent: '#FF3B5C',
        },
        cyan: {
          rare: '#38BDF8',
        },
      },
      fontFamily: {
        arcade: ['"Lilita One"', 'Rubik', 'system-ui', 'sans-serif'],
        display: ['Rubik', 'system-ui', 'sans-serif'],
        sans: ['Rubik', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
