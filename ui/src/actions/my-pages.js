import { applyProfile, moveBlock, toggleBlock } from '../settings/my-pages.js';

export const myPagesActions = {
  pgpf: applyProfile,
  pgtg: toggleBlock,
  pgmv(page, block, by) {
    moveBlock(page, block, +by);
  },
};
