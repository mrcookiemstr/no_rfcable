export function formatMHz(f: number) {
  if (f >= 1000) return `${(f / 1000).toFixed(2)} GHz`;
  if (f < 1) return `${f.toFixed(2)} MHz`;
  return `${Number(f.toFixed(f < 10 ? 2 : 1))} MHz`;
}
