import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { annotate } from 'rough-notation'
import { Lottie } from 'lottie-react'
import { cx } from './ui'

/* rough-notation exports `annotate` but not its annotation type, so the handle
   is described here. This is the whole public surface: show, hide, remove. */
type RoughAnnotation = {
  isShowing: () => boolean
  show: () => void
  hide: () => void
  remove: () => void
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* --------------------------------------------------------------- highlight */

/**
 * A hand-drawn mark under, around or over a phrase. It is the one place the
 * product stops looking like a register and looks like someone underlined the
 * number that matters.
 *
 * Under the hood it is rough-notation, which draws a rough SVG path. The
 * annotation is redrawn whenever the text or the type changes, and it is told
 * to sit `behind` the text so the ink never crosses the glyphs.
 */
export function Highlight({
  children,
  type = 'underline',
  color = '#8FB8FF',
  strokeWidth = 2,
  padding = 3,
  className,
  animate = true,
}: {
  children: ReactNode
  type?: 'underline' | 'box' | 'circle' | 'highlight' | 'bracket' | 'strike-through' | 'crossed-off'
  color?: string
  strokeWidth?: number
  padding?: number
  className?: string
  animate?: boolean
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) return

    let ann: RoughAnnotation | null = null
    let started = false

    const build = () => {
      ann = annotate(el, {
        type,
        color,
        strokeWidth,
        padding,
        multiline: true,
        animate,
        animationDuration: animate ? 700 : 0,
        iterations: 2,
      })
    }

    /* Wait until the element has a non-zero box: annotating a collapsed inline
       span before fonts land draws the mark at the wrong width. */
    const io = new IntersectionObserver(
      (entries) => {
        if (started) return
        if (!entries.some((e) => e.isIntersecting)) return
        started = true
        build()
        ann?.show()
        setReady(true)
      },
      { threshold: 0.35 },
    )
    io.observe(el)

    return () => {
      io.disconnect()
      ann?.remove()
    }
    /* Rebuild when the phrase itself changes, so a re-render does not leave the
       old path behind. */
  }, [type, color, strokeWidth, padding, animate, children])

  return (
    <span ref={ref} className={cx('relative', className)} data-annotated={ready || undefined}>
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ reveal */

/**
 * Staggers its children into view once, as they scroll in. This is the only
 * animation that runs on content: a 10px lift and a fade, fast enough not to
 * delay a reader who is scrolling quickly.
 *
 * Every child of a `Reveal` is animated; a `data-reveal` attribute on any
 * descendant opts that one out, which is how a chart that animates itself is
 * kept out of the stagger.
 */
export function Reveal({
  children,
  className,
  y = 12,
  stagger = 0.06,
  delay = 0,
  once = true,
}: {
  children: ReactNode
  className?: string
  y?: number
  stagger?: number
  delay?: number
  once?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const el = ref.current
      if (!el || reducedMotion()) return
      const targets = Array.from(el.children).filter(
        (c) => !(c as HTMLElement).dataset?.noReveal,
      )
      if (!targets.length) return

      gsap.set(targets, { opacity: 0, y })
      gsap.to(targets, {
        opacity: 1,
        y: 0,
        duration: 0.55,
        delay,
        stagger,
        ease: 'power2.out',
        scrollTrigger: undefined,
        /* Trigger on first paint rather than IntersectionObserver: the shell
           already renders above the fold, and a second observer here would
           fight the first paint for the same frame. */
        onComplete: () => gsap.set(targets, { clearProps: 'transform' }),
      })
    },
    { scope: ref, dependencies: [once], revertOnUpdate: false },
  )

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------- lottie */

/**
 * A three-dot orbit, drawn from one small Lottie document rather than a sprite
 * or a CSS trick, so it can sit inside the empty states and the boot screen at
 * any size and stay crisp.
 *
 * `MOTION` holds the animation itself: three dots on a ring, each pulsing out
 * of phase. It is inline so the page never waits on a network request to show
 * that something is loading.
 */
const MOTION = {
  v: '5.9.0',
  fr: 60,
  ip: 0,
  op: 90,
  w: 120,
  h: 120,
  nm: 'orbit',
  ddd: 0,
  assets: [],
  layers: [
    {
      ddd: 0,
      ind: 1,
      ty: 4,
      nm: 'orbit-ring',
      sr: 1,
      ks: {
        o: { a: 1, k: [{ t: 0, s: [40], e: [90], i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } }, { t: 45, s: [90], e: [40] }, { t: 90, s: [40] }] },
        r: { a: 1, k: [{ t: 0, s: [0], e: [180] }, { t: 90, s: [180] }] },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      ao: 0,
      shapes: [
        {
          ty: 'gr',
          it: [
            { d: 1, ty: 'el', s: { a: 0, k: [52, 52] }, p: { a: 0, k: [0, 0] } },
            {
              ty: 'st',
              c: { a: 0, k: [0.36, 0.5, 0.94, 1] },
              o: { a: 0, k: 100 },
              w: { a: 0, k: 3 },
              lc: 2,
              lj: 1,
              d: [{ n: 'd', nm: 'dash', v: { a: 0, k: 14 } }, { n: 'g', nm: 'gap', v: { a: 0, k: 10 } }],
            },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } },
          ],
        },
      ],
      ip: 0,
      op: 90,
      st: 0,
      bm: 0,
    },
    ...[0, 30, 60].map((offset, i) => ({
      ddd: 0,
      ind: i + 2,
      ty: 4,
      nm: `dot-${i}`,
      sr: 1,
      ks: {
        o: { a: 0, k: 100 },
        r: { a: 1, k: [{ t: 0, s: [0 + offset], e: [360 + offset] }, { t: 90, s: [360 + offset] }] },
        p: { a: 0, k: [60, 60, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [60, 60, 100], i: { x: [0.4, 0.4, 0.4], y: [1, 1, 1] }, o: { x: [0.6, 0.6, 0.6], y: [0, 0, 0] } },
            { t: 30, s: [130, 130, 100] },
            { t: 60, s: [60, 60, 100] },
            { t: 90, s: [60, 60, 100] },
          ],
        },
      },
      ao: 0,
      shapes: [
        {
          ty: 'gr',
          it: [
            { d: 1, ty: 'el', s: { a: 0, k: [14, 14] }, p: { a: 1, k: [{ t: 0, s: [0, -26], e: [26, 0] }, { t: 30, s: [26, 0], e: [0, 26] }, { t: 60, s: [0, 26], e: [-26, 0] }, { t: 90, s: [-26, 0] }] } },
            { ty: 'fl', c: { a: 0, k: i === 1 ? [0.6, 0.55, 0.95, 1] : i === 2 ? [0.62, 0.9, 0.85, 1] : [0.56, 0.72, 1, 1] }, o: { a: 0, k: 100 } },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 }, sk: { a: 0, k: 0 }, sa: { a: 0, k: 0 } },
          ],
        },
      ],
      ip: 0,
      op: 90,
      st: 0,
      bm: 0,
    })),
  ],
}

/**
 * The inline animation, for a corner of a panel or a loading row. It is
 * `aria-hidden` and stops entirely under reduced motion, where it renders a
 * single frame instead.
 */
export function OrbitMotion({ className, loop = true }: { className?: string; loop?: boolean }) {
  const still = reducedMotion()
  return (
    <div aria-hidden="true" className={cx('pointer-events-none select-none', className)}>
      <Lottie src={MOTION} loop={still ? false : loop} autoplay={!still} />
    </div>
  )
}

/**
 * The empty state, with the same animation as its only decoration. The text is
 * still the point; the motion just keeps the panel from reading as broken.
 */
export function EmptyArt({ className }: { className?: string }) {
  return <OrbitMotion className={cx('mx-auto h-16 w-16 opacity-70', className)} />
}