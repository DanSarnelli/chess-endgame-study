import { Chess } from 'chessops/chess';
import { chessgroundDests } from 'chessops/compat';
import { makeFen, parseFen } from 'chessops/fen';
import type { Key, Dests } from 'chessground/types';
import { makeUci, parseSquare, parseUci } from 'chessops/util';
import type { Role } from 'chessops/types';

export function positionFromFen(fen: string): Chess {
  const setupRes = parseFen(fen);
  if (!setupRes.isOk) {
    throw new Error(`Invalid FEN: ${fen}`);
  }
  const posRes = Chess.fromSetup(setupRes.value);
  if (!posRes.isOk) {
    throw new Error(`Illegal position: ${fen}`);
  }
  return posRes.value;
}

export function getDests(fen: string): Dests {
  const pos = positionFromFen(fen);
  return chessgroundDests(pos);
}

export function getTurn(fen: string): 'white' | 'black' {
  return positionFromFen(fen).turn;
}

export function isPromotionMove(fen: string, orig: Key, dest: Key): boolean {
  const pos = positionFromFen(fen);
  const fromSq = parseSquare(orig);
  const toSq = parseSquare(dest);
  if (fromSq === undefined || toSq === undefined) return false;
  const piece = pos.board.get(fromSq);
  if (!piece || piece.role !== 'pawn') return false;
  const destRank = dest[1];
  return (piece.color === 'white' && destRank === '8') || (piece.color === 'black' && destRank === '1');
}

export function buildUci(orig: Key, dest: Key, promotion?: Role): string {
  const fromSq = parseSquare(orig);
  const toSq = parseSquare(dest);
  if (fromSq === undefined || toSq === undefined) return `${orig}${dest}`;
  return makeUci({ from: fromSq, to: toSq, promotion });
}

export function applyUciMove(fen: string, uci: string): { fen: string; from: Key; to: Key } | null {
  const pos = positionFromFen(fen);
  const move = parseUci(uci);
  if (!move || !pos.isLegal(move)) return null;
  pos.play(move);
  return {
    fen: makeFen(pos.toSetup()),
    from: uci.slice(0, 2) as Key,
    to: uci.slice(2, 4) as Key,
  };
}

export function isPositionInCheck(fen: string): boolean {
  return positionFromFen(fen).isCheck();
}

export function isPositionTerminal(fen: string): {
  isEnd: boolean;
  reason: 'checkmate' | 'stalemate' | 'insufficient_material' | null;
  winner: 'white' | 'black' | null;
} {
  const pos = positionFromFen(fen);
  if (pos.isCheckmate()) {
    return {
      isEnd: true,
      reason: 'checkmate',
      winner: pos.turn === 'white' ? 'black' : 'white',
    };
  }
  if (pos.isStalemate()) {
    return { isEnd: true, reason: 'stalemate', winner: null };
  }
  if (pos.isInsufficientMaterial()) {
    return { isEnd: true, reason: 'insufficient_material', winner: null };
  }
  return { isEnd: false, reason: null, winner: null };
}
