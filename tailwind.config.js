/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gc: {
          navy: '#043371',
          navyDark: '#02214b',
          navyLight: '#0b4a9c',
          orange: '#ffa166',
          orangeBright: '#e87722',
          sky: '#8fdbff',
        },
      },
    },
  },
  plugins: [],
};
