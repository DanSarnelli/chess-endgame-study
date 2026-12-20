import type { PieceSelection, SidePieces } from '../types/tablebase';

export const MAX_TOTAL_PIECES = 7;

export function emptySide(): SidePieces {
  return { q: 0, r: 0, bLight: 0, bDark: 0, n: 0, p: 0 };
}

export function countSidePieces(side: SidePieces): number {
  return side.q + side.r + side.bLight + side.bDark + side.n + side.p;
}

export function countTotalPieces(selection: PieceSelection): number {
  // Both White and Black always have exactly 1 king each.
  return 2 + countSidePieces(selection.white) + countSidePieces(selection.black);
}

export interface EndgamePreset {
  id: string;
  label: string;
  selection: PieceSelection;
}

export const ENDGAME_PRESETS: EndgamePreset[] = [
  {
    id: 'kqvK',
    label: 'KQvK',
    selection: {
      white: { ...emptySide(), q: 1 },
      black: emptySide(),
    },
  },
  {
    id: 'krvK',
    label: 'KRvK',
    selection: {
      white: { ...emptySide(), r: 1 },
      black: emptySide(),
    },
  },
  {
    id: 'kpvK',
    label: 'KPvK',
    selection: {
      white: { ...emptySide(), p: 1 },
      black: emptySide(),
    },
  },
  {
    id: 'kbnvK',
    label: 'KBNvK',
    selection: {
      white: { ...emptySide(), bLight: 1, n: 1 },
      black: emptySide(),
    },
  },
  {
    id: 'krpvKR',
    label: 'KRPvKR',
    selection: {
      white: { ...emptySide(), r: 1, p: 1 },
      black: { ...emptySide(), r: 1 },
    },
  },
  {
    id: 'kqvKR',
    label: 'KQvKR',
    selection: {
      white: { ...emptySide(), q: 1 },
      black: { ...emptySide(), r: 1 },
    },
  },
];

export const DEFAULT_SELECTION: PieceSelection = ENDGAME_PRESETS[0].selection;
