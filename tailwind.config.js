/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        crimson: 'rgb(var(--color-accent-rgb, 220 20 60) / <alpha-value>)',
        'crimson-dark': 'rgb(var(--color-accent-dark-rgb, 139 0 0) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
