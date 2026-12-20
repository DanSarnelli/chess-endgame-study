import { Board } from 'chessops/board';
import { Chess } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import { defaultSetup } from 'chessops/setup';
import { SquareSet } from 'chessops/squareSet';
import type { Color, Piece, Role, Square } from 'chessops/types';
import { squareFile, squareRank } from 'chessops/util';
import type { PieceSelection, SidePieces } from '../types/tablebase';
import { countTotalPieces, MAX_TOTAL_PIECES } from './presets';

const ALL_SQUARES: Square[] = Array.from({ length: 64 }, (_, i) => i as Square);
const LIGHT_SQUARES: Square[] = ALL_SQUARES.filter(
  (sq) => (squareFile(sq) + squareRank(sq)) % 2 === 1,
);
const DARK_SQUARES: Square[] = ALL_SQUARES.filter(
  (sq) => (squareFile(sq) + squareRank(sq)) % 2 === 0,
);
const PAWN_SQUARES: Square[] = ALL_SQUARES.filter((sq) => {
  const rank = squareRank(sq);
  return rank >= 1 && rank <= 6;
});

function pickRandomSquare(pool: Square[], used: Set<Square>): Square | null {
  const available = pool.filter((sq) => !used.has(sq));
  if (available.length === 0) return null;
  const idx = Math.floor(Math.random() * available.length);
  return available[idx];
}

function kingsAreAdjacent(a: Square, b: Square): boolean {
  const df = Math.abs(squareFile(a) - squareFile(b));
  const dr = Math.abs(squareRank(a) - squareRank(b));
  return df <= 1 && dr <= 1;
}

interface PlacementRequest {
  piece: Piece;
  pool: Square[];
}

function buildRequestsForSide(side: SidePieces, color: Color): PlacementRequest[] {
  const requests: PlacementRequest[] = [];
  const push = (role: Role, count: number, pool: Square[]) => {
    for (let i = 0; i < count; i++) {
      requests.push({ piece: { color, role }, pool });
    }
  };

  // Place most-constrained pieces first (bishops by color, then pawns, then sliders/knights).
  push('bishop', side.bLight, LIGHT_SQUARES);
  push('bishop', side.bDark, DARK_SQUARES);
  push('pawn', side.p, PAWN_SQUARES);
  push('queen', side.q, ALL_SQUARES);
  push('rook', side.r, ALL_SQUARES);
  push('knight', side.n, ALL_SQUARES);

  return requests;
}

export interface GenerateOptions {
  maxAttempts?: number;
  turn?: Color;
}

/**
 * Generates a random legal, non-terminal (not checkmate/stalemate) FEN matching the
 * user's selected pieces and bishop square-color constraints.
 */
export function generateRandomPosition(
  selection: PieceSelection,
  options: GenerateOptions = {},
): string {
  const total = countTotalPieces(selection);
  if (total > MAX_TOTAL_PIECES) {
    throw new Error(`Total piece count (${total}) exceeds the ${MAX_TOTAL_PIECES}-piece tablebase limit.`);
  }

  const maxAttempts = options.maxAttempts ?? 2000;
  const turn: Color = options.turn ?? 'white';

  const nonKingRequests: PlacementRequest[] = [
    ...buildRequestsForSide(selection.white, 'white'),
    ...buildRequestsForSide(selection.black, 'black'),
  ];

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const used = new Set<Square>();
    const board = Board.empty();

    // Place White king and Black king non-adjacently.
    const whiteKingSq = pickRandomSquare(ALL_SQUARES, used);
    if (whiteKingSq === null) continue;
    used.add(whiteKingSq);

    const blackKingPool = ALL_SQUARES.filter((sq) => !kingsAreAdjacent(sq, whiteKingSq));
    const blackKingSq = pickRandomSquare(blackKingPool, used);
    if (blackKingSq === null) continue;
    used.add(blackKingSq);

    board.set(whiteKingSq, { color: 'white', role: 'king' });
    board.set(blackKingSq, { color: 'black', role: 'king' });

    let failed = false;
    for (const req of nonKingRequests) {
      const sq = pickRandomSquare(req.pool, used);
      if (sq === null) {
        failed = true;
        break;
      }
      used.add(sq);
      board.set(sq, req.piece);
    }
    if (failed) continue;

    const setup = defaultSetup();
    setup.board = board;
    setup.turn = turn;
    setup.castlingRights = SquareSet.empty();
    setup.epSquare = undefined;
    setup.halfmoves = 0;
    setup.fullmoves = 1;

    const result = Chess.fromSetup(setup);
    if (!result.isOk) continue;

    const pos = result.value;
    if (pos.isCheckmate() || pos.isStalemate()) continue;

    return makeFen(pos.toSetup());
  }

  throw new Error('Could not generate a legal position for this piece combination. Please try again.');
}
