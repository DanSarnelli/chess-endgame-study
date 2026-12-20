import { describe, expect, it } from 'vitest';
import {
  formatMoveDtm,
  formatRootDtm,
  getOptimalMoves,
  gradeMove,
  playerCategoryForMove,
  playerOutcomeForMove,
} from './evaluator';
import type { TablebaseMove, TablebaseResponse } from '../types/tablebase';

function makeMove(overrides: Partial<TablebaseMove> = {}): TablebaseMove {
  return {
    uci: 'a1a2',
    san: 'Ka2',
    dtz: null,
    precise_dtz: null,
    dtc: null,
    dtm: null,
    dtw: null,
    zeroing: false,
    checkmate: false,
    stalemate: false,
    variant_win: false,
    variant_loss: false,
    insufficient_material: false,
    category: 'draw',
    ...overrides,
  };
}

function makeResponse(
  overrides: Partial<TablebaseResponse> & { moves: TablebaseMove[] },
): TablebaseResponse {
  return {
    dtz: null,
    precise_dtz: null,
    dtc: null,
    dtm: null,
    dtw: null,
    checkmate: false,
    stalemate: false,
    variant_win: false,
    variant_loss: false,
    insufficient_material: false,
    category: 'win',
    ...overrides,
  };
}

describe('evaluator', () => {
  it('inverts move categories to moving player perspective', () => {
    expect(playerOutcomeForMove(makeMove({ category: 'loss' }))).toBe('win');
    expect(playerOutcomeForMove(makeMove({ category: 'win' }))).toBe('loss');
    expect(playerOutcomeForMove(makeMove({ category: 'draw' }))).toBe('draw');
    expect(playerOutcomeForMove(makeMove({ category: 'cursed-win' }))).toBe('draw');
    expect(playerOutcomeForMove(makeMove({ category: 'blessed-loss' }))).toBe('draw');
    expect(playerOutcomeForMove(makeMove({ checkmate: true, category: 'win' }))).toBe('win');
    expect(playerOutcomeForMove(makeMove({ stalemate: true, category: 'draw' }))).toBe('draw');

    expect(playerCategoryForMove(makeMove({ category: 'blessed-loss' }))).toBe('cursed-win');
    expect(playerCategoryForMove(makeMove({ category: 'cursed-win' }))).toBe('blessed-loss');
  });

  it('formats DTM accurately for root and candidate moves', () => {
    expect(formatRootDtm(9, false)).toBe('M5');
    expect(formatRootDtm(-10, false)).toBe('-M5');
    expect(formatRootDtm(0, true)).toBe('Checkmate');
    expect(formatRootDtm(null, false)).toBe('—');

    expect(formatMoveDtm(makeMove({ checkmate: true }))).toBe('M1');
    expect(formatMoveDtm(makeMove({ dtm: -8 }))).toBe('M5');
    expect(formatMoveDtm(makeMove({ dtm: -16 }))).toBe('M9');
    expect(formatMoveDtm(makeMove({ dtm: 8 }))).toBe('-M5');
    expect(formatMoveDtm(makeMove({ dtm: null }))).toBe('—');
  });

  it('strict mode enforces fastest DTM in winning positions, lenient accepts slower mates', () => {
    const resp = makeResponse({
      category: 'win',
      dtm: 9,
      moves: [
        makeMove({ uci: 'd1d7', san: 'Qd7', category: 'loss', dtm: -8 }),
        makeMove({ uci: 'd1e7', san: 'Qe7', category: 'loss', dtm: -8 }),
        makeMove({ uci: 'd1d2', san: 'Qd2', category: 'loss', dtm: -14 }),
        makeMove({ uci: 'd1a1', san: 'Qa1', category: 'draw', dtm: null }),
      ],
    });

    const optimal = getOptimalMoves(resp);
    expect(optimal.metric).toBe('dtm');
    expect([...optimal.ucis]).toEqual(['d1d7', 'd1e7']);

    expect(gradeMove(resp, 'd1d7', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'd1e7', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'd1d2', 'strict')?.accepted).toBe(false);
    expect(gradeMove(resp, 'd1a1', 'strict')?.accepted).toBe(false);

    expect(gradeMove(resp, 'd1d2', 'lenient')?.accepted).toBe(true);
    expect(gradeMove(resp, 'd1d2', 'lenient')?.isOptimal).toBe(false);
    expect(gradeMove(resp, 'd1a1', 'lenient')?.accepted).toBe(false);
  });

  it('prioritizes immediate checkmate over slower winning moves', () => {
    const resp = makeResponse({
      category: 'win',
      dtm: 1,
      moves: [
        makeMove({ uci: 'b7b8', san: 'Qb8#', category: 'loss', checkmate: true, dtm: 0 }),
        makeMove({ uci: 'b7a7', san: 'Qa7', category: 'loss', dtm: -2 }),
      ],
    });

    expect(gradeMove(resp, 'b7b8', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'b7a7', 'strict')?.accepted).toBe(false);
    expect(gradeMove(resp, 'b7a7', 'lenient')?.accepted).toBe(true);
  });

  it('falls back to DTZ when DTM is null (typical 7-piece Syzygy response)', () => {
    const resp = makeResponse({
      category: 'win',
      dtm: null,
      dtz: 5,
      moves: [
        makeMove({ uci: 'a1b2', san: 'Kb2', category: 'loss', dtm: null, precise_dtz: -4, dtz: -4 }),
        makeMove({ uci: 'a1a2', san: 'Ka2', category: 'loss', dtm: null, precise_dtz: -10, dtz: -10 }),
      ],
    });

    const optimal = getOptimalMoves(resp);
    expect(optimal.metric).toBe('dtz');
    expect([...optimal.ucis]).toEqual(['a1b2']);

    expect(gradeMove(resp, 'a1b2', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'a1a2', 'strict')?.accepted).toBe(false);
    expect(gradeMove(resp, 'a1a2', 'lenient')?.accepted).toBe(true);
  });

  it('accepts any drawing move in draw positions for both strict and lenient mode', () => {
    const resp = makeResponse({
      category: 'draw',
      moves: [
        makeMove({ uci: 'e1f1', san: 'Kf1', category: 'draw' }),
        makeMove({ uci: 'e1d1', san: 'Kd1', category: 'cursed-win' }),
        makeMove({ uci: 'e1e2', san: 'Ke2', category: 'win' }),
      ],
    });

    expect(gradeMove(resp, 'e1f1', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'e1d1', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'e1e2', 'strict')?.accepted).toBe(false);

    expect(gradeMove(resp, 'e1f1', 'lenient')?.accepted).toBe(true);
    expect(gradeMove(resp, 'e1e2', 'lenient')?.accepted).toBe(false);
  });

  it('maximizes resistance in losing positions for strict mode, accepts any in lenient mode', () => {
    const resp = makeResponse({
      category: 'loss',
      dtm: -11,
      moves: [
        makeMove({ uci: 'e1f2', san: 'Kf2', category: 'win', dtm: 10 }),
        makeMove({ uci: 'e1d1', san: 'Kd1', category: 'win', dtm: 4 }),
      ],
    });

    expect(gradeMove(resp, 'e1f2', 'strict')?.accepted).toBe(true);
    expect(gradeMove(resp, 'e1d1', 'strict')?.accepted).toBe(false);
    expect(gradeMove(resp, 'e1d1', 'lenient')?.accepted).toBe(true);
  });
});
