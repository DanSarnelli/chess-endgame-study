import { useEffect, useRef } from 'react';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Config } from 'chessground/config';
import type { Dests, Key } from 'chessground/types';

interface ChessBoardProps {
  fen: string;
  dests: Dests;
  lastMove?: [Key, Key];
  inCheck: boolean;
  interactive: boolean;
  resetNonce: number;
  wrongArrow: { orig: Key; dest: Key } | null;
  onUserMove: (orig: Key, dest: Key) => void;
}

export function ChessBoard({
  fen,
  dests,
  lastMove,
  inCheck,
  interactive,
  resetNonce,
  wrongArrow,
  onUserMove,
}: ChessBoardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const groundRef = useRef<Api | null>(null);
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;

  useEffect(() => {
    if (!containerRef.current) return;
    const config: Config = {
      fen,
      orientation: 'white',
      turnColor: 'white',
      coordinates: true,
      animation: {
        enabled: true,
        duration: 220,
      },
      highlight: {
        lastMove: true,
        check: true,
      },
      movable: {
        free: false,
        color: interactive ? 'white' : undefined,
        dests: interactive ? dests : new Map(),
        showDests: true,
        events: {
          after: (orig, dest) => {
            onUserMoveRef.current(orig, dest);
          },
        },
      },
      drawable: {
        enabled: true,
        visible: true,
      },
    };

    groundRef.current = Chessground(containerRef.current, config);
    return () => {
      groundRef.current?.destroy();
      groundRef.current = null;
    };
    // Initialize chessground instance once; updates flow through set() below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!groundRef.current) return;
    groundRef.current.set({
      fen,
      lastMove,
      check: inCheck,
      turnColor: interactive ? 'white' : 'black',
      movable: {
        free: false,
        color: interactive ? 'white' : undefined,
        dests: interactive ? dests : new Map(),
        showDests: true,
      },
      drawable: {
        autoShapes: wrongArrow
          ? [{ orig: wrongArrow.orig, dest: wrongArrow.dest, brush: 'red' }]
          : [],
      },
    });
  }, [fen, dests, lastMove, inCheck, interactive, resetNonce, wrongArrow]);

  return (
    <div className={`board-frame ${wrongArrow ? 'board-frame--wrong' : ''}`}>
      <div ref={containerRef} className="cg-wrap-host" />
    </div>
  );
}
