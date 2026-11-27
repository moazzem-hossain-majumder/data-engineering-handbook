export const PROGRESS_STORAGE_KEY = 'deh:progress:v1';
export const PROGRESS_EVENT = 'deh:progress-changed';

export interface SolvedProblemRecord {
  solvedAt: string;
  type: 'sql' | 'python' | 'modeling' | 'system-design';
}

export interface QuizScoreRecord {
  score: number;
  total: number;
  updatedAt: string;
}

export interface ProgressState {
  version: 1;
  solvedProblems: Record<string, SolvedProblemRecord>;
  completedLessons: Record<string, string>;
  quizScores: Record<string, QuizScoreRecord>;
}

export function createEmptyProgress(): ProgressState {
  return {
    version: 1,
    solvedProblems: {},
    completedLessons: {},
    quizScores: {},
  };
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function validateProgressPayload(raw: unknown): ProgressState {
  if (!isPlainRecord(raw)) {
    throw new Error('Progress file must be a JSON object.');
  }
  if (raw.version !== 1) {
    throw new Error('Unsupported progress schema version.');
  }

  const next = createEmptyProgress();

  if (raw.solvedProblems !== undefined) {
    if (!isPlainRecord(raw.solvedProblems)) {
      throw new Error('solvedProblems must be an object.');
    }
    for (const [id, entry] of Object.entries(raw.solvedProblems)) {
      if (
        isPlainRecord(entry) &&
        typeof entry.solvedAt === 'string' &&
        (entry.type === 'sql' ||
          entry.type === 'python' ||
          entry.type === 'modeling' ||
          entry.type === 'system-design')
      ) {
        next.solvedProblems[id] = { solvedAt: entry.solvedAt, type: entry.type };
      }
    }
  }

  if (raw.completedLessons !== undefined) {
    if (!isPlainRecord(raw.completedLessons)) {
      throw new Error('completedLessons must be an object.');
    }
    for (const [id, dateStr] of Object.entries(raw.completedLessons)) {
      if (typeof dateStr === 'string') {
        next.completedLessons[id] = dateStr;
      }
    }
  }

  if (raw.quizScores !== undefined) {
    if (!isPlainRecord(raw.quizScores)) {
      throw new Error('quizScores must be an object.');
    }
    for (const [id, entry] of Object.entries(raw.quizScores)) {
      if (
        isPlainRecord(entry) &&
        typeof entry.score === 'number' &&
        typeof entry.total === 'number' &&
        typeof entry.updatedAt === 'string'
      ) {
        next.quizScores[id] = {
          score: entry.score,
          total: entry.total,
          updatedAt: entry.updatedAt,
        };
      }
    }
  }

  return next;
}

export function loadProgress(): ProgressState {
  if (typeof window === 'undefined') {
    return createEmptyProgress();
  }
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    return validateProgressPayload(JSON.parse(raw));
  } catch {
    return createEmptyProgress();
  }
}

export function saveProgress(state: ProgressState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: state }));
    return true;
  } catch {
    return false;
  }
}

export function markProblemSolved(
  problemId: string,
  type: SolvedProblemRecord['type']
): ProgressState {
  const current = loadProgress();
  current.solvedProblems[problemId] = {
    solvedAt: new Date().toISOString(),
    type,
  };
  saveProgress(current);
  return current;
}

export function toggleLessonCompleted(lessonId: string): ProgressState {
  const current = loadProgress();
  if (current.completedLessons[lessonId]) {
    delete current.completedLessons[lessonId];
  } else {
    current.completedLessons[lessonId] = new Date().toISOString();
  }
  saveProgress(current);
  return current;
}

export function saveQuizScore(quizId: string, score: number, total: number): ProgressState {
  const current = loadProgress();
  current.quizScores[quizId] = {
    score,
    total,
    updatedAt: new Date().toISOString(),
  };
  saveProgress(current);
  return current;
}

export function exportProgressJson(): string {
  return JSON.stringify(loadProgress(), null, 2);
}

export function importProgressJson(
  jsonText: string,
  mode: 'merge' | 'replace' = 'merge'
): ProgressState {
  const parsed = validateProgressPayload(JSON.parse(jsonText));
  if (mode === 'replace') {
    saveProgress(parsed);
    return parsed;
  }
  const current = loadProgress();
  const merged: ProgressState = {
    version: 1,
    solvedProblems: { ...current.solvedProblems, ...parsed.solvedProblems },
    completedLessons: { ...current.completedLessons, ...parsed.completedLessons },
    quizScores: { ...current.quizScores, ...parsed.quizScores },
  };
  saveProgress(merged);
  return merged;
}
