/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      /* Dark register. Elevation is carried by lightness, not shadow: paper is
         the deepest surface, surface sits above it, surfaceSoft sits above that.
         Every text pair below is measured against the surface it actually lands
         on, and the numbers are in the comments. */
      colors: {
        paper: '#070B14',
        surface: '#101827',
        surfaceSoft: '#182233',
        surfaceInset: '#0B121D',
        line: '#2A3A54',
        lineSoft: '#1F2B3E',
        lineStrong: '#52687F',
        ink: '#E9EFFA',
        muted: '#A4B1C8',
        faint: '#8896B0',
        navy: '#070B14',
        navySoft: '#16223A',
        /* accent is the button FILL only (white on it = 5.17). As text it fails
           at 3.44, so on-dark text uses accentStrong (8.86) and accentDeep (10.90). */
        accent: '#2563EB',
        accentStrong: '#8FB8FF',
        accentDeep: '#C2D8FF',
        accentSoft: '#16233A',
        accentLine: '#2A4A7D',
        iris: '#7B6BF0',
        irisDeep: '#CCC3FF',
        irisSoft: '#1A1738',
        irisLine: '#3A3170',
        mint: '#1FA48D',
        mintDeep: '#96E4D5',
        mintSoft: '#0E2A26',
        mintLine: '#1C4E47',
        ok: '#2FA36B',
        okText: '#7FE3B5',
        okSoft: '#0E2419',
        okLine: '#20503A',
        warn: '#E0A32B',
        warnText: '#F3C56F',
        warnSoft: '#2B2211',
        warnLine: '#5C4520',
        bad: '#FFA198',
        badMark: '#E5493C',
        badSoft: '#2C1411',
        badLine: '#5A2A26',
        neutralMark: '#64708C',
        chipNeutral: '#1A2434',
        disabledBg: '#151D2B',
        disabledFg: '#8E9CB6',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', 'system-ui', 'sans-serif'],
        mono: ['"Spline Sans Mono Variable"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.01em' }],
      },
      borderRadius: {
        DEFAULT: '10px',
        card: '16px',
        xl2: '20px',
      },
      /* On a dark canvas a drop shadow alone reads as nothing, so every raised
         surface also gets a 1px light edge along its top (the `edge` layer). The
         two together are what makes a card look lifted rather than painted on. */
      boxShadow: {
        soft: '0 1px 2px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.3)',
        lift: '0 2px 4px rgba(0,0,0,0.4), 0 10px 24px -10px rgba(0,0,0,0.6)',
        float: '0 6px 12px rgba(0,0,0,0.45), 0 28px 56px -20px rgba(0,0,0,0.75)',
        inset: 'inset 0 1px 2px rgba(0,0,0,0.45)',
        edge: 'inset 0 1px 0 rgba(255,255,255,0.045)',
      },
    },
  },
  plugins: [],
}