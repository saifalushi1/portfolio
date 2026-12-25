export type Strength = 'easy' | 'medium' | 'strong';

export interface Limits {
  /** Half moves that are searched in full, before captures are followed to their end. */
  depth: number;
  milliseconds: number;
  /** How far below the best move, in hundredths of a pawn, a chosen move may be. */
  margin: number;
  /** Chance of a careless move, and how much worse than the best move it may be. */
  slip?: { chance: number; margin: number };
}

export const strengths: Record<Strength, Limits> = {
  easy: { depth: 1, milliseconds: 500, margin: 40, slip: { chance: 0.3, margin: 260 } },
  medium: { depth: 4, milliseconds: 700, margin: 15 },
  strong: { depth: 40, milliseconds: 850, margin: 0 },
};
