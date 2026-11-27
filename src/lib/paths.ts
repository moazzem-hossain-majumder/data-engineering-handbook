/**
 * Prefix internal paths with Astro's configured `BASE_URL` so links and static
 * assets resolve properly under `/data-engineering-handbook/` on GitHub Pages.
 */
export function withBase(path: string, baseUrl: string = import.meta.env?.BASE_URL ?? '/'): string {
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('mailto:') ||
    path.startsWith('#')
  ) {
    return path;
  }

  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path;

  return `${normalizedBase}${normalizedPath}`;
}
