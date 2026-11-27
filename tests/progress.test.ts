import { beforeEach, describe, expect, it } from 'vitest';
import {
  PROGRESS_STORAGE_KEY,
  createEmptyProgress,
  exportProgressJson,
  importProgressJson,
  loadProgress,
  markProblemSolved,
  validateProgressPayload,
} from '../src/lib/progress';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('progress storage and import/export', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: storage,
        dispatchEvent: () => true,
      },
      configurable: true,
    });
    Object.defineProperty(globalThis, 'CustomEvent', {
      value: class CustomEventPolyfill {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      },
      configurable: true,
    });
  });

  it('survives corrupted JSON or localStorage exceptions gracefully', () => {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, '{broken json');
    expect(loadProgress()).toEqual(createEmptyProgress());

    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
      configurable: true,
    });

    expect(loadProgress()).toEqual(createEmptyProgress());
    expect(() => markProblemSolved('sql-01', 'sql')).not.toThrow();
  });

  it('exports and imports progress with merge semantics', () => {
    markProblemSolved('sql-taxi-01', 'sql');
    const exported = exportProgressJson();

    window.localStorage.clear();
    markProblemSolved('py-01', 'python');

    const merged = importProgressJson(exported, 'merge');
    expect(Object.keys(merged.solvedProblems).sort()).toEqual(['py-01', 'sql-taxi-01']);
  });

  it('rejects invalid schema version on import', () => {
    expect(() => validateProgressPayload({ version: 99 })).toThrow('Unsupported progress schema');
  });
});
