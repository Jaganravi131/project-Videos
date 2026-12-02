/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Fira Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#FFFBE6',
          100: '#FFF4BF',
          200: '#FFEA80',
          300: '#FFE040',
          400: '#FFD60A',
          500: '#F5CB00',
          600: '#D6B100',
          700: '#8A7200',
          800: '#4D4000',
          900: '#2B2400',
        },
        // TickOff-style dark surfaces: true black background, near-black cards.
        ink: {
          900: '#000000',
          800: '#121212',
          700: '#1E1E1E',
          600: '#2A2A2A',
          500: '#3A3A3A',
        },
        paper: '#F5F5F5',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.04)',
      },
    },
  },
  plugins: [],
};
