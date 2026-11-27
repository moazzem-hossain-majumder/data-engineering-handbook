import { describe, expect, it } from 'vitest';
import { withBase } from '../src/lib/paths';

describe('withBase', () => {
  it('prefixes root-relative paths with the configured subpath base', () => {
    expect(withBase('/tracks/foundations', '/data-engineering-handbook/')).toBe(
      '/data-engineering-handbook/tracks/foundations'
    );
    expect(withBase('data/taxi.parquet', '/data-engineering-handbook')).toBe(
      '/data-engineering-handbook/data/taxi.parquet'
    );
  });

  it('handles root base slash cleanly', () => {
    expect(withBase('/', '/')).toBe('/');
    expect(withBase('/credits', '/')).toBe('/credits');
  });

  it('leaves external URLs and in-page anchors untouched', () => {
    expect(
      withBase('https://github.com/moazzem-hossain-majumder', '/data-engineering-handbook/')
    ).toBe('https://github.com/moazzem-hossain-majumder');
    expect(withBase('#core-idea', '/data-engineering-handbook/')).toBe('#core-idea');
  });
});
