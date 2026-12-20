import type { GradingMode } from '../types/tablebase';

interface ControlsBarProps {
  mode: GradingMode;
  onModeChange: (mode: GradingMode) => void;
  onGenerate: () => void;
  loading: boolean;
}

export function ControlsBar({ mode, onModeChange, onGenerate, loading }: ControlsBarProps) {
  return (
    <section className="card controls-card">
      <button
        type="button"
        className="btn-primary generate-btn"
        onClick={onGenerate}
        disabled={loading}
      >
        {loading ? 'Loading Position…' : 'Generate Random Position'}
      </button>

      <div className="mode-section">
        <div className="mode-header">
          <span className="mode-label">Move Grading Mode</span>
          <div className="segmented" role="group" aria-label="Move grading mode">
            <button
              type="button"
              className={`segmented-btn ${mode === 'strict' ? 'segmented-btn--active' : ''}`}
              onClick={() => onModeChange('strict')}
            >
              Strict
            </button>
            <button
              type="button"
              className={`segmented-btn ${mode === 'lenient' ? 'segmented-btn--active' : ''}`}
              onClick={() => onModeChange('lenient')}
            >
              Lenient
            </button>
          </div>
        </div>
        <p className="mode-hint">
          {mode === 'strict'
            ? 'Requires the fastest mate (DTM/DTZ optimal) or any drawing move in drawn positions.'
            : 'Accepts any move that preserves your win or draw, even slower mating sequences.'}
        </p>
      </div>
    </section>
  );
}
