/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js', '**/*.test.ts'],
  transform: {
    '^.+\\.ts$': '<rootDir>/tests/ts-jest-transform.cjs',
  },
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  globalSetup: '<rootDir>/tests/global-setup.js',
  testTimeout: 30000,
  collectCoverage: !!process.env.CI,
  collectCoverageFrom: [
    'src/lib/**/*.ts',
    'src/middleware/**/*.ts',
    'src/modules/**/*.ts',
    '!src/modules/**/*.router.ts',
    '!src/types/**',
  ],
  coverageDirectory: 'coverage',
  coverageThreshold: {
    global: {
      branches: 50,
      functions: 55,
      lines: 70,
      statements: 70,
    },
  },
};
