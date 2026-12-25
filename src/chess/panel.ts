import type { Color, PieceSymbol } from 'chess.js';
import { make } from './dom.ts';
import { type Strength, strengths } from './engine/strength.ts';
import type { Setup } from './game.ts';
import { pieceIcon } from './pieces/icon.ts';
import { pieceNames, strengthNames, strengthNotes } from './words.ts';

export interface PanelActions {
  start(setup: Setup): void;
  takeBack(): void;
  /** Returns whether the text was a legal move. */
  type(move: string): boolean;
}

/** Everything around the board: messages, buttons, move list and the two questions the game asks. */
export class Panel {
  readonly board = make('div', { className: 'chess-board' });
  readonly root: HTMLElement;
  private readonly status = make('p', { className: 'chess-status' });
  private readonly announcer = make('p', { className: 'chess-hidden', role: 'status' });
  private readonly takeBackButton = make('button', { type: 'button', textContent: 'Take back' });
  private readonly newGameButton = make('button', { type: 'button', textContent: 'New game' });
  private readonly moves = make('ol', { className: 'chess-moves', ariaLabel: 'Moves' });
  private readonly typed = make('input', {
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
    enterKeyHint: 'done',
  });
  private readonly typedNote = make('p', { className: 'chess-note' });
  /** The question that covers the board at the moment, and where the focus returns after it. */
  private question: { element: HTMLElement; close(): void } | undefined;

  constructor(private readonly actions: PanelActions) {
    this.takeBackButton.addEventListener('click', () => actions.takeBack());
    const controls = make(
      'div',
      { className: 'chess-controls' },
      this.status,
      make('div', { className: 'chess-actions' }, this.newGameButton, this.takeBackButton),
    );
    this.root = make('div', { className: 'chess' }, this.board, controls, this.record(), this.announcer);
  }

  /** Opens the choice of side and strength. */
  onNewGame(setup: () => Setup): void {
    this.newGameButton.addEventListener('click', () => this.askSetup(setup()));
  }

  setStatus(text: string): void {
    this.status.textContent = text;
  }

  /** Says something to screen readers. The visible message is shorter and is not read out. */
  announce(text: string): void {
    this.announcer.textContent = text;
  }

  setCanTakeBack(can: boolean): void {
    // A button that goes away loses the focus, which would throw a keyboard user off the game.
    this.takeBackButton.hidden = !can && document.activeElement !== this.takeBackButton;
    this.takeBackButton.ariaDisabled = String(!can);
  }

  setMoves(notation: string[]): void {
    const rows: HTMLElement[] = [];
    for (let index = 0; index < notation.length; index += 2) {
      const pair = notation.slice(index, index + 2).map((move) => make('span', { textContent: move }));
      rows.push(make('li', {}, ...pair));
    }
    this.moves.replaceChildren(...rows);
    this.showLatestMove();
  }

  showLatestMove(): void {
    this.moves.scrollTop = this.moves.scrollHeight;
  }

  /** Resolves with undefined if the visitor changes their mind. */
  askPromotion(color: Color): Promise<PieceSymbol | undefined> {
    return new Promise((resolve) => {
      const choices = (['q', 'r', 'b', 'n'] as const).map((type) => {
        const name = pieceNames[type];
        const label = name.charAt(0).toUpperCase() + name.slice(1);
        const button = make('button', { type: 'button' }, pieceIcon(type, color), label);
        button.addEventListener('click', () => {
          resolve(type);
          this.closeQuestion();
        });
        return button;
      });
      const title = make('p', { id: 'chess-promotion', textContent: 'The pawn becomes a' });
      const box = make('div', { className: 'chess-question chess-promotion' }, title, make('div', {}, ...choices));
      this.ask(box, title.id, choices[0]!, () => resolve(undefined));
    });
  }

  closeQuestion(): void {
    this.question?.close();
  }

  private askSetup({ side, strength }: Setup): void {
    const option = (name: string, value: string, label: string, checked: boolean, note?: string) =>
      make(
        'label',
        {},
        make('input', { type: 'radio', name, value, checked }),
        make('span', {}, label, ...(note ? [make('small', { textContent: note })] : [])),
      );
    const sides = make(
      'fieldset',
      { className: 'chess-sides' },
      make('legend', { textContent: 'Your pieces' }),
      option('side', 'w', 'White, moves first', side === 'w'),
      option('side', 'b', 'Black', side === 'b'),
    );
    const levels = make(
      'fieldset',
      {},
      make('legend', { textContent: 'Strength of the computer' }),
      ...(Object.keys(strengths) as Strength[]).map((name) =>
        option('strength', name, strengthNames[name], name === strength, strengthNotes[name]),
      ),
    );
    const cancel = make('button', { type: 'button', textContent: 'Cancel' });
    const start = make('button', { type: 'submit', textContent: 'Start game', className: 'is-main' });
    const form = make(
      'form',
      { className: 'chess-question chess-setup', ariaLabel: 'New game' },
      sides,
      levels,
      make('div', { className: 'chess-actions' }, start, cancel),
    );
    cancel.addEventListener('click', () => this.closeQuestion());
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const answers = new FormData(form);
      this.closeQuestion();
      this.actions.start({ side: answers.get('side') as Color, strength: answers.get('strength') as Strength });
    });
    this.ask(form, undefined, form.querySelector<HTMLElement>('input:checked')!);
  }

  private ask(element: HTMLElement, labelledBy: string | undefined, first: HTMLElement, onClose?: () => void): void {
    this.closeQuestion();
    const before = document.activeElement;
    const covered = [...this.root.children] as HTMLElement[];
    element.role = 'dialog';
    if (labelledBy) element.setAttribute('aria-labelledby', labelledBy);
    element.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // The page may show the game in a dialog of its own, which has to stay open.
      event.preventDefault();
      event.stopPropagation();
      this.closeQuestion();
    });
    this.question = {
      element,
      close: () => {
        this.question = undefined;
        const hadFocus = element.contains(document.activeElement);
        element.remove();
        for (const part of covered) part.inert = false;
        if (hadFocus && before instanceof HTMLElement) before.focus();
        onClose?.();
      },
    };
    this.root.append(element);
    for (const part of covered) part.inert = part !== this.announcer;
    first.focus();
  }

  /** The move list and the field for typed moves, which only the large size has room for. */
  private record(): HTMLElement {
    this.typed.id = 'chess-typed-move';
    this.typedNote.id = 'chess-typed-note';
    this.typed.setAttribute('aria-describedby', this.typedNote.id);
    const hint = 'For example Nf3, exd5 or e2e4';
    this.typedNote.textContent = hint;
    const form = make(
      'form',
      { className: 'chess-typed' },
      make('label', { htmlFor: this.typed.id, textContent: 'Type a move' }),
      make('div', {}, this.typed, make('button', { type: 'submit', textContent: 'Play' })),
      this.typedNote,
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const text = this.typed.value.trim();
      if (!text) return;
      const played = this.actions.type(text);
      this.typedNote.textContent = played ? hint : `${text} is not a legal move now`;
      this.typedNote.role = played ? null : 'alert';
      if (played) this.typed.value = '';
      else this.typed.select();
    });
    const heading = make('p', { className: 'chess-heading', textContent: 'Moves' });
    return make('div', { className: 'chess-record' }, heading, this.moves, form);
  }
}
