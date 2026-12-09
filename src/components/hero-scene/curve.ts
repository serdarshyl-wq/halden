// A smooth curve through keyed values, timed by the keys (Barry–Goldman
// Catmull-Rom); the ends run on as if reflected. Writes the values at `t`
// into `out`.
export function sampleCurve(
  times: readonly number[],
  values: readonly (readonly number[])[],
  t: number,
  out: number[],
) {
  const n = times.length;
  let i = 0;
  while (i < n - 2 && t > times[i + 1]) i++;
  const time = (k: number) =>
    k < 0
      ? 2 * times[0] - times[1]
      : k >= n
        ? 2 * times[n - 1] - times[n - 2]
        : times[k];
  const value = (k: number, d: number) =>
    k < 0
      ? 2 * values[0][d] - values[1][d]
      : k >= n
        ? 2 * values[n - 1][d] - values[n - 2][d]
        : values[k][d];
  const [t0, t1, t2, t3] = [time(i - 1), time(i), time(i + 1), time(i + 2)];
  const s = Math.min(Math.max(t, t1), t2);
  const mix = (a: number, b: number, from: number, to: number) =>
    a + ((b - a) * (s - from)) / (to - from);
  for (let d = 0; d < values[0].length; d++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => value(i + k, d));
    const a1 = mix(p0, p1, t0, t1);
    const a2 = mix(p1, p2, t1, t2);
    const a3 = mix(p2, p3, t2, t3);
    out[d] = mix(mix(a1, a2, t0, t2), mix(a2, a3, t1, t3), t1, t2);
  }
  return out;
}
