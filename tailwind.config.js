/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        rail: {
          navy: '#071B35',
          'navy-light': '#0D294D',
          blue: '#145DA0',
          'blue-dark': '#0F4980',
          cyan: '#00B4D8',
          'cyan-light': '#48CAE4',
          surface: '#F4F7FB',
          border: '#E2E8F0',
          void: '#050B18',
          deep: '#091629',
          steel: '#102A4C',
          neon: '#00D4FF',
          electric: '#1677D2',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Poppins', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Space Grotesk', 'Sora', 'Poppins', 'Inter', 'system-ui', 'sans-serif'],
        sora: ['Sora', 'Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(7, 27, 53, 0.05), 0 1px 2px rgba(7, 27, 53, 0.03)',
        'card-hover': '0 10px 25px -5px rgba(7, 27, 53, 0.08), 0 8px 10px -6px rgba(7, 27, 53, 0.04)',
        glow: '0 0 24px rgba(0, 180, 216, 0.25)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'gradient-shift': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease-out',
        'gradient-shift': 'gradient-shift 12s ease infinite',
        shimmer: 'shimmer 1.8s linear infinite',
      },
    },
  },
  plugins: [],
};
