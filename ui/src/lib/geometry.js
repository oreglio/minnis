export const isNearStroke = (p, x, y) => {
  for (let i = 0; i < p.length; i += 2) {
    const j = Math.min(i + 2, p.length - 2),
      a = p[j] - p[i],
      b = p[j + 1] - p[i + 1],
      t = Math.max(0, Math.min(1, ((x - p[i]) * a + (y - p[i + 1]) * b) / (a * a + b * b || 1)));
    if (Math.hypot(p[i] + t * a - x, p[i + 1] + t * b - y) < 6) return true;
  }
  return false;
};
export const isInsidePolygon = (g, x, y) => {
  let r = false;
  for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2)
    if (g[i + 1] > y != g[j + 1] > y && x < ((g[j] - g[i]) * (y - g[i + 1])) / (g[j + 1] - g[i + 1]) + g[i])
      r = !r;
  return r;
};
