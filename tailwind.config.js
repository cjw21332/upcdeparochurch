/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#00BFA6',
          50: '#E6FFF9',
          100: '#CCFFF4',
          200: '#99FFEA',
          300: '#66FFE0',
          400: '#33FFD5',
          500: '#00FFCB',
          600: '#00BFA6',
          700: '#008C7A',
          800: '#00594E',
          900: '#002622',
        },
        charcoal: {
          DEFAULT: '#1C1C1C',
          light: '#2D2D2D',
          dark: '#0F0F0F',
        }
      },
      fontFamily: {
        poppins: ['Poppins', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};