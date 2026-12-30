// Choices of this browser. Private browsing may refuse to store them: the page still works, it just forgets.
const PREFIX = 'folio.';
export const local = {
  get(key) {
    try {
      return localStorage.getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, value);
    } catch {}
  },
};
