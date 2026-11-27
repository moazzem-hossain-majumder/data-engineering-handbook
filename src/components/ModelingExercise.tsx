import { useEffect, useState } from 'react';
import { HintLadder } from './HintLadder';
import { PROGRESS_EVENT, loadProgress, markProblemSolved } from '../lib/progress';

interface ModelingExerciseProps {
  problemId: string;
  starterCode?: string;
  hints: string[];
  solution: string;
  explanation: string;
  rubric: string[];
}

export function ModelingExercise({
  problemId,
  starterCode = '',
  hints,
  solution,
  explanation,
  rubric,
}: ModelingExerciseProps) {
  const [draft, setDraft] = useState(starterCode);
  const [revealed, setRevealed] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSolved(Boolean(loadProgress().solvedProblems[problemId]));
    };
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, [problemId]);

  const allChecked = rubric.length === 0 || rubric.every((_, idx) => Boolean(checkedItems[idx]));

  return (
    <div className="runner-panel" data-modeling-runner={problemId}>
      <div className="runner-header">
        <h2 className="runner-title">Schema Design Draft</h2>
        <span className={`runner-status-pill ${solved ? 'runner-status-pill--solved' : ''}`}>
          {solved ? 'Completed' : 'Self-graded'}
        </span>
      </div>

      <label htmlFor={`draft-${problemId}`} className="runner-meta-line">
        Draft your tables, grain declaration, keys, and columns before revealing the reference
        model:
      </label>
      <textarea
        id={`draft-${problemId}`}
        className="draft-textarea"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Write table DDL, grain statements, and surrogate/natural keys..."
      />

      <div className="runner-actions">
        <button
          type="button"
          className="runner-btn runner-btn--primary"
          onClick={() => setRevealed((v) => !v)}
        >
          {revealed ? 'Hide Reference Model' : 'Reveal Reference Model & Rubric'}
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--secondary"
          disabled={!allChecked}
          onClick={() => markProblemSolved(problemId, 'modeling')}
        >
          {solved ? 'Marked Complete' : 'Mark Complete'}
        </button>
      </div>

      <HintLadder hints={hints} />

      {revealed && (
        <section className="solution-box" aria-label="Reference schema and self-grading rubric">
          <h4>Reference Model</h4>
          <pre className="runner-output-pre">{solution}</pre>
          <p>{explanation}</p>

          {rubric.length > 0 && (
            <div>
              <h4>Self-Grading Rubric (check every satisfied criterion)</h4>
              <ul className="rubric-list">
                {rubric.map((item, idx) => (
                  <li key={idx} className="rubric-item">
                    <label>
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItems[idx])}
                        onChange={(e) =>
                          setCheckedItems((prev) => ({ ...prev, [idx]: e.target.checked }))
                        }
                      />
                      <span>{item}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
