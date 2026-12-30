// Le strict nécessaire d’un navigateur, pour tester la logique sans en ouvrir un.
const element = () => ({
  style: { setProperty() {} },
  classList: { add() {}, remove() {} },
  querySelectorAll: () => [],
});
globalThis.window = globalThis;
globalThis.document = {
  documentElement: element(),
  getElementById: element,
  createElement: () => ({ getContext: () => ({ measureText: text => ({ width: text.length * 40 }) }) }),
};
globalThis.MutationObserver = class {
  observe() {}
  takeRecords() {}
};
