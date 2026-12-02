import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import rehypeMermaid from 'rehype-mermaid';

const mermaidLaunchOptions =
  process.platform === 'win32' && !process.env.CI
    ? { channel: 'msedge', headless: true }
    : { headless: true };

export default defineConfig({
  site: 'https://moazzem-hossain-majumder.github.io',
  base: '/data-engineering-handbook/',
  integrations: [mdx(), react()],
  markdown: {
    processor: unified({
      rehypePlugins: [
        [
          rehypeMermaid,
          {
            strategy: 'inline-svg',
            launchOptions: mermaidLaunchOptions,
            mermaidConfig: {
              theme: 'neutral',
              fontFamily: 'IBM Plex Sans, sans-serif',
              flowchart: {
                htmlLabels: false,
                padding: 20,
              },
            },
          },
        ],
      ],
    }),
    syntaxHighlight: {
      type: 'shiki',
      excludeLangs: ['mermaid'],
    },
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
    },
  },
  build: {
    assets: '_assets',
  },
  vite: {
    plugins: [
      {
        name: 'fontsource-display-optional',
        transform(code, id) {
          if (id.includes('@fontsource') && id.endsWith('.css')) {
            return {
              code: code.replaceAll('font-display: swap', 'font-display: optional'),
              map: null,
            };
          }
          return null;
        },
      },
    ],
    optimizeDeps: {
      exclude: ['@duckdb/duckdb-wasm'],
    },
  },
});
