// Relay to the full drawing: anyone can ask for it without depending on the pages.
let paint = () => {};
export const onRender = callback => {
  paint = callback;
};
export const render = () => paint();
