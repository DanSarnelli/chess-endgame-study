import { useState } from 'react';
import type { Key } from 'chessground/types';
import type { Role } from 'chessops/types';
import { buildUci, isPromotionMove } from './chess/boardHelpers';
import { ChessBoard } from './components/ChessBoard';
import { ControlsBar } from './components/ControlsBar';
import { EvalTable } from './components/EvalTable';
import { PieceSelector } from './components/PieceSelector';
import { PromotionModal } from './components/PromotionModal';
import { StatusFeedback } from './components/StatusFeedback';
import { useEndgameSession } from './hooks/useEndgameSession';

interface PendingPromotion {
  orig: Key;
  dest: Key;
}

export default function App() {
  const session = useEndgameSession();
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

  const handleUserMove = (orig: Key, dest: Key) => {
    if (!session.fen || session.phase !== 'player-turn') return;
    if (isPromotionMove(session.fen, orig, dest)) {
      setPendingPromotion({ orig, dest });
      return;
    }
    session.attemptMove(buildUci(orig, dest));
  };

  const handlePromotionSelect = (role: Role) => {
    if (!pendingPromotion) return;
    const uci = buildUci(pendingPromotion.orig, pendingPromotion.dest, role);
    setPendingPromotion(null);
    session.attemptMove(uci);
  };

  const handlePromotionCancel = () => {
    setPendingPromotion(null);
    session.resetBoard();
  };

  const interactive = session.phase === 'player-turn';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Chess Endgame Study</h1>
          <p className="app-subtitle">
            Practice 7-piece tablebase endgames powered by Lichess &amp; Syzygy.
          </p>
        </div>
        <a
          className="header-link"
          href="https://lichess.org/api#tag/Tablebase"
          target="_blank"
          rel="noreferrer"
        >
          Lichess Tablebase API ↗
        </a>
      </header>

      <main className="app-grid">
        <div className="board-column">
          <div className="board-stage">
            {session.fen ? (
              <ChessBoard
                fen={session.fen}
                dests={session.dests}
                lastMove={session.lastMove}
                inCheck={session.inCheck}
                interactive={interactive}
                resetNonce={session.boardResetNonce}
                wrongArrow={session.wrongArrow}
                onUserMove={handleUserMove}
              />
            ) : (
              <div className="board-placeholder">Click “Generate Random Position” to start</div>
            )}

            {pendingPromotion && (
              <PromotionModal
                onSelect={handlePromotionSelect}
                onCancel={handlePromotionCancel}
              />
            )}
          </div>

          <StatusFeedback
            feedback={session.feedback}
            phase={session.phase}
            tablebase={session.tablebase}
            moveHistory={session.moveHistory}
            onRetry={session.retryLoad}
          />
        </div>

        <aside className="side-column">
          <ControlsBar
            mode={session.mode}
            onModeChange={session.setMode}
            onGenerate={() => void session.generateNewPosition()}
            loading={session.phase === 'loading'}
          />

          <PieceSelector
            selection={session.selection}
            onChange={session.setSelection}
            onSwapColors={session.swapColors}
          />

          <EvalTable
            tablebase={session.tablebase}
            open={session.evalTableOpen}
            onToggle={() => session.setEvalTableOpen((o) => !o)}
            interactive={interactive}
            lastWrongUci={session.lastWrongUci}
            onMoveClick={session.attemptMove}
          />
        </aside>
      </main>
    </div>
  );
}
