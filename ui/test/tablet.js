// Une tablette en mémoire : la vraie page, avec un pont Android qui garde les enregistrements comme SQLite.
// L’importer avant tout module de src/. `disk.failing` simule un stockage plein.
export const disk = { records: new Map(), failing: false, done: [], saves: 0 };
globalThis.Folio = {
  load: () => JSON.stringify([...disk.records].map(([k, v]) => [k, JSON.parse(v)])),
  save(change) {
    disk.saves++;
    if (disk.failing) return 'stockage plein';
    const { put, del } = JSON.parse(change);
    for (const [k, v] of put) disk.records.set(k, v);
    for (const k of del) disk.records.delete(k);
    return '';
  },
  opsDone: ids => disk.done.push(...JSON.parse(ids)),
};
export const stored = key => (disk.records.has(key) ? JSON.parse(disk.records.get(key)) : undefined);
export const storedKeys = start => [...disk.records.keys()].filter(k => k.startsWith(start)).sort();
