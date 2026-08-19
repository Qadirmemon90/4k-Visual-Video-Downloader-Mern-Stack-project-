import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@4k/shared': fileURLToPath(new URL('./shared/src/index.ts', import.meta.url)) } },
  test: { include: ['shared/src/**/*.test.ts', 'server/src/**/*.test.ts'] },
});
