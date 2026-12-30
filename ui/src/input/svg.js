// Stylet
export const toZonePoint = (z, e) => {
  const m = z.getScreenCTM().inverse(),
    p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  return [p.x, p.y];
};
export const SVG_NS = 'http://www.w3.org/2000/svg';
