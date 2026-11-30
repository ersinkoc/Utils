export default {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          jsx: 'react',
        },
        // Disable source maps to use compiled JS for coverage
        sourceMaps: false,
        inlineSourceMap: false,
        inlineSources: false,
      },
    ],
  },
  testMatch: ['**/__tests__/**/*.test.ts'],
  collectCoverage: false,
  coverageProvider: 'v8',
  // Re-export barrels and type-only modules contain no logic of their own.
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/index.ts',
    '!src/types.ts',
    '!src/plugins/*.ts',
    '!src/**/index.ts',
  ],
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: {
      statements: 99.5,
      branches: 97,
      functions: 100,
      lines: 99.5,
    },
  },
  verbose: true,
};
