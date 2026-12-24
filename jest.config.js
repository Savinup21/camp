/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/__tests__/**/*.test.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '^expo-crypto$': '<rootDir>/__mocks__/expo-crypto.js' },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      // Expo's base uses module "preserve" for Metro; Jest needs CommonJS.
      { tsconfig: { module: 'nodenext', moduleResolution: 'nodenext', jsx: 'react-jsx', isolatedModules: true, rootDir: '.' } },
    ],
  },
  collectCoverageFrom: ['src/engine/**/*.ts'],
  coverageThreshold: {
    './src/engine/': { branches: 90, functions: 95, lines: 95, statements: 95 },
    // §7: 100% branch coverage on the safety-critical modules.
    './src/engine/safety.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './src/engine/readiness.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './src/engine/camp.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './src/engine/season.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
    './src/engine/fuel.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
  },
};
