/** @type {import('tailwindcss').Config} */
const path = require('path');
module.exports = {
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'src/**/*.{js,ts,jsx,tsx}')
  ],
  theme: {
    extend: {
      colors: {
        // Warm neutral palette with subtle pink/beige accents.
        cream: {
          50: '#fdfbf8',
          100: '#faf5ee',
          200: '#f3e9dd',
          300: '#e9d8c3'
        },
        rose: {
          50: '#fdf5f3',
          100: '#fbe9e6',
          200: '#f6d2cc',
          300: '#eeb0a6',
          400: '#e08a7d',
          500: '#c96b5d',
          600: '#a85043'
        },
        ink: {
          50: '#f7f6f4',
          100: '#ecebe8',
          200: '#d6d4cf',
          300: '#b3afa6',
          400: '#8a857c',
          500: '#6b665d',
          600: '#534f49',
          700: '#3d3a35',
          800: '#2a2825',
          900: '#1c1a18'
        }
      },
      fontFamily: {
        // Persian-first font stack with robust system fallbacks for offline use.
        sans: [
          'Vazirmatn',
          'IRANSans',
          'Sahel',
          'Tahoma',
          'DejaVu Sans',
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif'
        ]
      },
      boxShadow: {
        soft: '0 1px 3px rgba(60, 50, 40, 0.06), 0 1px 2px rgba(60, 50, 40, 0.04)',
        card: '0 4px 16px rgba(60, 50, 40, 0.06), 0 1px 3px rgba(60, 50, 40, 0.04)',
        pop: '0 12px 32px rgba(60, 50, 40, 0.12), 0 4px 8px rgba(60, 50, 40, 0.06)'
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.125rem'
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' }
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.65' }
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        }
      },
      animation: {
        'fade-in': 'fade-in 0.25s ease-out',
        'scale-in': 'scale-in 0.18s ease-out',
        'pulse-soft': 'pulse-soft 2s ease-in-out infinite',
        'slide-up': 'slide-up 0.22s ease-out'
      }
    }
  },
  plugins: []
};
