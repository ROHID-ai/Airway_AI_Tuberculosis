/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Google Sans"', '"Segoe UI"', 'Inter', 'Roboto', '"Noto Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        accent: 'rgb(var(--accent) / <alpha-value>)',
      },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(18px)' }, to: { opacity: '1', transform: 'none' } },
        ripple: { from: { opacity: '.55', transform: 'scale(1)' }, to: { opacity: '0', transform: 'scale(1.9)' } },
        scan: { '0%': { top: '0%' }, '50%': { top: '100%' }, '100%': { top: '0%' } },
        equalize: { '0%, 100%': { transform: 'scaleY(.3)' }, '50%': { transform: 'scaleY(1)' } },
        menu: { from: { opacity: '0', transform: 'scale(.92) translateY(-4px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        menu: 'menu .16s cubic-bezier(.2,0,0,1)',
        rise: 'rise .7s cubic-bezier(.2,.8,.2,1) backwards',
        ripple: 'ripple 2.2s ease-out infinite',
        scan: 'scan 2.6s ease-in-out infinite',
        equalize: 'equalize 1.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
