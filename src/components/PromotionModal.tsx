import type { Role } from 'chessops/types';

interface PromotionModalProps {
  onSelect: (role: Role) => void;
  onCancel: () => void;
}

const PROMOTION_OPTIONS: Array<{ role: Role; label: string; symbol: string }> = [
  { role: 'queen', label: 'Queen', symbol: '♕' },
  { role: 'rook', label: 'Rook', symbol: '♖' },
  { role: 'bishop', label: 'Bishop', symbol: '♗' },
  { role: 'knight', label: 'Knight', symbol: '♘' },
];

export function PromotionModal({ onSelect, onCancel }: PromotionModalProps) {
  return (
    <div className="promotion-backdrop" onClick={onCancel} role="dialog" aria-label="Choose promotion piece">
      <div className="promotion-modal" onClick={(e) => e.stopPropagation()}>
        <div className="promotion-title">Promote pawn to:</div>
        <div className="promotion-buttons">
          {PROMOTION_OPTIONS.map((opt) => (
            <button
              key={opt.role}
              type="button"
              className="promotion-btn"
              onClick={() => onSelect(opt.role)}
              aria-label={opt.label}
            >
              <span className="promotion-symbol">{opt.symbol}</span>
              <span className="promotion-label">{opt.label}</span>
            </button>
          ))}
        </div>
        <button type="button" className="promotion-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
