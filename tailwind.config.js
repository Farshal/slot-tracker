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
        /* Liquid glass. The material is a translucent slab lit from above: a
           faint white wash on the top edge fading into almost nothing, over a
           blurred backdrop. These four are the only glass-specific tokens. */
        glass: 'rgba(20,30,48,0.55)',
        glassLine: 'rgba(255,255,255,0.09)',
        glassHi: 'rgba(255,255,255,0.14)',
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
        xl3: '26px',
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
        /* Glass slab: bright hairline inside the top edge, a second faint line
           on the bottom, then a deep soft drop so it floats off the canvas. */
        glass:
          'inset 0 1px 0 rgba(255,255,255,0.11), inset 0 -1px 0 rgba(255,255,255,0.03), 0 22px 48px -26px rgba(0,0,0,0.9)',
        glassLift:
          'inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -1px 0 rgba(255,255,255,0.04), 0 30px 60px -26px rgba(0,0,0,0.95)',
        pop: '0 26px 54px -22px rgba(0,0,0,0.82)',
        /* The accent glow a focused/active piece of glass wears when it is the
           live element in a set. One ring, one bloom, no colour text. */
        glow:
          '0 0 0 1px rgba(122,158,255,0.42), 0 18px 46px -20px rgba(37,99,235,0.75)',
        glowIris:
          '0 0 0 1px rgba(163,150,255,0.40), 0 18px 46px -20px rgba(123,107,240,0.7)',
      },
      backgroundImage: {
        /* The product's one brand gradient: the same blue → violet the register
           has always used, now used as light rather than fill. */
        brand: 'linear-gradient(135deg, #2563EB 0%, #7B6BF0 100%)',
        brandSoft: 'linear-gradient(135deg, rgba(37,99,235,0.22) 0%, rgba(123,107,240,0.18) 100%)',
        brandLine: 'linear-gradient(90deg, #2563EB 0%, #7B6BF0 100%)',
        /* Glass material: a wash of white light falling from the top edge. */
        sheen:
          'linear-gradient(168deg, rgba(255,255,255,0.085) 0%, rgba(255,255,255,0.028) 38%, rgba(255,255,255,0.008) 100%)',
        sheenSoft: 'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0) 100%)',
      },
      keyframes: {
        aurora: {
          '0%,100%': { transform: 'translate3d(0,0,0) scale(1)', opacity: '0.55' },
          '50%': { transform: 'translate3d(2%,-3%,0) scale(1.12)', opacity: '0.8' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        riseIn: {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        breathe: {
          '0%,100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        aurora: 'aurora 18s ease-in-out infinite',
        shimmer: 'shimmer 1.8s ease-in-out infinite',
        riseIn: 'riseIn 0.42s cubic-bezier(0.22,1,0.36,1) both',
        breathe: 'breathe 3.2s ease-in-out infinite',
      },
      transitionTimingFunction: {
        /* One easing for everything that moves: quick to leave, soft to arrive. */
        settle: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
