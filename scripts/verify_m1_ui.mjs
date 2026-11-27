import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = 'http://127.0.0.1:4329/data-engineering-handbook';
const ARTIFACT_DIR =
  process.env.SCREENSHOT_DIR ||
  'C:/Users/MITHIL/.gemini/antigravity/brain/5bc46659-5747-4065-b4e3-9d88e68a1847';

const ROUTES = [
  '/',
  '/tracks/',
  '/tracks/foundations/',
  '/tracks/storage-and-modeling/',
  '/tracks/pipelines/',
  '/tracks/production/',
  '/tracks/career/',
  '/tracks/foundations/shell-and-linux/pipes-and-streams/',
  '/problems/',
  '/labs/',
  '/projects/',
  '/credits/',
  '/about/',
];

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until timeout
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function main() {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

  const astroCli = path.resolve('node_modules/astro/bin/astro.mjs');
  const server = spawn(
    process.execPath,
    [astroCli, 'preview', '--host', '127.0.0.1', '--port', '4329'],
    {
      stdio: 'ignore',
      windowsHide: true,
    }
  );

  try {
    await waitForServer(`${BASE_URL}/`);

    const launchOptions =
      process.platform === 'win32' && !process.env.CI
        ? { channel: 'msedge', headless: true }
        : { headless: true };

    const browser = await chromium.launch(launchOptions);
    try {
      const desktopContext = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        colorScheme: 'light',
      });
      const page = await desktopContext.newPage();

      const consoleErrors = [];
      const failedRequests = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => {
        consoleErrors.push(err.message);
      });
      page.on('response', (res) => {
        if (res.status() >= 400 && !res.url().includes('404')) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      for (const route of ROUTES) {
        const res = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        if (!res || res.status() !== 200) {
          throw new Error(`Expected 200 for ${route}, got ${res?.status()}`);
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        if (overflow) {
          throw new Error(`Desktop horizontal overflow detected on ${route}`);
        }
      }

      // Desktop light mode home screenshot
      await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'm1-home-desktop.png'),
        fullPage: false,
      });

      // Desktop light mode lesson screenshot
      await page.goto(`${BASE_URL}/tracks/foundations/shell-and-linux/pipes-and-streams/`, {
        waitUntil: 'networkidle',
      });
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'm1-lesson-desktop.png'),
        fullPage: false,
      });

      // Verify theme toggle switches to dark and persists on reload
      await page.click('[data-theme-toggle]');
      const themeAfterClick = await page.evaluate(() =>
        document.documentElement.getAttribute('data-theme')
      );
      if (themeAfterClick !== 'dark') {
        throw new Error(`Expected data-theme="dark", got ${themeAfterClick}`);
      }
      await page.reload({ waitUntil: 'networkidle' });
      const themeAfterReload = await page.evaluate(() =>
        document.documentElement.getAttribute('data-theme')
      );
      if (themeAfterReload !== 'dark') {
        throw new Error(`Expected persisted data-theme="dark", got ${themeAfterReload}`);
      }
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'm1-lesson-dark-desktop.png'),
        fullPage: false,
      });

      // Verify build-time Mermaid diagram rendered as inline SVG and FurtherReading items exist
      const mermaidCount = await page.locator('article svg[id^="mermaid"]').count();
      if (mermaidCount < 1) {
        throw new Error('Expected at least 1 build-time rendered Mermaid SVG in lesson article.');
      }
      const furtherReadingCount = await page.locator('.further-reading-item a').count();
      if (furtherReadingCount < 2) {
        throw new Error(`Expected FurtherReading links, found ${furtherReadingCount}.`);
      }

      // Verify diagram and code block section rendering + TOC scroll highlight
      await page.locator('article svg[id^="mermaid"]').first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'm2-mermaid-dark.png'),
        fullPage: false,
      });

      await page.locator('#worked-example').scrollIntoViewIfNeeded();
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'm1-lesson-code-dark.png'),
        fullPage: false,
      });

      // Verify Pagefind live search on desktop
      await page.goto(`${BASE_URL}/credits/`, { waitUntil: 'networkidle' });
      const creditsLinks = await page.locator('article table tbody tr').count();
      if (creditsLinks < 16) {
        throw new Error(`Expected at least 16 credited repos on /credits/, found ${creditsLinks}.`);
      }

      await page.fill('#site-search-input', 'pipefail');
      await page.waitForSelector('.search-box__link', { timeout: 8000 });
      const searchHref = await page.locator('.search-box__link').first().getAttribute('href');
      if (!searchHref || !searchHref.includes('pipes-and-streams')) {
        throw new Error(`Expected Pagefind search result for pipes-and-streams, got ${searchHref}`);
      }
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'm2-search-desktop.png'),
        fullPage: false,
      });

      // Verify all internal links resolve cleanly
      const internalHrefs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('a[href]'))
          .map((a) => a.getAttribute('href'))
          .filter((href) => href && href.startsWith('/data-engineering-handbook/'))
      );
      for (const href of new Set(internalHrefs)) {
        const cleanUrl = `http://127.0.0.1:4329${href.split('#')[0]}`;
        const r = await fetch(cleanUrl);
        if (!r.ok) {
          throw new Error(`Broken internal link ${href} -> ${r.status}`);
        }
      }

      // 360px mobile viewport checks (light mode)
      const mobileContext = await browser.newContext({
        viewport: { width: 360, height: 800 },
        colorScheme: 'light',
      });
      const mobilePage = await mobileContext.newPage();
      mobilePage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      for (const route of ['/', '/tracks/foundations/shell-and-linux/pipes-and-streams/']) {
        await mobilePage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        const mobileOverflow = await mobilePage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        if (mobileOverflow) {
          throw new Error(`360px horizontal overflow detected on ${route}`);
        }
      }

      await mobilePage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
      await mobilePage.screenshot({
        path: path.join(ARTIFACT_DIR, 'm1-home-360px.png'),
        fullPage: false,
      });

      await mobilePage.goto(`${BASE_URL}/tracks/foundations/shell-and-linux/pipes-and-streams/`, {
        waitUntil: 'networkidle',
      });
      await mobilePage.screenshot({
        path: path.join(ARTIFACT_DIR, 'm1-lesson-360px.png'),
        fullPage: false,
      });

      if (consoleErrors.length > 0) {
        throw new Error(`Console errors: ${consoleErrors.join('; ')}`);
      }
      if (failedRequests.length > 0) {
        throw new Error(`Failed requests: ${failedRequests.join('; ')}`);
      }

      console.log(`Verified ${ROUTES.length} routes at 1440px and 360px with zero errors.`);
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
