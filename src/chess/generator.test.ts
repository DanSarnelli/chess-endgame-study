import { describe, expect, it } from 'vitest';
import { squareFile, squareRank } from 'chessops/util';
import { generateRandomPosition } from './generator';
import { positionFromFen } from './boardHelpers';
import { emptySide } from './presets';
import type { PieceSelection } from '../types/tablebase';

describe('generateRandomPosition', () => {
  it('generates legal non-terminal KQvK positions', () => {
    const selection: PieceSelection = {
      white: { ...emptySide(), q: 1 },
      black: emptySide(),
    };

    for (let i = 0; i < 30; i++) {
      const fen = generateRandomPosition(selection);
      const pos = positionFromFen(fen);
      expect(pos.turn).toBe('white');
      expect(pos.isCheckmate()).toBe(false);
      expect(pos.isStalemate()).toBe(false);
      expect(pos.board.occupied.size()).toBe(3);
    }
  });

  it('respects light and dark square bishop constraints', () => {
    const selection: PieceSelection = {
      white: { ...emptySide(), bLight: 1, bDark: 1 },
      black: { ...emptySide(), bLight: 1 },
    };

    for (let i = 0; i < 20; i++) {
      const fen = generateRandomPosition(selection);
      const pos = positionFromFen(fen);

      const whiteBishops = [...pos.board.bishop.intersect(pos.board.white)];
      expect(whiteBishops).toHaveLength(2);
      const whiteColors = whiteBishops.map((sq) => (squareFile(sq) + squareRank(sq)) % 2).sort();
      expect(whiteColors).toEqual([0, 1]);

      const blackBishops = [...pos.board.bishop.intersect(pos.board.black)];
      expect(blackBishops).toHaveLength(1);
      const blackColor = (squareFile(blackBishops[0]) + squareRank(blackBishops[0])) % 2;
      expect(blackColor).toBe(1); // light square
    }
  });

  it('never places pawns on rank 1 or rank 8', () => {
    const selection: PieceSelection = {
      white: { ...emptySide(), p: 3 },
      black: { ...emptySide(), p: 2 },
    };

    for (let i = 0; i < 25; i++) {
      const fen = generateRandomPosition(selection);
      const pos = positionFromFen(fen);
      for (const sq of pos.board.pawn) {
        const rank = squareRank(sq);
        expect(rank).toBeGreaterThanOrEqual(1);
        expect(rank).toBeLessThanOrEqual(6);
      }
    }
  });

  it('rejects selections with more than 7 pieces', () => {
    const selection: PieceSelection = {
      white: { ...emptySide(), q: 2, r: 2 },
      black: { ...emptySide(), q: 2 },
    };
    expect(() => generateRandomPosition(selection)).toThrow(/7-piece/);
  });
});
