import { boundsOf, isSameInk, signatureOf } from '../ink/strokes.js';
import { PAGE_HEIGHT } from '../ink/zones.js';
import { isWeekTitle } from '../notebooks/weeks.js';
import { notebookData, state } from '../state/store.js';

// Reading and search index: one entry per line and per written page, in every notebook.

export const readingEntries = () =>
  state.books.flatMap(b => {
    const x = notebookData(b.id),
      o = [],
      pz = (k, t, p, d) => {
        const g = {};
        for (const e of x.zones[k] || []) {
          const y = boundsOf([e]);
          (g[Math.floor((y[1] + y[3] / 2) / PAGE_HEIGHT) + 1] ??= []).push(e);
        }
        for (const n in g)
          push(
            'z' + k + (n > 1 ? '~' + n : ''),
            g[n],
            t + (n > 1 ? ', page ' + n : ''),
            ['note', k + '~' + n],
            p,
            d,
          );
      },
      push = (k, e, t, v, p, d) => {
        const mine = e.filter(y => !y.t),
          sig = signatureOf(mine),
          r = x.ocr?.[k];
        if (e.length)
          o.push({
            b,
            x,
            k,
            e,
            mine,
            sig,
            t,
            v,
            p,
            d,
            read: !mine.length || isSameInk(r?.sig, sig),
            txt:
              e
                .filter(y => y.t)
                .map(y => y.t)
                .join(' ') +
              ' ' +
              (mine.length && isSameInk(r?.sig, sig) ? r.t : ''),
            alt: (isSameInk(r?.sig, sig) && r.a) || '',
          });
      };
    for (const i of x.items) {
      const z = i.src && (x.zones[i.src.z] || []).filter(e => i.src.ids.includes(e.i));
      const c = o.length;
      push(
        'x' + i.id,
        z?.length ? z : i.e || [],
        {
          t: 'Tâche',
          d: 'Décision',
          n: 'Note',
        }[i.k],
        ['item', i.id],
        i.place,
        i.due || i.first,
      );
      if (o[c] && i.tx && isSameInk(i.tx.s, o[c].sig)) {
        o[c].txt = i.tx.t;
        o[c].tx = i.tx;
        o[c].tv = i.tv;
      }
    }
    for (const m of x.meets) {
      const c = o.length;
      push('t' + m.id, m.e, 'Réunion', ['meet', m.id], m.place, m.d);
      if (o[c] && m.tx && isSameInk(m.tx.s, o[c].sig)) {
        o[c].txt = m.tx.t;
        o[c].tx = m.tx;
        o[c].tv = m.tv;
      }
      pz(m.id, 'Notes de réunion', m.place, m.d);
    }
    for (const i of x.items) pz('i' + i.id, 'Note de tâche', i.place, x.zt?.['i' + i.id]);
    for (const k in x.names) {
      const v = x.names[k],
        c = o.length;
      push(
        'n' + k,
        x.names[k].e || [],
        isWeekTitle(k) ? 'Semaine' : k[0] == 'P' ? 'Projet' : 'Liste',
        isWeekTitle(k) ? ['week', k.slice(1)] : [k[0] == 'P' ? 'proj' : 'bl', k],
        isWeekTitle(k) ? null : k,
        isWeekTitle(k) ? k.slice(1) : undefined,
      );
      if (o[c] && v.tx && isSameInk(v.tx.s, o[c].sig)) {
        o[c].txt = v.tx.t;
        o[c].tx = v.tx;
        o[c].tv = v.tv;
      }
      pz(k, 'Notes de projet', k);
    }
    for (const k in x.hab || {}) {
      const h = x.hab[k],
        c = o.length;
      push(k, h.e, 'Habitude', ['habit', k], null, '');
      if (o[c] && h.tx && isSameInk(h.tx.s, o[c].sig)) {
        o[c].txt = h.tx.t;
        o[c].tx = h.tx;
        o[c].tv = h.tv;
      }
    }
    {
      const v = b.n,
        c = o.length;
      push('k' + b.id, v.t ? [] : v.e || [], 'Carnet', ['books', ''], null, '');
      if (o[c] && v.tx && isSameInk(v.tx.s, o[c].sig)) {
        o[c].txt = v.tx.t;
        o[c].tx = v.tx;
        o[c].tv = v.tv;
      }
    }
    for (const e of state.inbox || [])
      if (e.b == b.id) push('q' + e.id, e.e, 'À ranger', ['inbox', ''], null, e.d);
    for (const k in x.zones) if (k.startsWith('rev')) pz(k, 'Bilan', null, k.slice(3));
    return o;
  });
