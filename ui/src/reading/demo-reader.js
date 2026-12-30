import { boundsOf } from '../ink/strokes.js';
import { readingEntries } from './entries.js';
import { session } from '../state/session.js';
import { notebookData, save, state } from '../state/store.js';
import { render } from '../ui/refresh.js';

// Planche d’images : tracés seuls, noir sur blanc, un numéro par bloc
export const layoutSheets = l => {
  const out = [];
  let c = null;
  l.forEach((e, i) => {
    const b = boundsOf(e.mine),
      z = Math.min(3, 1100 / b[2]),
      hh = b[3] * z + 50;
    if (!c || c.h + hh > 1500) {
      c = {
        h: 20,
        l: [],
      };
      out.push(c);
    }
    c.l.push({
      e,
      b,
      z,
      y: c.h,
      n: i + 1,
    });
    c.h += hh;
  });
  return out;
};
export const paintSheet = c => {
  const v = document.createElement('canvas');
  v.width = 1240;
  v.height = Math.ceil(c.h + 10);
  const g = v.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, v.width, v.height);
  g.lineCap = g.lineJoin = 'round';
  for (const { e, b, z, y, n } of c.l) {
    g.fillStyle = '#000';
    g.font = 'bold 30px sans-serif';
    g.fillText(n + '.', 14, y + 34);
    g.lineWidth = 1.4 * z;
    g.strokeStyle = '#000';
    for (const s of e.mine) {
      g.beginPath();
      for (let i = 0; i < s.p.length; i += 2)
        g[i ? 'lineTo' : 'moveTo'](90 + (s.p[i] - b[0]) * z, y + 10 + (s.p[i + 1] - b[1]) * z);
      if (s.p.length == 2) g.lineTo(90.5 + (s.p[0] - b[0]) * z, y + 10 + (s.p[1] - b[1]) * z);
      g.stroke();
    }
    g.fillStyle = '#bbb';
    g.fillRect(0, y + b[3] * z + 34, v.width, 1);
  }
  return new Promise(k => v.toBlob(k, 'image/png'));
};
export const readWithClaude = async () => {
  const l = readingEntries().filter(e => !e.read);
  if (!l.length || session.readingStatus) return;
  session.readingStatus = 'Connexion à Claude…';
  session.readingError = '';
  render();
  const done = () => {
    session.readingStatus = '';
    if (state.view[0] == 'find') render();
    else save();
  };
  try {
    const sample = await window.claude?.use?.('sample');
    if (!sample || !(await sample.limits()).images) {
      session.readingError =
        'La lecture marche seulement en ouvrant la maquette depuis claude.ai, connecté à ton compte.';
      return done();
    }
    const sh = layoutSheets(l);
    let k = 0;
    for (const c of sh) {
      session.readingStatus = `Lecture en cours, ${++k} sur ${sh.length}…`;
      if (state.view[0] == 'find') render();
      const a = await sample.json(
        [
          {
            role: 'user',
            content: `Cette image contient ${c.l.length} blocs d’écriture manuscrite, sans doute en français, chacun précédé de son numéro imprimé (${c.l.map(x => x.n).join(', ')}) et séparé par un trait gris. Transcris chaque bloc mot à mot, avec accents, noms propres et abréviations tels qu’écrits. N’invente rien, ne corrige pas le sens : mets [?] à la place d’un mot illisible, et une chaîne vide si le bloc n’est pas de l’écriture. Réponds uniquement par un tableau JSON : [{"n":1,"texte":"..."}]`,
          },
        ],
        {
          images: [await paintSheet(c)],
          modelTier: 'complex',
        },
      );
      for (const x of Array.isArray(a) ? a : []) {
        const m = c.l.find(y => y.n == x.n);
        if (m)
          ((notebookData(m.e.b.id) || {}).ocr ??= {})[m.e.k] = {
            sig: m.e.sig,
            t: String(x.texte ?? ''),
          };
      }
      save();
    }
  } catch (e) {
    session.readingError =
      e?.code == 'not_granted'
        ? 'Tu n’as pas autorisé l’accès à Claude. Rien n’a été envoyé.'
        : e?.code == 'rate_limited'
          ? 'Limite d’utilisation atteinte. Réessaie plus tard.'
          : 'La lecture a échoué. Ce qui était déjà lu est gardé.';
  }
  done();
};
