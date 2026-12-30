// Relais vers le rendu complet : tout le monde peut demander un rendu sans dépendre des pages.
let paint = () => {};
export const onRender = callback => {
  paint = callback;
};
export const render = () => paint();
