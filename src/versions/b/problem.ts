/** A mate in two that is commonly credited to Paul Morphy. */
export const position = 'kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1';

/** The first move, and the move that mates after each kind of reply. */
export const solution = { key: 'Ra6', pawnTakes: 'b7', bishopMoves: 'Rxa7' };

export interface Piece {
  kind: 'king' | 'rook' | 'bishop' | 'pawn';
  side: 'White' | 'Black';
  /** 0 is the a-file. */
  column: number;
  /** 0 is the eighth rank, at the top of the board. */
  row: number;
}

const kinds: Record<string, Piece['kind']> = { k: 'king', r: 'rook', b: 'bishop', p: 'pawn' };

export function readPieces(fen: string): Piece[] {
  const rows = fen.split(' ')[0]?.split('/') ?? [];
  return rows.flatMap((squares, row) => {
    let column = 0;
    return [...squares].flatMap((symbol): Piece[] => {
      const kind = kinds[symbol.toLowerCase()];
      if (!kind) {
        column += Number(symbol);
        return [];
      }
      return [{ kind, side: symbol === symbol.toLowerCase() ? 'Black' : 'White', column: column++, row }];
    });
  });
}

export const describe = (pieces: Piece[]) =>
  (['White', 'Black'] as const)
    .map((side) => {
      const own = pieces.filter((piece) => piece.side === side);
      return `${side}: ${own.map(({ kind, column, row }) => `${kind} ${'abcdefgh'[column]}${8 - row}`).join(', ')}.`;
    })
    .join(' ');
