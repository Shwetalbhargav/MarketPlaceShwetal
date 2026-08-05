import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#f9faf6',
        ink: '#1a1c1a',
        forest: '#012d1d',
        terracotta: '#904c18',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      maxWidth: { content: '1280px' },
    },
  },
  plugins: [],
} satisfies Config;
