/** Integer X-axis tick positions (whole metres). */
export function lengthAxisIntegerTicks(
  minM: number,
  maxM: number,
  maxTicks = 14
): number[] {
  const lo = Math.max(0, Math.floor(minM));
  const hi = Math.max(lo, Math.ceil(maxM));
  const span = hi - lo;
  if (span === 0) return [lo];
  const step =
    span > maxTicks - 1 ? Math.ceil(span / (maxTicks - 1)) : 1;
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  if (ticks[ticks.length - 1] !== hi) ticks.push(hi);
  return ticks;
}

/** Nice stepped Y-axis tick positions for loss (dB). */
export function lossAxisTicks(maxDb: number, maxTicks = 10): number[] {
  if (!Number.isFinite(maxDb) || maxDb <= 0) return [0, 1];
  const hi = maxDb * 1.08;
  const roughStep = Math.max(hi / Math.max(2, maxTicks - 1), 1e-9);
  const power = 10 ** Math.floor(Math.log10(roughStep));
  const n = roughStep / power;
  let nice = 10;
  if (n <= 1) nice = 1;
  else if (n <= 2) nice = 2;
  else if (n <= 5) nice = 5;
  const step = nice * power;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let y = 0; y <= end + 1e-9; y += step) {
    ticks.push(Number.parseFloat(y.toPrecision(10)));
  }
  return ticks;
}

export function formatDbTick(v: number | string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  const r = Math.round(n * 100) / 100;
  if (Math.abs(r - Math.round(r)) < 1e-6) return String(Math.round(r));
  return String(r);
}

export function formatMetreTick(v: number | string): string {
  return `${Math.round(Number(v))} m`;
}
