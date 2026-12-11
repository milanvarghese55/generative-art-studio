import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so the same build works locally and on GitHub Pages.
  base: './',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
