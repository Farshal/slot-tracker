import { useEffect, useRef } from 'react'

/**
 * The register's canvas, lit.
 *
 * Two layers, both `pointer-events-none` and both `aria-hidden`:
 *
 *   1. three slow aurora blooms baked in CSS. They cost nothing, they work
 *      without WebGL, and they are what you actually see on a phone.
 *   2. a Vanta NET field, drawn only when the browser can draw it and the
 *      reader has not asked for reduced motion. It is a hairline constellation
 *      that drifts behind everything, dim enough that no figure is read
 *      against it.
 *
 * The NET field is created once for the app, not per page: it lives in the
 * shell, so navigating between pages never restarts the animation.
 */
export function AmbientBackground() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    /* Vanta needs a WebGL context per instance. A browser without it, or with
       it disabled, must not throw inside an effect, so probe once first. */
    let hasWebgl = false
    try {
      const probe = document.createElement('canvas')
      hasWebgl = Boolean(
        probe.getContext('webgl2') ||
          probe.getContext('webgl') ||
          probe.getContext('experimental-webgl'),
      )
    } catch {
      hasWebgl = false
    }
    if (!hasWebgl) return

    let alive = true
    let effect: { destroy: () => void } | null = null

    /* Both libraries are pulled in only when the effect will really run, so a
       reduced-motion reader never downloads three.js at all. */
    Promise.all([import('vanta/dist/vanta.net.min.js'), import('three')])
      .then(([vantaMod, threeMod]) => {
        if (!alive) return
        const NET = (vantaMod as unknown as { default: (o: unknown) => { destroy: () => void } })
          .default
        const THREE = (threeMod as unknown as { default?: unknown }).default ?? threeMod
        effect = NET({
          el,
          THREE,
          /* Near-black canvas: the field is line work, not a picture. */
          backgroundColor: 0x070b14,
          color: 0x2f5bd0,
          points: 9,
          maxDistance: 22,
          spacing: 19,
          showDots: true,
          mouseControls: true,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          scale: 1,
          scaleMobile: 1,
        })
        /* Vanta appends its own canvas with its own opacity; dimming the host
           instead keeps the whole layer at one level. */
        el.style.opacity = '0.42'
      })
      .catch(() => {
        /* No WebGL, no three.js, no field. The CSS aurora is still there, so
           the canvas is never empty. */
      })

    return () => {
      alive = false
      effect?.destroy()
      el.style.opacity = ''
    }
  }, [])

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Light sources, not decoration: each bloom is a different brand hue and
          they are placed so the brightest part sits behind the page header. */}
      <div className="absolute -left-[18%] -top-[26%] h-[62vmax] w-[62vmax] animate-aurora rounded-full bg-[radial-gradient(circle,rgba(37,99,235,0.30),rgba(37,99,235,0)_62%)] blur-[8px]" />
      <div
        className="absolute -right-[16%] -top-[18%] h-[54vmax] w-[54vmax] animate-aurora rounded-full bg-[radial-gradient(circle,rgba(123,107,240,0.24),rgba(123,107,240,0)_62%)] [animation-delay:-6s]"
      />
      <div
        className="absolute -bottom-[30%] left-[24%] h-[50vmax] w-[50vmax] animate-aurora rounded-full bg-[radial-gradient(circle,rgba(31,164,141,0.14),rgba(31,164,141,0)_64%)] [animation-delay:-12s]"
      />

      {/* The constellation field. Masked at the edges so it dissolves into the
          flat canvas instead of stopping at a visible rectangle. */}
      <div
        ref={host}
        className="absolute inset-0 opacity-0 transition-opacity duration-1000 [mask-image:radial-gradient(120%_90%_at_50%_0%,black_10%,rgba(0,0,0,0.55)_55%,transparent_88%)]"
      />

      {/* A faint grid, the register motif. 32px, one pixel, almost invisible. */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(148,175,228,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,175,228,0.045)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent_72%)]" />
    </div>
  )
}