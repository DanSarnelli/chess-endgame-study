export type TablebaseCategory =
  | 'win'
  | 'maybe-win'
  | 'syzygy-win'
  | 'cursed-win'
  | 'draw'
  | 'blessed-loss'
  | 'maybe-loss'
  | 'syzygy-loss'
  | 'loss'
  | 'unknown';

export interface TablebaseMove {
  uci: string;
  san: string;
  dtz: number | null;
  precise_dtz: number | null;
  dtc: number | null;
  dtm: number | null;
  dtw: number | null;
  zeroing: boolean;
  checkmate: boolean;
  stalemate: boolean;
  variant_win: boolean;
  variant_loss: boolean;
  insufficient_material: boolean;
  category: TablebaseCategory;
}

export interface TablebaseResponse {
  dtz: number | null;
  precise_dtz: number | null;
  dtc: number | null;
  dtm: number | null;
  dtw: number | null;
  checkmate: boolean;
  stalemate: boolean;
  variant_win: boolean;
  variant_loss: boolean;
  insufficient_material: boolean;
  category: TablebaseCategory;
  moves: TablebaseMove[];
}

export type GradingMode = 'strict' | 'lenient';

export type OutcomeBucket = 'win' | 'draw' | 'loss';

export type EvaluationMetric = 'dtm' | 'dtz' | 'wdl';

export interface SidePieces {
  q: number;
  r: number;
  bLight: number;
  bDark: number;
  n: number;
  p: number;
}

export interface PieceSelection {
  white: SidePieces;
  black: SidePieces;
}

export interface MoveGradeResult {
  accepted: boolean;
  reason: string;
  playedMove: TablebaseMove;
  playedOutcome: OutcomeBucket;
  rootOutcome: OutcomeBucket;
  metric: EvaluationMetric;
  isOptimal: boolean;
}
