import { useEffect, useState } from 'react';
import { CodeEditor } from './CodeEditor';
import { HintLadder } from './HintLadder';
import { resolveDatasets } from '../data/datasets';
import { runPythonCode, type PyExecutionResult } from '../lib/pyodideClient';
import { PROGRESS_EVENT, loadProgress, markProblemSolved } from '../lib/progress';

interface PyRunnerProps {
  problemId: string;
  datasets: string[];
  starterCode: string;
  hints: string[];
  tests: string;
  solution: string;
  explanation: string;
}

export function PyRunner({
  problemId,
  datasets,
  starterCode,
  hints,
  tests,
  solution,
  explanation,
}: PyRunnerProps) {
  const [code, setCode] = useState(starterCode);
  const [running, setRunning] = useState(false);
  const [execResult, setExecResult] = useState<PyExecutionResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [solved, setSolved] = useState(false);

  const datasetSpecs = resolveDatasets(datasets);

  useEffect(() => {
    const sync = () => {
      const p = loadProgress();
      setSolved(Boolean(p.solvedProblems[problemId]));
    };
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, [problemId]);

  async function execute(withTests: boolean) {
    setRunning(true);
    setLoadError(null);
    setExecResult(null);

    try {
      const res = await runPythonCode(code, withTests ? tests : undefined, datasets);
      setExecResult(res);
      if (withTests && res.allPassed) {
        markProblemSolved(problemId, 'python');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="runner-panel" data-py-runner={problemId}>
      <div className="runner-header">
        <h2 className="runner-title">Python Workspace (Pyodide)</h2>
        <span className={`runner-status-pill ${solved ? 'runner-status-pill--solved' : ''}`}>
          {solved ? 'Solved' : 'Unsolved'}
        </span>
      </div>

      {datasetSpecs.length > 0 && (
        <p className="runner-meta-line">
          Mounted Parquet files inside Pyodide:{' '}
          {datasetSpecs.map((d) => `/data/${d.fileName}`).join(', ')}
        </p>
      )}

      <CodeEditor
        mode="python"
        value={code}
        onChange={setCode}
        onRun={() => void execute(true)}
        ariaLabel="Python code editor"
      />

      <div className="runner-actions">
        <button
          type="button"
          className="runner-btn runner-btn--primary"
          disabled={running}
          onClick={() => void execute(true)}
          data-py-check
        >
          {running ? 'Running Pyodide...' : 'Run Tests'}
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--secondary"
          disabled={running}
          onClick={() => void execute(false)}
          data-py-run
        >
          Run Code
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--ghost"
          disabled={running}
          onClick={() => {
            setCode(starterCode);
            setExecResult(null);
            setLoadError(null);
          }}
        >
          Reset
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--ghost"
          onClick={() => setShowSolution((prev) => !prev)}
        >
          {showSolution ? 'Hide Solution' : 'Show Solution'}
        </button>
      </div>

      <HintLadder hints={hints} />

      {loadError && (
        <div className="runner-banner runner-banner--err" role="alert">
          <strong>Runtime Loader Error:</strong> {loadError}
        </div>
      )}

      {execResult && (
        <div>
          {execResult.runtimeError && (
            <pre className="runner-output-pre" role="alert">
              {execResult.runtimeError}
            </pre>
          )}

          {execResult.stdout.trim() && (
            <div>
              <p className="runner-meta-line">stdout</p>
              <pre className="runner-output-pre">{execResult.stdout}</pre>
            </div>
          )}

          {execResult.stderr.trim() && (
            <div>
              <p className="runner-meta-line">stderr</p>
              <pre className="runner-output-pre">{execResult.stderr}</pre>
            </div>
          )}

          {execResult.testResults.length > 0 && (
            <div>
              <div
                className={`runner-banner ${execResult.allPassed ? 'runner-banner--ok' : 'runner-banner--err'}`}
                role="status"
              >
                {execResult.allPassed
                  ? `All ${execResult.testResults.length} tests passed.`
                  : `${execResult.testResults.filter((t) => t.passed).length} / ${execResult.testResults.length} tests passed.`}
              </div>
              <ul className="test-list">
                {execResult.testResults.map((tc) => (
                  <li
                    key={tc.name}
                    className={`test-item ${tc.passed ? 'test-item--pass' : 'test-item--fail'}`}
                  >
                    <strong>{tc.passed ? 'PASS' : 'FAIL'}</strong> <code>{tc.name}</code>
                    {tc.error ? <pre className="runner-output-pre">{tc.error}</pre> : null}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {showSolution && (
        <section className="solution-box" aria-label="Reference solution">
          <h4>Reference Solution</h4>
          <pre className="runner-output-pre">{solution}</pre>
          <p>{explanation}</p>
        </section>
      )}
    </div>
  );
}
