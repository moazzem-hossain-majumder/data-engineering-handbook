import { useEffect, useRef, useState } from 'react';
import {
  PROGRESS_EVENT,
  exportProgressJson,
  importProgressJson,
  loadProgress,
  type ProgressState,
} from '../lib/progress';

interface ProgressPanelProps {
  liveLessons: number;
  targetLessons: number;
  liveProblems: number;
  targetProblems: number;
}

export function ProgressPanel({
  liveLessons,
  targetLessons,
  liveProblems,
  targetProblems,
}: ProgressPanelProps) {
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const sync = () => setProgress(loadProgress());
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, []);

  const solvedCount = progress ? Object.keys(progress.solvedProblems).length : 0;
  const completedLessonsCount = progress ? Object.keys(progress.completedLessons).length : 0;

  function handleExport() {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `data-engineering-handbook-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported progress JSON.');
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const merged = importProgressJson(text, 'merge');
      setProgress(merged);
      setStatusMsg(
        `Imported progress: ${Object.keys(merged.solvedProblems).length} solved problem(s), ${Object.keys(merged.completedLessons).length} completed lesson(s).`
      );
    } catch (err) {
      setStatusMsg(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  return (
    <div className="progress-panel" aria-label="Curriculum progress summary">
      <div className="progress-panel__stats">
        <div className="progress-panel__row">
          <span className="progress-panel__label">Lessons</span>
          <span className="progress-panel__val">
            {completedLessonsCount} done · {liveLessons} live / {targetLessons} planned
          </span>
        </div>
        <div className="progress-panel__row">
          <span className="progress-panel__label">Problems</span>
          <span className="progress-panel__val">
            {solvedCount} / {liveProblems} live ({targetProblems} target)
          </span>
        </div>
        <div className="progress-panel__row">
          <span className="progress-panel__label">Engines</span>
          <span className="progress-panel__val">DuckDB WASM · Pyodide · Docker</span>
        </div>
      </div>

      <div className="progress-panel__actions">
        <button
          type="button"
          className="runner-btn runner-btn--secondary"
          onClick={handleExport}
          data-export-progress
        >
          Export JSON
        </button>
        <label className="runner-btn runner-btn--secondary progress-file-label">
          <span>Import JSON</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImport(e)}
            className="sr-only"
            data-import-progress
          />
        </label>
      </div>

      {statusMsg && (
        <p className="progress-panel__msg" role="status">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
