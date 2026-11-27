import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://moazzem-hossain-majumder.github.io',
  base: '/data-engineering-handbook/',
  integrations: [mdx(), react()],
  build: {
    assets: '_assets',
  },
});
