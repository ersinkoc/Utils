import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // Re-export barrels and type-only modules contain no logic of their own.
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/types.ts', 'src/plugins/*.ts', 'src/**/index.ts'],
      reporter: ['text', 'lcov', 'json-summary'],
      // Enforced by `npm run test:coverage` (same thresholds as the 1.x jest config).
      thresholds: {
        statements: 99.5,
        branches: 97,
        functions: 100,
        lines: 99.5,
      },
    },
  },
});
