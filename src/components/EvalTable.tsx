import {
  formatCategoryLabel,
  formatMoveDtm,
  formatMoveDtz,
  getOptimalMoves,
  playerCategoryForMove,
} from '../chess/evaluator';
import type { TablebaseResponse } from '../types/tablebase';

interface EvalTableProps {
  tablebase: TablebaseResponse | null;
  open: boolean;
  onToggle: () => void;
  interactive: boolean;
  lastWrongUci: string | null;
  onMoveClick: (uci: string) => void;
}

export function EvalTable({
  tablebase,
  open,
  onToggle,
  interactive,
  lastWrongUci,
  onMoveClick,
}: EvalTableProps) {
  const moveCount = tablebase?.moves.length ?? 0;
  const optimal = tablebase ? getOptimalMoves(tablebase) : null;

  return (
    <section className="card eval-card">
      <button
        type="button"
        className="eval-toggle"
        onClick={onToggle}
        aria-expanded={open}
        disabled={!tablebase || moveCount === 0}
      >
        <span>
          {open ? 'Hide' : 'Show'} Tablebase Moves
          {tablebase ? ` (${moveCount})` : ''}
        </span>
        <span className="eval-chevron" aria-hidden="true">
          {open ? '▾' : '▸'}
        </span>
      </button>

      {open && tablebase && moveCount > 0 && (
        <div className="eval-body">
          <div className="eval-note">
            Click any row to play that move.
            {optimal?.metric === 'dtz' && ' (DTM unavailable — ranked by Syzygy DTZ.)'}
          </div>
          <div className="eval-scroll">
            <table className="eval-table">
              <thead>
                <tr>
                  <th>Move</th>
                  <th>Outcome</th>
                  <th className="num">DTM</th>
                  <th className="num">DTZ</th>
                </tr>
              </thead>
              <tbody>
                {tablebase.moves.map((move) => {
                  const category = playerCategoryForMove(move);
                  const isOptimal = optimal?.ucis.has(move.uci) ?? false;
                  const isLastWrong = lastWrongUci === move.uci;
                  return (
                    <tr
                      key={move.uci}
                      className={[
                        interactive ? 'eval-row--clickable' : '',
                        isOptimal ? 'eval-row--optimal' : '',
                        isLastWrong ? 'eval-row--wrong' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        if (interactive) onMoveClick(move.uci);
                      }}
                    >
                      <td className="eval-san">
                        <span>{move.san}</span>
                        {move.zeroing && (
                          <span className="zeroing-dot" title="Zeroing move (capture or pawn push)">
                            •
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`outcome-pill outcome-pill--${category}`}>
                          {formatCategoryLabel(category)}
                        </span>
                      </td>
                      <td className="num">{formatMoveDtm(move)}</td>
                      <td className="num">{formatMoveDtz(move)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
