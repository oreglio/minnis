export const plural = (n, a, b = a + 's') => n + ' ' + (+n == 1 ? a : b);
export const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// Index de recherche : une entrée par ligne et par page écrite, dans tous les carnets
export const escapeHtml = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const normalizeText = t =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
// Tolère une ou deux lettres mal lues : « devls » trouve « devis »
export const isWithinEdits = (a, b, m) => {
  if (Math.abs(a.length - b.length) > m) return false;
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++)
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1]));
    p = c;
  }
  return p[b.length] <= m;
};
export const matchScore = (t, w) => {
  const f = normalizeText(t);
  if (f.includes(w)) return 2;
  const m = w.length > 6 ? 2 : w.length > 3 ? 1 : 0;
  return m && f.split(' ').some(x => isWithinEdits(x, w, m)) ? 1 : 0;
};
