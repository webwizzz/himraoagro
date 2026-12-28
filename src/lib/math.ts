export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (t: number) => t * t * (3 - 2 * t);
export const mapRange = (v: number, a: number, b: number) => clamp((v - a) / (b - a));

/**
 * Curve from a to b that leaves with slope ma and arrives with slope mb. The
 * slopes are limited so the curve can never swing past either end.
 */
export function hermite(a: number, b: number, ma: number, mb: number, t: number) {
  const rise = b - a;
  const fit = (m: number) => (m * rise <= 0 ? 0 : clamp(m / rise, 0, 3) * rise);
  const t2 = t * t;
  const t3 = t2 * t;
  return a + (3 * t2 - 2 * t3) * rise + (t3 - 2 * t2 + t) * fit(ma) + (t3 - t2) * fit(mb);
}

/**
 * Slope at each point for a smooth curve through all of them (PCHIP). It keeps
 * moving through points on the way and comes to rest at turning points and holds.
 */
export function steadySlopes(x: number[], y: number[]) {
  const n = x.length;
  const rate = (i: number) =>
    x[i + 1] > x[i] ? (y[i + 1] - y[i]) / (x[i + 1] - x[i]) : 0;
  return y.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const before = rate(i - 1);
    const after = rate(i);
    if (before * after <= 0) return 0;
    const w1 = 2 * (x[i + 1] - x[i]) + (x[i] - x[i - 1]);
    const w2 = x[i + 1] - x[i] + 2 * (x[i] - x[i - 1]);
    return (w1 + w2) / (w1 / before + w2 / after);
  });
}

/** Frame-rate independent smoothing factor. */
export const damp = (lambda: number, dt: number) => 1 - Math.exp(-lambda * dt);

/** Small deterministic PRNG, so the orchard and fruit look the same on every visit. */
export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
