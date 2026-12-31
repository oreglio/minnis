// What this device knows of the linked vault.
export const vault = {
  keys: null, // replaced as a whole: comparing it tells whether the device was unlinked meanwhile
  items: new Map(), // sealed records
  records: new Map(), // the same ones, opened
  // { e, cur, at, w }: server epoch, last change seen, time of the last upload, whether requests are accepted
  position: null,
  copyBehind: false, // the copy on this device misses something shown here
  code: null, // the code kept by this browser, or null if it keeps none
  queue: [], // requests waiting for the tablet: { id, v (sealed), sent, at, request }
  busy: false,
  network: 'wait', // wait, ok or off
  started: false,
};
export const openedRecords = () => [...vault.records.values()];
