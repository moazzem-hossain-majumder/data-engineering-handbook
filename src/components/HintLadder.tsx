import { useState } from 'react';

interface HintLadderProps {
  hints: string[];
}

export function HintLadder({ hints }: HintLadderProps) {
  const [revealedCount, setRevealedCount] = useState(0);

  if (!hints.length) return null;

  return (
    <section className="hint-ladder" aria-label="Progressive hints">
      <div className="hint-ladder__header">
        <span className="hint-ladder__label">
          Hints ({revealedCount} / {hints.length} revealed)
        </span>
        <div className="hint-ladder__actions">
          {revealedCount < hints.length && (
            <button
              type="button"
              className="runner-btn runner-btn--secondary"
              onClick={() => setRevealedCount((n) => Math.min(hints.length, n + 1))}
            >
              Show hint {revealedCount + 1}
            </button>
          )}
          {revealedCount > 0 && (
            <button
              type="button"
              className="runner-btn runner-btn--ghost"
              onClick={() => setRevealedCount(0)}
            >
              Hide hints
            </button>
          )}
        </div>
      </div>

      {revealedCount > 0 && (
        <ol className="hint-ladder__list">
          {hints.slice(0, revealedCount).map((hint, idx) => (
            <li key={idx}>{hint}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
