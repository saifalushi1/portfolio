export type ChessTheme = 'light' | 'dark';

/** `compact` is the side piece in the page. `large` is the opened view, with room for everything. */
export type ChessSize = 'compact' | 'large';

export interface ChessOptions {
  theme: ChessTheme;
  size: ChessSize;
}

export interface ChessHandle {
  setTheme(theme: ChessTheme): void;
  /** Changes the layout and keeps the game. The page has already resized the element. */
  setSize(size: ChessSize): void;
  /** Stops drawing and the worker, releases the graphics memory and empties the element. */
  dispose(): void;
}

/**
 * Resolves when the first picture is on screen, so that the page can hide the still picture.
 * Without WebGL it mounts a flat board instead. It rejects only if no game can be shown at all.
 */
export type MountChess = (element: HTMLElement, options: ChessOptions) => Promise<ChessHandle>;
