/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sage: {
          canvas: '#DCE0D5',
          surface: '#EAECE4',
          light: '#F4F6F0',
        },
        forest: {
          DEFAULT: '#132211',
          muted: '#2D3F29',
        },
        lime: {
          panel: '#C7EC6B',
          hover: '#BBE454',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
