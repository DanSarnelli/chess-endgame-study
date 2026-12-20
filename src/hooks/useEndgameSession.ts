import { useCallback, useEffect, useRef, useState } from 'react';
import type { Key } from 'chessground/types';
import { applyUciMove, getDests, getTurn, isPositionInCheck, isPositionTerminal } from '../chess/boardHelpers';
import { gradeMove } from '../chess/evaluator';
import { generateRandomPosition } from '../chess/generator';
import { DEFAULT_SELECTION } from '../chess/presets';
import {
  fetchTablebase,
  TablebaseApiError,
  TablebaseRateLimitError,
} from '../services/tablebaseApi';
import type {
  GradingMode,
  MoveGradeResult,
  PieceSelection,
  TablebaseResponse,
} from '../types/tablebase';

export type SessionPhase = 'idle' | 'loading' | 'player-turn' | 'opponent-thinking' | 'game-over' | 'error';

export interface FeedbackState {
  kind: 'info' | 'correct' | 'wrong' | 'game-over' | 'error';
  message: string;
}

const OPPONENT_DELAY_MS = 380;

export function useEndgameSession() {
  const [selection, setSelection] = useState<PieceSelection>(DEFAULT_SELECTION);
  const [mode, setMode] = useState<GradingMode>('strict');
  const [fen, setFen] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<[Key, Key] | undefined>(undefined);
  const [tablebase, setTablebase] = useState<TablebaseResponse | null>(null);
  const [phase, setPhase] = useState<SessionPhase>('idle');
  const [feedback, setFeedback] = useState<FeedbackState>({
    kind: 'info',
    message: 'Select pieces and click "Generate Random Position" to begin.',
  });
  const [lastWrongUci, setLastWrongUci] = useState<string | null>(null);
  const [wrongArrow, setWrongArrow] = useState<{ orig: Key; dest: Key } | null>(null);
  const [evalTableOpen, setEvalTableOpen] = useState<boolean>(false);
  const [boardResetNonce, setBoardResetNonce] = useState<number>(0);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [rateLimitedUntil, setRateLimitedUntil] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const replyTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const modeRef = useRef<GradingMode>(mode);
  const tablebaseRef = useRef<TablebaseResponse | null>(tablebase);
  const fenRef = useRef<string | null>(fen);
  const phaseRef = useRef<SessionPhase>(phase);

  modeRef.current = mode;
  tablebaseRef.current = tablebase;
  fenRef.current = fen;
  phaseRef.current = phase;

  const cancelPending = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelPending();
    };
  }, [cancelPending]);

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (err instanceof TablebaseRateLimitError) {
      setRateLimitedUntil(Date.now() + err.retryAfterMs);
      setPhase('error');
      setFeedback({ kind: 'error', message: err.message });
      return;
    }
    const message =
      err instanceof TablebaseApiError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Unexpected error while loading position.';
    setPhase('error');
    setFeedback({ kind: 'error', message });
  }, []);

  const loadPositionData = useCallback(
    async (targetFen: string, initialMessage?: string) => {
      cancelPending();
      const controller = new AbortController();
      abortRef.current = controller;

      setPhase('loading');
      try {
        const data = await fetchTablebase(targetFen, controller.signal);
        if (!mountedRef.current || controller.signal.aborted) return;

        setRateLimitedUntil(null);
        setTablebase(data);

        const terminal = isPositionTerminal(targetFen);
        if (terminal.isEnd) {
          setPhase('game-over');
          const msg =
            terminal.reason === 'checkmate'
              ? terminal.winner === 'white'
                ? 'Checkmate! You won!'
                : 'Checkmate — Black won.'
              : terminal.reason === 'stalemate'
                ? 'Draw by stalemate.'
                : 'Draw by insufficient material.';
          setFeedback({ kind: 'game-over', message: msg });
          return;
        }

        setPhase('player-turn');
        if (initialMessage) {
          setFeedback({ kind: 'info', message: initialMessage });
        }
      } catch (err) {
        if (!mountedRef.current || controller.signal.aborted) return;
        handleApiError(err);
      }
    },
    [cancelPending, handleApiError],
  );

  const generateNewPosition = useCallback(
    async (customSelection?: PieceSelection) => {
      const activeSelection = customSelection ?? selection;
      cancelPending();

      let newFen: string;
      try {
        newFen = generateRandomPosition(activeSelection, { turn: 'white' });
      } catch (err) {
        setPhase('error');
        setFeedback({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Failed to generate a legal position.',
        });
        return;
      }

      setFen(newFen);
      setLastMove(undefined);
      setTablebase(null);
      setLastWrongUci(null);
      setWrongArrow(null);
      setEvalTableOpen(false);
      setMoveHistory([]);
      setBoardResetNonce((n) => n + 1);
      setFeedback({ kind: 'info', message: 'Loading tablebase evaluation…' });

      await loadPositionData(newFen, 'Your turn (White). Play the best move!');
    },
    [selection, cancelPending, loadPositionData],
  );

  // Auto-generate an initial KQvK position on first mount.
  // Reusing initialFenRef ensures React StrictMode remounts keep the same position
  // and re-issue the tablebase request that was aborted during simulated unmount.
  const initialFenRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialFenRef.current) {
      try {
        initialFenRef.current = generateRandomPosition(DEFAULT_SELECTION, { turn: 'white' });
      } catch (err) {
        setPhase('error');
        setFeedback({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Failed to generate a legal position.',
        });
        return;
      }
    }
    const startFen = initialFenRef.current;
    setFen(startFen);
    setLastMove(undefined);
    setTablebase(null);
    setLastWrongUci(null);
    setWrongArrow(null);
    setEvalTableOpen(false);
    setMoveHistory([]);
    setFeedback({ kind: 'info', message: 'Loading tablebase evaluation…' });
    void loadPositionData(startFen, 'Your turn (White). Play the best move!');

    return () => {
      cancelPending();
    };
  }, [loadPositionData, cancelPending]);

  const scheduleOpponentReply = useCallback(
    (afterPlayerFen: string, grade: MoveGradeResult) => {
      cancelPending();
      const controller = new AbortController();
      abortRef.current = controller;
      setPhase('opponent-thinking');

      const fetchAndReply = async () => {
        try {
          const oppData = await fetchTablebase(afterPlayerFen, controller.signal);
          if (!mountedRef.current || controller.signal.aborted) return;

          if (oppData.moves.length === 0) {
            setTablebase(oppData);
            setPhase('game-over');
            setFeedback({ kind: 'game-over', message: 'Game over!' });
            return;
          }

          const bestReply = oppData.moves[0];
          replyTimerRef.current = window.setTimeout(() => {
            if (!mountedRef.current || controller.signal.aborted) return;

            const applied = applyUciMove(afterPlayerFen, bestReply.uci);
            if (!applied) {
              setPhase('error');
              setFeedback({ kind: 'error', message: 'Failed to apply Black’s reply move.' });
              return;
            }

            setFen(applied.fen);
            setLastMove([applied.from, applied.to]);
            setMoveHistory((h) => [...h, bestReply.san]);
            setLastWrongUci(null);
            setWrongArrow(null);

            const terminal = isPositionTerminal(applied.fen);
            if (terminal.isEnd) {
              setTablebase(null);
              setPhase('game-over');
              const msg =
                terminal.reason === 'checkmate'
                  ? 'Checkmate — Black won.'
                  : terminal.reason === 'stalemate'
                    ? `Black played ${bestReply.san} — draw by stalemate.`
                    : `Black played ${bestReply.san} — draw by insufficient material.`;
              setFeedback({ kind: 'game-over', message: msg });
              return;
            }

            void loadPositionData(
              applied.fen,
              `${grade.reason} Black replied ${bestReply.san}. Your turn.`,
            );
          }, OPPONENT_DELAY_MS);
        } catch (err) {
          if (!mountedRef.current || controller.signal.aborted) return;
          handleApiError(err);
        }
      };

      void fetchAndReply();
    },
    [cancelPending, handleApiError, loadPositionData],
  );

  const attemptMove = useCallback(
    (uci: string) => {
      const currentFen = fenRef.current;
      const currentTb = tablebaseRef.current;
      if (!currentFen || !currentTb || phaseRef.current !== 'player-turn') {
        setBoardResetNonce((n) => n + 1);
        return;
      }

      const grade = gradeMove(currentTb, uci, modeRef.current);
      if (!grade) {
        setBoardResetNonce((n) => n + 1);
        return;
      }

      if (!grade.accepted) {
        const orig = uci.slice(0, 2) as Key;
        const dest = uci.slice(2, 4) as Key;
        setLastWrongUci(uci);
        setWrongArrow({ orig, dest });
        setBoardResetNonce((n) => n + 1);
        setFeedback({ kind: 'wrong', message: grade.reason });

        window.setTimeout(() => {
          setWrongArrow((prev) => (prev && prev.orig === orig && prev.dest === dest ? null : prev));
        }, 1400);
        return;
      }

      const applied = applyUciMove(currentFen, uci);
      if (!applied) {
        setBoardResetNonce((n) => n + 1);
        return;
      }

      setWrongArrow(null);
      setLastWrongUci(null);
      setFen(applied.fen);
      setLastMove([applied.from, applied.to]);
      setMoveHistory((h) => [...h, grade.playedMove.san]);
      setFeedback({ kind: 'correct', message: grade.reason });

      const terminal = isPositionTerminal(applied.fen);
      if (terminal.isEnd) {
        setTablebase(null);
        setPhase('game-over');
        const msg =
          terminal.reason === 'checkmate'
            ? `Checkmate! ${grade.playedMove.san} — you won!`
            : terminal.reason === 'stalemate'
              ? `${grade.playedMove.san} — draw by stalemate.`
              : `${grade.playedMove.san} — draw by insufficient material.`;
        setFeedback({ kind: 'game-over', message: msg });
        return;
      }

      scheduleOpponentReply(applied.fen, grade);
    },
    [scheduleOpponentReply],
  );

  const retryLoad = useCallback(() => {
    if (fenRef.current) {
      void loadPositionData(fenRef.current, 'Your turn (White). Play the best move!');
    } else {
      void generateNewPosition();
    }
  }, [generateNewPosition, loadPositionData]);

  const resetBoard = useCallback(() => {
    setBoardResetNonce((n) => n + 1);
  }, []);

  const swapColors = useCallback(() => {
    setSelection((prev) => ({
      white: { ...prev.black },
      black: { ...prev.white },
    }));
  }, []);

  const dests = fen && phase === 'player-turn' ? getDests(fen) : new Map();
  const inCheck = fen ? isPositionInCheck(fen) : false;
  const turn = fen ? getTurn(fen) : 'white';

  return {
    selection,
    setSelection,
    swapColors,
    mode,
    setMode,
    fen,
    lastMove,
    inCheck,
    turn,
    dests,
    tablebase,
    phase,
    feedback,
    lastWrongUci,
    wrongArrow,
    evalTableOpen,
    setEvalTableOpen,
    boardResetNonce,
    moveHistory,
    rateLimitedUntil,
    generateNewPosition,
    attemptMove,
    retryLoad,
    resetBoard,
  };
}
