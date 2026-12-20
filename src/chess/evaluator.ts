import type {
  EvaluationMetric,
  GradingMode,
  MoveGradeResult,
  OutcomeBucket,
  TablebaseCategory,
  TablebaseMove,
  TablebaseResponse,
} from '../types/tablebase';

/**
 * Maps Lichess tablebase categories to WDL buckets under standard OTB 50-move rules:
 * - win / maybe-win / syzygy-win => win
 * - cursed-win / draw / blessed-loss => draw
 * - loss / maybe-loss / syzygy-loss => loss
 */
export function bucketFromCategory(category: TablebaseCategory): OutcomeBucket {
  switch (category) {
    case 'win':
    case 'maybe-win':
    case 'syzygy-win':
      return 'win';
    case 'loss':
    case 'maybe-loss':
    case 'syzygy-loss':
      return 'loss';
    case 'cursed-win':
    case 'blessed-loss':
    case 'draw':
    case 'unknown':
    default:
      return 'draw';
  }
}

/**
 * Inverts a category from the opponent's perspective (as returned inside `moves[]`)
 * back to the side-to-move's perspective.
 */
export function invertCategory(category: TablebaseCategory): TablebaseCategory {
  switch (category) {
    case 'win':
      return 'loss';
    case 'loss':
      return 'win';
    case 'maybe-win':
      return 'maybe-loss';
    case 'maybe-loss':
      return 'maybe-win';
    case 'syzygy-win':
      return 'syzygy-loss';
    case 'syzygy-loss':
      return 'syzygy-win';
    case 'cursed-win':
      return 'blessed-loss';
    case 'blessed-loss':
      return 'cursed-win';
    case 'draw':
    case 'unknown':
    default:
      return category;
  }
}

/**
 * Category of a candidate move from the moving player's perspective.
 */
export function playerCategoryForMove(move: TablebaseMove): TablebaseCategory {
  if (move.checkmate) return 'win';
  if (move.stalemate || move.insufficient_material) return 'draw';
  return invertCategory(move.category);
}

/**
 * WDL outcome bucket of a candidate move from the moving player's perspective.
 */
export function playerOutcomeForMove(move: TablebaseMove): OutcomeBucket {
  if (move.checkmate) return 'win';
  if (move.stalemate || move.insufficient_material) return 'draw';
  return bucketFromCategory(invertCategory(move.category));
}

export function effectiveDtz(move: Pick<TablebaseMove, 'precise_dtz' | 'dtz'>): number | null {
  return move.precise_dtz ?? move.dtz ?? null;
}

/**
 * Converts opponent-perspective DTM (plies) into full-move "mate in N" for the moving side.
 * E.g. checkmate => 1, opponent dtm = -2 => mate in 2, opponent dtm = 4 => mated in 2.
 */
export function formatMoveDtm(move: TablebaseMove): string {
  if (move.checkmate) return 'M1';
  if (move.dtm === null) return '—';
  // Opponent dtm is negative when the moving player is winning.
  const absPlies = Math.abs(move.dtm);
  const fullMoves = Math.ceil((absPlies + 1) / 2);
  if (move.dtm < 0) {
    return `M${fullMoves}`;
  }
  if (move.dtm > 0) {
    return `-M${fullMoves}`;
  }
  return 'M1';
}

/**
 * Formats root-position DTM (already from the side-to-move's perspective).
 */
export function formatRootDtm(dtm: number | null, checkmate: boolean): string {
  if (checkmate) return 'Checkmate';
  if (dtm === null) return '—';
  const fullMoves = Math.ceil(Math.abs(dtm) / 2);
  if (dtm > 0) return `M${fullMoves}`;
  if (dtm < 0) return `-M${fullMoves}`;
  return 'Checkmate';
}

export function formatMoveDtz(move: TablebaseMove): string {
  if (move.checkmate) return '0';
  const val = effectiveDtz(move);
  if (val === null) return '—';
  // Negate so positive means winning/progress for the moving player, negative means losing.
  if (val === 0) return '0';
  return String(-val);
}

export function formatCategoryLabel(category: TablebaseCategory): string {
  switch (category) {
    case 'win':
    case 'maybe-win':
    case 'syzygy-win':
      return 'Win';
    case 'cursed-win':
      return 'Cursed Win';
    case 'draw':
      return 'Draw';
    case 'blessed-loss':
      return 'Blessed Loss';
    case 'loss':
    case 'maybe-loss':
    case 'syzygy-loss':
      return 'Loss';
    case 'unknown':
    default:
      return 'Unknown';
  }
}

export interface OptimalMoveSet {
  ucis: Set<string>;
  metric: EvaluationMetric;
  bestDtm: number | null;
  bestDtz: number | null;
}

/**
 * Computes the set of strictly optimal legal moves for the current position.
 */
export function getOptimalMoves(response: TablebaseResponse): OptimalMoveSet {
  const rootOutcome = bucketFromCategory(response.category);
  const ucis = new Set<string>();

  if (response.moves.length === 0) {
    return { ucis, metric: 'wdl', bestDtm: null, bestDtz: null };
  }

  if (rootOutcome === 'draw') {
    for (const m of response.moves) {
      if (playerOutcomeForMove(m) === 'draw') {
        ucis.add(m.uci);
      }
    }
    return { ucis, metric: 'wdl', bestDtm: null, bestDtz: null };
  }

  if (rootOutcome === 'win') {
    const winningMoves = response.moves.filter((m) => playerOutcomeForMove(m) === 'win');
    if (winningMoves.length === 0) {
      return { ucis, metric: 'wdl', bestDtm: null, bestDtz: null };
    }

    const matesInOne = winningMoves.filter((m) => m.checkmate);
    if (matesInOne.length > 0) {
      for (const m of matesInOne) ucis.add(m.uci);
      return { ucis, metric: 'dtm', bestDtm: 0, bestDtz: 0 };
    }

    const allHaveDtm = winningMoves.every((m) => m.dtm !== null && m.dtm < 0);
    if (allHaveDtm) {
      // Opponent dtm is negative; closest to 0 (maximum value) is the fastest checkmate.
      const bestDtm = Math.max(...winningMoves.map((m) => m.dtm as number));
      for (const m of winningMoves) {
        if (m.dtm === bestDtm) ucis.add(m.uci);
      }
      return { ucis, metric: 'dtm', bestDtm, bestDtz: null };
    }

    const allHaveDtz = winningMoves.every((m) => effectiveDtz(m) !== null);
    if (allHaveDtz) {
      // Lichess sorts moves best-to-worst. Prefer matching zeroing flag of the top winning move
      // and matching the fastest (closest to 0 negative) DTZ.
      const zeroingWins = winningMoves.filter((m) => m.zeroing);
      const pool = zeroingWins.length > 0 ? zeroingWins : winningMoves;
      const bestDtz = Math.max(...pool.map((m) => effectiveDtz(m) as number));
      for (const m of pool) {
        if (effectiveDtz(m) === bestDtz) ucis.add(m.uci);
      }
      return { ucis, metric: 'dtz', bestDtm: null, bestDtz };
    }

    for (const m of winningMoves) ucis.add(m.uci);
    return { ucis, metric: 'wdl', bestDtm: null, bestDtz: null };
  }

  // rootOutcome === 'loss': in strict mode, maximize resistance.
  const allHaveDtm = response.moves.every((m) => m.dtm !== null && m.dtm > 0);
  if (allHaveDtm) {
    // Opponent dtm is positive; larger value means longer mate.
    const bestDtm = Math.max(...response.moves.map((m) => m.dtm as number));
    for (const m of response.moves) {
      if (m.dtm === bestDtm) ucis.add(m.uci);
    }
    return { ucis, metric: 'dtm', bestDtm, bestDtz: null };
  }

  const allHaveDtz = response.moves.every((m) => effectiveDtz(m) !== null);
  if (allHaveDtz) {
    const nonZeroing = response.moves.filter((m) => !m.zeroing);
    const pool = nonZeroing.length > 0 ? nonZeroing : response.moves;
    const bestDtz = Math.max(...pool.map((m) => effectiveDtz(m) as number));
    for (const m of pool) {
      if (effectiveDtz(m) === bestDtz) ucis.add(m.uci);
    }
    return { ucis, metric: 'dtz', bestDtm: null, bestDtz };
  }

  for (const m of response.moves) ucis.add(m.uci);
  return { ucis, metric: 'wdl', bestDtm: null, bestDtz: null };
}

function outcomeNoun(outcome: OutcomeBucket): string {
  return outcome === 'win' ? 'win' : outcome === 'draw' ? 'draw' : 'loss';
}

function formatPliesAsMate(opponentDtm: number): string {
  const fullMoves = Math.ceil((Math.abs(opponentDtm) + 1) / 2);
  return `mate in ${fullMoves}`;
}

export function gradeMove(
  response: TablebaseResponse,
  uci: string,
  mode: GradingMode,
): MoveGradeResult | null {
  const playedMove = response.moves.find((m) => m.uci === uci);
  if (!playedMove) return null;

  const rootOutcome = bucketFromCategory(response.category);
  const playedOutcome = playerOutcomeForMove(playedMove);
  const optimal = getOptimalMoves(response);
  const isOptimal = optimal.ucis.has(uci);

  if (mode === 'lenient') {
    if (rootOutcome === 'win') {
      const accepted = playedOutcome === 'win';
      return {
        accepted,
        reason: accepted
          ? isOptimal
            ? `Correct! ${playedMove.san} is also optimal.`
            : `Accepted! ${playedMove.san} keeps the win.`
          : `Wrong move — ${playedMove.san} gives up the win for a ${outcomeNoun(playedOutcome)}.`,
        playedMove,
        playedOutcome,
        rootOutcome,
        metric: optimal.metric,
        isOptimal,
      };
    }

    if (rootOutcome === 'draw') {
      const accepted = playedOutcome === 'draw';
      return {
        accepted,
        reason: accepted
          ? `Correct! ${playedMove.san} holds the draw.`
          : `Wrong move — ${playedMove.san} blunders into a loss.`,
        playedMove,
        playedOutcome,
        rootOutcome,
        metric: optimal.metric,
        isOptimal,
      };
    }

    // Already losing: lenient mode accepts any legal move.
    return {
      accepted: true,
      reason: isOptimal
        ? `Accepted! ${playedMove.san} puts up the best resistance.`
        : `Accepted in lenient mode (${playedMove.san}).`,
      playedMove,
      playedOutcome,
      rootOutcome,
      metric: optimal.metric,
      isOptimal,
    };
  }

  // Strict mode
  if (isOptimal) {
    let reason = `Optimal move! ${playedMove.san}.`;
    if (playedMove.checkmate) {
      reason = `Checkmate! ${playedMove.san}`;
    } else if (rootOutcome === 'draw') {
      reason = `Correct! ${playedMove.san} holds the draw.`;
    } else if (rootOutcome === 'win' && optimal.metric === 'dtm' && playedMove.dtm !== null) {
      reason = `Optimal! ${playedMove.san} keeps the fastest ${formatPliesAsMate(playedMove.dtm)}.`;
    } else if (rootOutcome === 'win' && optimal.metric === 'dtz') {
      reason = `Optimal! ${playedMove.san} matches the best Syzygy DTZ.`;
    } else if (rootOutcome === 'loss') {
      reason = `Best defense! ${playedMove.san} offers maximum resistance.`;
    }
    return {
      accepted: true,
      reason,
      playedMove,
      playedOutcome,
      rootOutcome,
      metric: optimal.metric,
      isOptimal: true,
    };
  }

  // Strict mode rejection message
  let reason = `Wrong move — ${playedMove.san} is not optimal.`;
  if (rootOutcome === 'win' && playedOutcome !== 'win') {
    reason = `Wrong move — ${playedMove.san} throws away the win for a ${outcomeNoun(playedOutcome)}.`;
  } else if (rootOutcome === 'draw' && playedOutcome === 'loss') {
    reason = `Wrong move — ${playedMove.san} blunders the draw into a loss.`;
  } else if (rootOutcome === 'win' && optimal.metric === 'dtm' && optimal.bestDtm !== null) {
    const playedLabel = playedMove.dtm !== null ? formatPliesAsMate(playedMove.dtm) : 'slower';
    const bestLabel = optimal.bestDtm === 0 ? 'mate in 1' : formatPliesAsMate(optimal.bestDtm);
    reason = `Not optimal — ${playedMove.san} leads to ${playedLabel}, but ${bestLabel} is available.`;
  } else if (rootOutcome === 'win' && optimal.metric === 'dtz' && optimal.bestDtz !== null) {
    reason = `Not optimal — ${playedMove.san} is still winning, but a faster DTZ move is available.`;
  } else if (rootOutcome === 'loss' && optimal.metric === 'dtm' && optimal.bestDtm !== null) {
    const playedLabel = playedMove.dtm !== null ? formatPliesAsMate(playedMove.dtm) : 'shorter resistance';
    const bestLabel = formatPliesAsMate(optimal.bestDtm);
    reason = `Not optimal — ${playedMove.san} allows ${playedLabel}, but you can hold until ${bestLabel}.`;
  } else if (rootOutcome === 'loss' && optimal.metric === 'dtz') {
    reason = `Not optimal — a move with longer DTZ resistance is available.`;
  }

  return {
    accepted: false,
    reason,
    playedMove,
    playedOutcome,
    rootOutcome,
    metric: optimal.metric,
    isOptimal: false,
  };
}
