declare module 'three'

declare module 'vanta/dist/vanta.net.min.js' {
  /** Vanta effects are constructed with an options bag and expose destroy(). */
  type VantaEffect = { destroy: () => void }
  const NET: (options: Record<string, unknown>) => VantaEffect
  export default NET
}
