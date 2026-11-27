import { useEffect, useMemo, useState } from 'react';
import { PROGRESS_EVENT, loadProgress } from '../lib/progress';
import { withBase } from '../lib/paths';

export interface ProblemCatalogItem {
  id: string;
  title: string;
  type: 'sql' | 'python' | 'modeling' | 'system-design';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  module: string;
  tags: string[];
  href: string;
}

interface ProblemsCatalogProps {
  problems: ProblemCatalogItem[];
}

export function ProblemsCatalog({ problems }: ProblemsCatalogProps) {
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [solvedFilter, setSolvedFilter] = useState<string>('all');
  const [solvedMap, setSolvedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const sync = () => {
      const state = loadProgress();
      const map: Record<string, boolean> = {};
      for (const id of Object.keys(state.solvedProblems)) {
        map[id] = true;
      }
      setSolvedMap(map);
    };
    sync();
    window.addEventListener(PROGRESS_EVENT, sync);
    return () => window.removeEventListener(PROGRESS_EVENT, sync);
  }, []);

  const modules = useMemo(() => [...new Set(problems.map((p) => p.module))].sort(), [problems]);
  const tags = useMemo(() => [...new Set(problems.flatMap((p) => p.tags))].sort(), [problems]);

  const filtered = useMemo(() => {
    return problems.filter((p) => {
      if (typeFilter !== 'all' && p.type !== typeFilter) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      if (moduleFilter !== 'all' && p.module !== moduleFilter) return false;
      if (tagFilter !== 'all' && !p.tags.includes(tagFilter)) return false;
      const isSolved = Boolean(solvedMap[p.id]);
      if (solvedFilter === 'solved' && !isSolved) return false;
      if (solvedFilter === 'unsolved' && isSolved) return false;
      return true;
    });
  }, [problems, typeFilter, difficultyFilter, moduleFilter, tagFilter, solvedFilter, solvedMap]);

  return (
    <section aria-label="Filterable practice problems">
      <div className="catalog-filters">
        <div className="catalog-filter-field">
          <label htmlFor="filter-type">Type</label>
          <select
            id="filter-type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All types</option>
            <option value="sql">SQL</option>
            <option value="python">Python</option>
            <option value="modeling">Modeling</option>
            <option value="system-design">System design</option>
          </select>
        </div>

        <div className="catalog-filter-field">
          <label htmlFor="filter-difficulty">Difficulty</label>
          <select
            id="filter-difficulty"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
          >
            <option value="all">All levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div className="catalog-filter-field">
          <label htmlFor="filter-module">Module</label>
          <select
            id="filter-module"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          >
            <option value="all">All modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="catalog-filter-field">
          <label htmlFor="filter-tag">Tag</label>
          <select id="filter-tag" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
            <option value="all">All tags</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="catalog-filter-field">
          <label htmlFor="filter-solved">Status</label>
          <select
            id="filter-solved"
            value={solvedFilter}
            onChange={(e) => setSolvedFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="solved">Solved</option>
            <option value="unsolved">Unsolved</option>
          </select>
        </div>
      </div>

      <p className="runner-meta-line">
        Showing {filtered.length} of {problems.length} problem(s).
      </p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Status</th>
              <th>Problem</th>
              <th>Type</th>
              <th>Difficulty</th>
              <th>Module</th>
              <th>Tags</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => {
              const isSolved = Boolean(solvedMap[item.id]);
              return (
                <tr key={item.id}>
                  <td>
                    <span
                      className={`runner-status-pill ${isSolved ? 'runner-status-pill--solved' : ''}`}
                    >
                      {isSolved ? 'Solved' : 'Open'}
                    </span>
                  </td>
                  <td>
                    <a href={withBase(item.href)}>{item.title}</a>
                  </td>
                  <td>
                    <code>{item.type}</code>
                  </td>
                  <td>{item.difficulty}</td>
                  <td>{item.module}</td>
                  <td>{item.tags.join(', ')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
