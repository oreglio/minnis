import { inkInNotebook } from '../ink/strokes.js';

// Before these notes go: what had been taken out of them keeps its own copy of the ink
export const keepOwnInk = (notebook, pages) => {
  for (const i of notebook.items)
    for (const o of [i, ...(i.links || [])])
      if (o.src && pages.has(o.src.z)) {
        o.e = inkInNotebook(notebook, o);
        delete o.src;
      }
};
// Removes lines from a notebook, with everything that belongs only to them: otherwise their notes would stay
// in the notebook, invisible but still saved and synced.
export const removeItems = (notebook, ids) => {
  const gone = new Set([...ids].map(Number)),
    pages = new Set([...gone].map(id => 'i' + id));
  notebook.items = notebook.items.filter(i => !gone.has(i.id));
  keepOwnInk(notebook, pages);
  for (const page of pages) for (const field of ['zones', 'zt', 'zp']) delete notebook[field]?.[page];
  for (const key in notebook.ocr)
    if (gone.has(+key.slice(1)) && key[0] == 'x') delete notebook.ocr[key];
    else if (key[0] == 'z' && pages.has(key.slice(1).split('~')[0])) delete notebook.ocr[key];
};
