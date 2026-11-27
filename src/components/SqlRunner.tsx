import { useEffect, useState } from 'react';
import { CodeEditor } from './CodeEditor';
import { HintLadder } from './HintLadder';
import { resolveDatasets } from '../data/datasets';
import { formatSqlCell, runSqlQuery } from '../lib/duckdbClient';
import { gradeSqlResult, type QueryResult, type SqlGradeResult } from '../lib/grader/sqlGrader';
import { PROGRESS_EVENT, loadProgress, markProblemSolved } from '../lib/progress';

interface SqlRunnerProps {
  problemId: string;
  datasets: string[];
  starterCode: string;
  hints: string[];
  expectedQuery: string;
  solution: string;
  explanation: string;
  orderByMatters?: boolean;
}

const PREVIEW_LIMIT = 100;

export function SqlRunner({
  problemId,
  datasets,
  starterCode,
  hints,
  expectedQuery,
  solution,
  explanation,
  orderByMatters = false,
}: SqlRunnerProps) {
  const [queryText, setQueryText] = useState(starterCode);
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [grade, setGrade] = useState<SqlGradeResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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

  async function execute(checkAnswer: boolean) {
    setRunning(true);
    setErrorMsg(null);
    setGrade(null);

    const started = performance.now();
    try {
      const actual = await runSqlQuery(queryText, datasets);
      setResult(actual);
      setElapsedMs(Math.round(performance.now() - started));

      if (checkAnswer) {
        const expected = await runSqlQuery(expectedQuery, datasets);
        const graded = gradeSqlResult(actual, expected, { orderByMatters });
        setGrade(graded);
        if (graded.passed) {
          markProblemSolved(problemId, 'sql');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setResult(null);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="runner-panel" data-sql-runner={problemId}>
      <div className="runner-header">
        <h2 className="runner-title">SQL Workspace (DuckDB WASM)</h2>
        <span className={`runner-status-pill ${solved ? 'runner-status-pill--solved' : ''}`}>
          {solved ? 'Solved' : 'Unsolved'}
        </span>
      </div>

      {datasetSpecs.length > 0 && (
        <details className="runner-schema">
          <summary>
            Available table{datasetSpecs.length > 1 ? 's' : ''}:{' '}
            {datasetSpecs.map((d) => d.tableName).join(', ')}
          </summary>
          <div className="runner-schema__grid">
            {datasetSpecs.map((ds) => (
              <div key={ds.id}>
                <p className="runner-schema__meta">
                  <strong>{ds.tableName}</strong> ({ds.title}, {ds.license})
                </p>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Column</th>
                        <th>Type</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ds.columns.map((col) => (
                        <tr key={col.name}>
                          <td>
                            <code>{col.name}</code>
                          </td>
                          <td>
                            <code>{col.type}</code>
                          </td>
                          <td>{col.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}

      <CodeEditor
        mode="sql"
        value={queryText}
        onChange={setQueryText}
        onRun={() => void execute(true)}
        ariaLabel="SQL query editor"
      />

      <div className="runner-actions">
        <button
          type="button"
          className="runner-btn runner-btn--primary"
          disabled={running}
          onClick={() => void execute(true)}
          data-sql-check
        >
          {running ? 'Running...' : 'Check Answer'}
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--secondary"
          disabled={running}
          onClick={() => void execute(false)}
          data-sql-run
        >
          Run Query
        </button>
        <button
          type="button"
          className="runner-btn runner-btn--ghost"
          disabled={running}
          onClick={() => {
            setQueryText(starterCode);
            setResult(null);
            setGrade(null);
            setErrorMsg(null);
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

      {errorMsg && (
        <div className="runner-banner runner-banner--err" role="alert">
          <strong>SQL Error:</strong> {errorMsg}
        </div>
      )}

      {grade && (
        <div
          className={`runner-banner ${grade.passed ? 'runner-banner--ok' : 'runner-banner--err'}`}
          role="status"
        >
          <strong>{grade.passed ? 'Accepted: ' : 'Not quite: '}</strong>
          {grade.summary}

          {grade.diff &&
            (grade.diff.missingRows.length > 0 || grade.diff.unexpectedRows.length > 0) && (
              <div className="diff-grid">
                <div className="diff-box">
                  <h4>Missing Expected Rows</h4>
                  {grade.diff.missingRows.length === 0 ? (
                    <p>None</p>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            {Object.keys(grade.diff.missingRows[0]).map((col) => (
                              <th key={col}>{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {grade.diff.missingRows.map((row, idx) => (
                            <tr key={idx}>
                              {Object.values(row).map((val, cIdx) => (
                                <td key={cIdx}>{formatSqlCell(val)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="diff-box">
                  <h4>Unexpected Actual Rows</h4>
                  {grade.diff.unexpectedRows.length === 0 ? (
                    <p>None</p>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            {Object.keys(grade.diff.unexpectedRows[0]).map((col) => (
                              <th key={col}>{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {grade.diff.unexpectedRows.map((row, idx) => (
                            <tr key={idx}>
                              {Object.values(row).map((val, cIdx) => (
                                <td key={cIdx}>{formatSqlCell(val)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
        </div>
      )}

      {result && (
        <section aria-label="Query results">
          <p className="runner-meta-line">
            Returned {result.rows.length} row(s)
            {result.rows.length > PREVIEW_LIMIT ? ` (showing first ${PREVIEW_LIMIT})` : ''}
            {elapsedMs !== null ? ` in ${elapsedMs} ms` : ''}.
          </p>
          {result.columns.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {result.columns.map((col) => (
                      <th key={col}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.slice(0, PREVIEW_LIMIT).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {result.columns.map((col) => (
                        <td key={col}>{formatSqlCell(row[col])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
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
