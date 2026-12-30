// What this device knows of the linked vault.
export const vault = {
  keys: null, // replaced as a whole: comparing it tells whether the device was unlinked meanwhile
  items: new Map(), // sealed records
  records: new Map(), // the same ones, opened
  // { e, cur, at, w }: server epoch, last change seen, time of the last upload, whether requests are accepted
  position: null,
  queue: [], // requests waiting for the tablet: { id, v (sealed), sent, at, request }
  busy: false,
  network: 'wait', // wait, ok or off
  started: false,
};
export const openedRecords = () => [...vault.records.values()];
