import type { Square } from 'chess.js';
import type { BoardInput } from './board-view.ts';

/** A finger has to go further, so that the browser can take the touch for scrolling first. */
const dragDistance = (pointerType: string) => (pointerType === 'touch' ? 18 : 6);

export interface PointerTarget {
  squaresAt(x: number, y: number): Square[];
  /** Moves the piece that is held to the pointer. */
  carry(square: Square, x: number, y: number): void;
  /** Puts a piece back that was let go without a move, for example because the page scrolled. */
  letGo(square: Square): void;
}

/**
 * Turns mouse, pen and touch into taps and drags. Nothing happens on the way down, because on a phone
 * the same touch may turn out to scroll the page, and the browser then cancels it.
 */
export function listenToPointer(element: HTMLElement, target: PointerTarget, input: BoardInput): AbortController {
  const listening = new AbortController();
  const { signal } = listening;
  let press: { id: number; x: number; y: number; square: Square | undefined; carrying: boolean } | undefined;

  element.addEventListener(
    'pointerdown',
    (event) => {
      if (press || !event.isPrimary || event.button !== 0) return;
      const { pointerId: id, clientX: x, clientY: y } = event;
      press = { id, x, y, square: input.movable(target.squaresAt(x, y)), carrying: false };
      element.setPointerCapture(id);
    },
    { signal },
  );

  element.addEventListener(
    'pointermove',
    ({ pointerId, pointerType, clientX: x, clientY: y }) => {
      if (press?.id !== pointerId) {
        if (pointerType === 'mouse') {
          element.style.cursor = input.movable(target.squaresAt(x, y)) ? 'grab' : '';
        }
        return;
      }
      if (!press.square) return;
      if (!press.carrying) {
        if (Math.hypot(x - press.x, y - press.y) < dragDistance(pointerType)) return;
        press.carrying = true;
        element.style.cursor = 'grabbing';
        input.pickUp(press.square);
      }
      target.carry(press.square, x, y);
    },
    { signal },
  );

  element.addEventListener(
    'pointerup',
    ({ pointerId, pointerType, clientX: x, clientY: y }) => {
      if (press?.id !== pointerId) return;
      const { square, carrying, x: startX, y: startY } = press;
      press = undefined;
      element.style.cursor = '';
      if (carrying && square) {
        target.letGo(square);
        input.drop(target.squaresAt(x, y));
      } else if (Math.hypot(x - startX, y - startY) < dragDistance(pointerType)) input.tap(target.squaresAt(x, y));
    },
    { signal },
  );

  element.addEventListener(
    'pointercancel',
    ({ pointerId }) => {
      if (press?.id !== pointerId) return;
      if (press.carrying && press.square) {
        input.putBack();
        target.letGo(press.square);
      }
      press = undefined;
      element.style.cursor = '';
    },
    { signal },
  );

  return listening;
}
