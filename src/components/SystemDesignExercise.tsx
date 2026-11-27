import { useEffect, useState } from 'react';
import { HintLadder } from './HintLadder';
import { PROGRESS_EVENT, loadProgress, markProblemSolved } from '../lib/progress';

interface SystemDesignExerciseProps {
  problemId: string;
  starterCode?: string;
  hints: string[];
  solution: string;
  explanation: string;
  tradeoffs: string[];
}

export function SystemDesignExercise({
  problemId,
  starterCode = '',
  hints,
  solution,
  explanation,
  tradeoffs,
}: SystemDesignExerciseProps) {
  const [notes, setNotes] = useState(starterCode);
  const [revealed, setRevealed] = useState(false);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSolved(Boolean(loadProgress().solvedProblems[problemId]));
    };
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, [problemId]);

  return (
    <div className="runner-panel" data-design-runner={problemId}>
      <div className="runner-header">
        <h2 className="runner-title">Architecture Scratchpad</h2>
        <span className={`runner-status-pill ${solved ? 'runner-status-pill--solved' : ''}`}>
          {solved ? 'Completed' : 'Self-graded'}
        </span>
      </div>

      <label htmlFor={`design-${problemId}`} className="runner-meta-line">
        Outline ingestion volume, storage layout, processing latency, failure recovery, and cost
        drivers:
      </label>
      <textarea
        id={`design-${problemId}`}
        className="draft-textarea"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="1. Sizing estimates... 2. Ingestion & buffering... 3. Storage & partitioning..."
      />

      <div className="runner-actions">
        <button
          type="button"
          className="runner-btn runner-btn--primary"
          onClick={() => setRevealed((v) => !v)}
        >
          {revealed ? 'Hide Reference Design' : 'Reveal Reference Design & Tradeoffs'}
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--secondary"
          onClick={() => markProblemSolved(problemId, 'system-design')}
        >
          {solved ? 'Marked Complete' : 'Mark Complete'}
        </button>
      </div>

      <HintLadder hints={hints} />

      {revealed && (
        <section className="solution-box" aria-label="Reference architecture and tradeoffs">
          <h4>Reference Architecture</h4>
          <pre className="runner-output-pre">{solution}</pre>
          <p>{explanation}</p>
          {tradeoffs.length > 0 && (
            <div>
              <h4>Key Tradeoffs</h4>
              <ul>
                {tradeoffs.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
