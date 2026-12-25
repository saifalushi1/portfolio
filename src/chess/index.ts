import { Chess } from 'chess.js';
import type { MountChess } from './contract.ts';

export type * from './contract.ts';

export const mountChess: MountChess = async (element, { theme, size }) => {
  const board = document.createElement('pre');
  board.textContent = new Chess().ascii();
  element.replaceChildren(board);
  element.dataset.theme = theme;
  element.dataset.size = size;

  return {
    setTheme(next) {
      element.dataset.theme = next;
    },
    setSize(next) {
      element.dataset.size = next;
    },
    dispose() {
      element.replaceChildren();
    },
  };
};
