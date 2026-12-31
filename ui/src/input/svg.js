// Pen
export const toZonePoint = (z, e) => {
  const m = z.getScreenCTM().inverse();
  let { clientX: x, clientY: y } = e;
  if (z.dataset.month) {
    const r = z.getBoundingClientRect();
    x = Math.max(r.left, Math.min(r.right, x));
    y = Math.max(r.top, Math.min(r.bottom, y));
  }
  const p = new DOMPoint(x, y).matrixTransform(m);
  return [p.x, p.y];
};
export const SVG_NS = 'http://www.w3.org/2000/svg';
