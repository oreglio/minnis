import { inkInNotebook } from '../ink/strokes.js';

// Retirer des lignes d’un carnet, avec tout ce qui n’appartient qu’à elles : sans cela, leurs notes resteraient
// dans le carnet, invisibles mais toujours sauvegardées et synchronisées.
export const removeItems = (notebook, ids) => {
  const gone = new Set([...ids].map(Number)),
    pages = new Set([...gone].map(id => 'i' + id));
  notebook.items = notebook.items.filter(i => !gone.has(i.id));
  // Ce qui avait été extrait de ces notes garde sa propre copie de l’encre
  for (const i of notebook.items)
    for (const o of [i, ...(i.links || [])])
      if (o.src && pages.has(o.src.z)) {
        o.e = inkInNotebook(notebook, o);
        delete o.src;
      }
  for (const page of pages) for (const field of ['zones', 'zt', 'zp']) delete notebook[field]?.[page];
  for (const key in notebook.ocr)
    if (gone.has(+key.slice(1)) && key[0] == 'x') delete notebook.ocr[key];
    else if (key[0] == 'z' && pages.has(key.slice(1).split('~')[0])) delete notebook.ocr[key];
};
