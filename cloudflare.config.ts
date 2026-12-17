import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'chess-online',
    compatibilityDate: '2026-12-17',
    assets: {
      notFoundHandling: 'single-page-application',
    },
    domains: ['chess.nandanvarma.com'],
  },
});
