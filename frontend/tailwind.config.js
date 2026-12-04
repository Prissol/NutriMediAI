/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      screens: {
        /** Z Fold inner / small tablet (~600 CSS px+) */
        fold: '600px',
        /** Large fold / tablet landscape */
        wide: '900px',
      },
      colors: {
        mist: 'var(--mist)',
        lavender: {
          DEFAULT: 'var(--lavender)',
          press: 'var(--lavender-press)',
          soft: '#F3EAF6',
          mist: 'var(--mist)',
        },
        ink: 'var(--ink)',
        mute: 'var(--mute)',
        macro: {
          protein: 'var(--protein)',
          carbs: 'var(--carbs)',
          fat: 'var(--fat)',
          fibre: 'var(--fibre)',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '24px',
      },
      boxShadow: {
        card: '0 8px 28px rgba(46, 16, 100, 0.06)',
        raised: '0 12px 32px rgba(146, 93, 168, 0.28)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      transitionDuration: {
        motion: '280ms',
      },
      maxWidth: {
        rail: '42rem',
        'rail-hub': '52rem',
        'rail-wide': '48rem',
        'rail-narrow': '28rem',
      },
    },
  },
  plugins: [],
}
