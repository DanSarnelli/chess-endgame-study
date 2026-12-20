import {
  countTotalPieces,
  ENDGAME_PRESETS,
  MAX_TOTAL_PIECES,
} from '../chess/presets';
import type { PieceSelection, SidePieces } from '../types/tablebase';

interface PieceSelectorProps {
  selection: PieceSelection;
  onChange: (next: PieceSelection) => void;
  onSwapColors: () => void;
}

type PieceKey = keyof SidePieces;

interface PieceMeta {
  key: PieceKey;
  label: string;
  whiteSymbol: string;
  blackSymbol: string;
  badge?: 'light' | 'dark';
}

const PIECE_ROWS: PieceMeta[] = [
  { key: 'q', label: 'Queen', whiteSymbol: '♕', blackSymbol: '♛' },
  { key: 'r', label: 'Rook', whiteSymbol: '♖', blackSymbol: '♜' },
  { key: 'bLight', label: 'Bishop (Light)', whiteSymbol: '♗', blackSymbol: '♝', badge: 'light' },
  { key: 'bDark', label: 'Bishop (Dark)', whiteSymbol: '♗', blackSymbol: '♝', badge: 'dark' },
  { key: 'n', label: 'Knight', whiteSymbol: '♘', blackSymbol: '♞' },
  { key: 'p', label: 'Pawn', whiteSymbol: '♙', blackSymbol: '♟' },
];

function selectionsEqual(a: PieceSelection, b: PieceSelection): boolean {
  const keys: PieceKey[] = ['q', 'r', 'bLight', 'bDark', 'n', 'p'];
  return keys.every((k) => a.white[k] === b.white[k] && a.black[k] === b.black[k]);
}

export function PieceSelector({ selection, onChange, onSwapColors }: PieceSelectorProps) {
  const total = countTotalPieces(selection);
  const atMax = total >= MAX_TOTAL_PIECES;

  const adjustPiece = (color: 'white' | 'black', key: PieceKey, delta: 1 | -1) => {
    const current = selection[color][key];
    if (delta === -1 && current <= 0) return;
    if (delta === 1 && atMax) return;
    onChange({
      ...selection,
      [color]: {
        ...selection[color],
        [key]: current + delta,
      },
    });
  };

  return (
    <section className="card">
      <div className="card-header">
        <h2>Piece Selection</h2>
        <div className="piece-header-meta">
          <span className={`piece-count-badge ${atMax ? 'piece-count-badge--full' : ''}`}>
            {total} / {MAX_TOTAL_PIECES} pieces
          </span>
          <button
            type="button"
            className="btn-subtle"
            onClick={onSwapColors}
            title="Swap White and Black pieces"
          >
            ⇄ Swap
          </button>
        </div>
      </div>

      <div className="preset-row" role="group" aria-label="Endgame presets">
        {ENDGAME_PRESETS.map((preset) => {
          const active = selectionsEqual(selection, preset.selection);
          return (
            <button
              key={preset.id}
              type="button"
              className={`preset-chip ${active ? 'preset-chip--active' : ''}`}
              onClick={() => onChange(preset.selection)}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="piece-grid">
        <div className="piece-grid-head" />
        <div className="piece-grid-head piece-grid-head--side">White (You)</div>
        <div className="piece-grid-head piece-grid-head--side">Black (CPU)</div>

        {/* Kings are always fixed at 1 each */}
        <div className="piece-label">
          <span>King</span>
          <span className="locked-tag">required</span>
        </div>
        <div className="stepper stepper--locked">
          <span className="piece-glyph">♔</span>
          <span className="stepper-value">1</span>
        </div>
        <div className="stepper stepper--locked">
          <span className="piece-glyph">♚</span>
          <span className="stepper-value">1</span>
        </div>

        {PIECE_ROWS.map((row) => (
          <div className="piece-row-group" key={row.key}>
            <div className="piece-label">
              {row.badge && (
                <span
                  className={`square-swatch square-swatch--${row.badge}`}
                  aria-hidden="true"
                />
              )}
              <span>{row.label}</span>
            </div>

            {(['white', 'black'] as const).map((color) => {
              const count = selection[color][row.key];
              const glyph = color === 'white' ? row.whiteSymbol : row.blackSymbol;
              return (
                <div className="stepper" key={color}>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => adjustPiece(color, row.key, -1)}
                    disabled={count <= 0}
                    aria-label={`Remove ${color} ${row.label}`}
                  >
                    −
                  </button>
                  <span className={`stepper-center ${count > 0 ? 'stepper-center--active' : ''}`}>
                    <span className="piece-glyph">{glyph}</span>
                    <span className="stepper-value">{count}</span>
                  </span>
                  <button
                    type="button"
                    className="stepper-btn"
                    onClick={() => adjustPiece(color, row.key, 1)}
                    disabled={atMax}
                    aria-label={`Add ${color} ${row.label}`}
                  >
                    +
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
