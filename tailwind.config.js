/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Women's Basketball Command Hub — Ocean Cyan Palette
        wbb: {
          header: '#083344',     // Ocean Cyan dark header background
          headerDark: '#04202b', // Deeper shade for inputs & pressed states
          headerLight: '#0e4f68',// Hover/elevated Ocean Cyan surface
          accent: '#22d3ee',     // Ocean Cyan accent
          accentDark: '#06b6d4', // Deeper cyan hover
          soft: '#a5f3fc',       // Soft cyan tint for secondary text/badges
        },
        // Remap legacy `gc-*` tokens so all existing Phase 1/2 components
        // automatically adopt the Ocean Cyan palette without rewriting every file.
        gc: {
          navy: '#083344',
          navyDark: '#04202b',
          navyLight: '#0e4f68',
          orange: '#22d3ee',
          orangeBright: '#06b6d4',
          sky: '#a5f3fc',
        },
      },
    },
  },
  plugins: [],
};
