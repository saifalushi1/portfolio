import type { Color, Move, PieceSymbol } from 'chess.js';
import type { Strength } from './engine/strength.ts';
import type { Ending } from './game.ts';

export const pieceNames: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};
export const colorNames: Record<Color, string> = { w: 'White', b: 'Black' };

export const strengthNames: Record<Strength, string> = { easy: 'Easy', medium: 'Medium', strong: 'Strong' };
export const strengthNotes: Record<Strength, string> = {
  easy: 'Looks one move ahead and makes mistakes',
  medium: 'Looks two moves ahead for each side',
  strong: 'Thinks as deep as it can for a second',
};

/** Shown with the still picture as well, so that nothing changes when the game takes its place. */
export const OPENING_HINT = 'You play White. Click or tap a piece to move it.';

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A move in full words, for people who hear the game. */
export function describeMove(move: Move): string {
  const { piece, from, to, captured, promotion } = move;
  let text = `${capitalised(pieceNames[piece])} from ${from} to ${to}`;
  if (move.isKingsideCastle()) text = 'Castles on the king’s side';
  if (move.isQueensideCastle()) text = 'Castles on the queen’s side';
  if (captured) text += `, takes ${pieceNames[captured]}`;
  if (move.isEnPassant()) text += ' in passing';
  if (promotion) text += `, becomes a ${pieceNames[promotion]}`;
  return text;
}

export function describeEnding(ending: Ending, side: Color): string {
  switch (ending.kind) {
    case 'checkmate':
      return ending.winner === side ? 'Checkmate. You won.' : 'Checkmate. The computer won.';
    case 'stalemate':
      return 'Draw by stalemate.';
    case 'repetition':
      return 'Draw. The same position came up three times.';
    case 'fifty-moves':
      return 'Draw. Fifty moves without a capture or a pawn move.';
    case 'material':
      return 'Draw. Neither side has enough pieces left to win.';
  }
}
