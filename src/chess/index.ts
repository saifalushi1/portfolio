import type { Square } from 'chess.js';
import type { BoardInput, BoardView, Marks } from './board-view.ts';
import type { ChessSize, ChessTheme, MountChess } from './contract.ts';
import { Opponent } from './engine/opponent.ts';
import { strengths } from './engine/strength.ts';
import { FlatBoard } from './flat-board.ts';
import { Game, type Setup, toBoardMove } from './game.ts';
import { COMPACT_ASPECT, CONTROLS_HEIGHT, LARGE_ASPECT } from './layout.ts';
import { Panel } from './panel.ts';
import { Squares } from './squares.ts';
import { OPENING_HINT, colorNames, describeEnding, describeMove, strengthNames } from './words.ts';
import './chess.css';

export type * from './contract.ts';

/** The computer waits this long even if it is quicker, so that its answer can be followed. */
const SHORTEST_THOUGHT = 450;
const REBUILD_DELAY = 1200;
const MOST_REBUILDS = 2;
const STOPPED = 'The computer player stopped. Take back your move or start a new game.';

export const mountChess: MountChess = async (element, { theme, size }) => {
  const app = new ChessApp(element, theme, size);
  await app.mount();
  return app;
};

class ChessApp implements BoardInput {
  private game = Game.restore();
  private view: BoardView | undefined;
  private readonly opponent = new Opponent();
  private readonly panel = new Panel({
    start: (setup) => this.start(setup),
    takeBack: () => void this.takeBack(),
    type: (move) => this.playTyped(move),
  });
  private readonly squares = new Squares(
    (square) => this.choose(square),
    (square) => {
      this.cursor = square;
      this.mark();
    },
  );
  private readonly ended = new AbortController();
  private selected: Square | undefined;
  private cursor: Square | undefined;
  /** Movements on the board run one after the other. */
  private movements: Promise<void> = Promise.resolve();
  /** Counts up whenever the course of the game changes, so that late answers can tell they are late. */
  private course = 0;
  private thinking = false;
  private broken = false;
  private rebuilds = 0;

  constructor(
    private readonly element: HTMLElement,
    private theme: ChessTheme,
    private size: ChessSize,
  ) {
    this.panel.onNewGame(() => ({ side: this.game.side, strength: this.game.strength }));
    // On the document, because a click on the board leaves the focus outside the game.
    document.addEventListener('keydown', (event) => this.onKey(event), { signal: this.ended.signal });
    this.panel.board.append(this.squares.element);
  }

  async mount(): Promise<void> {
    const { root } = this.panel;
    // Laid out at its real size but out of the way, so that the still picture stays until the end.
    root.style.cssText = `position: absolute; visibility: hidden; width: ${this.element.clientWidth}px`;
    root.style.setProperty('--chess-compact-aspect', String(COMPACT_ASPECT));
    root.style.setProperty('--chess-large-aspect', String(LARGE_ASPECT));
    root.style.setProperty('--chess-controls-height', CONTROLS_HEIGHT);
    this.setTheme(this.theme);
    this.setSize(this.size);
    this.element.append(root);
    await this.build();
    await nextPicture();
    this.ended.signal.throwIfAborted();
    root.style.removeProperty('position');
    root.style.removeProperty('visibility');
    root.style.removeProperty('width');
    void this.answer();
  }

  setTheme(theme: ChessTheme): void {
    this.theme = theme;
    this.panel.root.dataset.theme = theme;
    this.view?.setTheme(theme);
  }

  setSize(size: ChessSize): void {
    this.size = size;
    this.panel.root.dataset.size = size;
    this.view?.setSize(size);
    this.panel.showLatestMove();
  }

  dispose(): void {
    this.ended.abort();
    this.course += 1;
    this.panel.closeQuestion();
    this.opponent.cancel();
    this.opponent.stop();
    this.view?.dispose();
    this.view = undefined;
    this.panel.root.remove();
  }

  // Pointer and keyboard

  movable(squares: Square[]): Square | undefined {
    if (!this.mayMove) return undefined;
    const target = squares.find((square) => this.targets.has(square));
    const own = this.ownAmong(squares);
    return target && target !== own ? undefined : own;
  }

  tap(squares: Square[]): void {
    const target = squares.find((square) => this.targets.has(square));
    this.choose(target ?? this.ownAmong(squares) ?? squares[0]);
  }

  pickUp(square: Square): void {
    this.selected = square;
    this.mark();
  }

  putBack(): void {
    this.selected = undefined;
    this.mark();
  }

  drop(squares: Square[]): void {
    const target = squares.findLast((square) => this.targets.has(square));
    if (target) void this.playTo(this.selected!, target);
  }

  /** The own piece that is meant: one that can move, before one that only stands in front of it. */
  private ownAmong(squares: Square[]): Square | undefined {
    const own = squares.filter((square) => this.game.pieceOn(square)?.color === this.game.side);
    return own.find((square) => this.game.movesFrom(square).length > 0) ?? own[0];
  }

  private onKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !this.selected) return;
    event.preventDefault();
    this.putBack();
  }

  /** What a click, a tap or the Enter key on a square means at this point of the game. */
  private choose(square: Square | undefined): void {
    if (!this.mayMove) return;
    if (square && this.targets.has(square)) {
      void this.playTo(this.selected!, square);
      return;
    }
    const isOwn = square !== undefined && this.game.pieceOn(square)?.color === this.game.side;
    this.selected = isOwn && square !== this.selected ? square : undefined;
    if (this.selected && this.targets.size === 0) {
      const text = 'This piece has no legal move.';
      this.panel.setStatus(text);
      this.panel.announce(text);
    } else this.describe();
    this.mark();
  }

  // The course of the game

  private get mayMove(): boolean {
    return !this.thinking && !this.broken && this.game.isPlayersTurn;
  }

  private get targets(): ReadonlyMap<Square, 'free' | 'takes'> {
    if (!this.selected || !this.mayMove) return new Map();
    return new Map(
      this.game.movesFrom(this.selected).map((move) => [move.to, move.isCapture() || move.isEnPassant() ? 'takes' : 'free']),
    );
  }

  private async playTo(from: Square, to: Square): Promise<void> {
    const { course } = this;
    const promotes = this.game.movesFrom(from).some((move) => move.to === to && move.isPromotion());
    const promotion = promotes ? await this.panel.askPromotion(this.game.side) : undefined;
    if (course !== this.course) return;
    if (promotes && !promotion) {
      this.putBack();
      return;
    }
    this.play({ from, to, ...(promotion && { promotion }) });
  }

  private playTyped(text: string): boolean {
    const [move, ...others] = this.mayMove ? this.game.meantBy(text) : [];
    if (!move) return false;
    // Several moves differ only in what the pawn becomes, which is then asked.
    if (others.length > 0) void this.playTo(move.from, move.to);
    else this.play(move.lan);
    return true;
  }

  private play(move: Parameters<Game['play']>[0]): void {
    const played = this.game.play(move);
    this.selected = undefined;
    this.animate((view) => view.play(toBoardMove(played)));
    this.refresh();
    this.panel.announce(this.game.ending ? describeEnding(this.game.ending, this.game.side) : describeMove(played));
    void this.answer();
  }

  /** Lets the computer move if it is its turn. */
  private async answer(): Promise<void> {
    if (!this.game.isComputersTurn) return;
    const course = ++this.course;
    this.thinking = true;
    this.broken = false;
    this.describe();
    const request = {
      fen: this.game.start,
      moves: this.game.coordinates,
      limits: strengths[this.game.strength],
    };
    const pause = new Promise((resolve) => setTimeout(resolve, SHORTEST_THOUGHT));
    let played: ReturnType<Game['play']>;
    try {
      const find = () => this.opponent.findMove(request);
      const [move] = await Promise.all([
        // One failure may be chance, such as a phone short of memory.
        find().catch((error: unknown) => {
          if (course !== this.course) throw error;
          return find();
        }),
        this.movements,
        pause,
      ]);
      if (course !== this.course) return;
      played = this.game.play(move);
    } catch (error) {
      if (course !== this.course) return;
      console.error(error);
      this.thinking = false;
      this.broken = true;
      this.describe();
      this.panel.announce(STOPPED);
      return;
    }
    this.thinking = false;
    this.animate((view) => view.play(toBoardMove(played)));
    this.refresh(played.san);
    const { ending, side, inCheck } = this.game;
    const after = ending ? ` ${describeEnding(ending, side)}` : inCheck ? ' You are in check.' : '';
    this.panel.announce(`Computer: ${describeMove(played)}.${after}`);
  }

  private async takeBack(): Promise<void> {
    if (!this.game.canTakeBack) return;
    this.interrupt();
    const undone = this.game.takeBack();
    this.refresh();
    this.panel.announce(undone.length > 1 ? 'Took back your move and the computer’s answer.' : 'Took back your move.');
    for (const move of undone) this.animate((view) => view.takeBack(toBoardMove(move)));
  }

  private start(setup: Setup): void {
    this.interrupt();
    this.game = new Game(setup);
    this.squares.turn(setup.side);
    this.view?.turn(setup.side);
    this.synchronise();
    this.refresh();
    this.panel.announce(
      `New game. You play ${colorNames[setup.side]}. Strength: ${strengthNames[setup.strength]}.`,
    );
    void this.answer();
  }

  /** Ends whatever is going on: a search, a movement, a question. */
  private interrupt(): void {
    this.course += 1;
    this.thinking = false;
    this.broken = false;
    this.selected = undefined;
    this.opponent.cancel();
    this.panel.closeQuestion();
    this.view?.hurry();
  }

  // What is shown

  private animate(movement: (view: BoardView) => Promise<void>): void {
    this.movements = this.movements.then(async () => {
      if (this.view) await movement(this.view);
    });
    const { movements } = this;
    // Once all movements are over, the board has to agree with the game.
    void movements.then(() => movements === this.movements && this.synchronise());
  }

  private synchronise(): void {
    this.view?.show(this.game.pieces, this.game.taken);
  }

  private refresh(answer?: string): void {
    this.game.save();
    this.panel.setMoves(this.game.notation);
    this.panel.setCanTakeBack(this.game.canTakeBack);
    this.describe(answer);
    this.mark();
  }

  private describe(answer?: string): void {
    const { ending, side, inCheck, notation } = this.game;
    let text: string;
    if (this.broken) text = STOPPED;
    else if (ending) text = describeEnding(ending, side);
    else if (this.thinking) text = 'The computer is thinking.';
    else if (notation.length === 0) text = OPENING_HINT;
    else {
      const last = answer ?? notation.at(-1);
      text = `The computer played ${last}. ${inCheck ? 'You are in check.' : 'Your turn.'}`;
    }
    this.panel.setStatus(text);
  }

  private mark(): void {
    const { lastMove, inCheck, kingSquare } = this.game;
    const marks: Marks = {
      targets: this.targets,
      ...(lastMove && { lastMove }),
      ...(this.selected && { selected: this.selected }),
      ...(inCheck && { check: kingSquare }),
      ...(this.cursor && { cursor: this.cursor }),
    };
    this.view?.mark(marks);
    this.squares.update(this.game.pieces, marks);
  }

  // The view

  private async build(): Promise<void> {
    let view: BoardView | undefined;
    try {
      const { createScene } = await import('./scene/index.ts');
      view = await createScene(
        this.panel.board,
        { theme: this.theme, size: this.size, side: this.game.side, input: this, onLost: () => this.onLost() },
        this.ended.signal,
      );
    } catch (error) {
      this.ended.signal.throwIfAborted();
      console.warn('The 3D board is not available, so the flat one is used.', error);
    }
    this.use(view ?? this.flatBoard());
  }

  private flatBoard(): BoardView {
    return new FlatBoard(this.panel.board, this.game.side, this);
  }

  private use(view: BoardView): void {
    this.view?.dispose();
    this.view = view;
    view.setTheme(this.theme);
    view.setSize(this.size);
    view.turn(this.game.side);
    this.squares.turn(this.game.side);
    this.synchronise();
    this.refresh();
  }

  /** The browser took the graphics memory away. The flat board goes on until the scene is back. */
  private onLost(): void {
    this.use(this.flatBoard());
    if (this.rebuilds >= MOST_REBUILDS) return;
    this.rebuilds += 1;
    setTimeout(() => {
      if (!this.ended.signal.aborted) void this.build().catch(() => undefined);
    }, REBUILD_DELAY);
  }
}

/** Waits until the browser has drawn once, but not for ever in a tab that nobody looks at. */
const nextPicture = () =>
  Promise.race([
    new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    new Promise((resolve) => setTimeout(resolve, 400)),
  ]);
