import { formatCategoryLabel, formatRootDtm } from '../chess/evaluator';
import type { FeedbackState, SessionPhase } from '../hooks/useEndgameSession';
import type { TablebaseResponse } from '../types/tablebase';

interface StatusFeedbackProps {
  feedback: FeedbackState;
  phase: SessionPhase;
  tablebase: TablebaseResponse | null;
  moveHistory: string[];
  onRetry: () => void;
}

export function StatusFeedback({
  feedback,
  phase,
  tablebase,
  moveHistory,
  onRetry,
}: StatusFeedbackProps) {
  const category = tablebase?.category;
  const dtmLabel = tablebase ? formatRootDtm(tablebase.dtm, tablebase.checkmate) : null;

  return (
    <div className="status-stack">
      <div className={`feedback-banner feedback-banner--${feedback.kind}`} role="status" aria-live="polite">
        <div className="feedback-main">
          <span className="feedback-text">{feedback.message}</span>
          {phase === 'error' && (
            <button type="button" className="btn-retry" onClick={onRetry}>
              Retry
            </button>
          )}
        </div>

        {category && phase !== 'game-over' && (
          <div className="position-summary">
            <span className={`outcome-pill outcome-pill--${category}`}>
              {formatCategoryLabel(category)}
            </span>
            {dtmLabel && dtmLabel !== '—' && <span className="metric-chip">{dtmLabel}</span>}
            {dtmLabel === '—' && tablebase?.dtz !== null && tablebase?.dtz !== undefined && (
              <span className="metric-chip">DTZ {tablebase.dtz}</span>
            )}
          </div>
        )}
      </div>

      {moveHistory.length > 0 && (
        <div className="move-history">
          <span className="move-history-label">Moves:</span>
          <span className="move-history-list">
            {moveHistory.reduce<string[]>((pairs, san, idx) => {
              if (idx % 2 === 0) {
                pairs.push(`${Math.floor(idx / 2) + 1}. ${san}`);
              } else {
                pairs[pairs.length - 1] += ` ${san}`;
              }
              return pairs;
            }, []).join('  ')}
          </span>
        </div>
      )}
    </div>
  );
}
