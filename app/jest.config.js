/** @type {import('jest').Config} */
module.exports = {
  projects: [
    {
      displayName: 'engine',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/engine/**/__tests__/**/*.test.ts'],
      transform: {
        '^.+\\.tsx?$': [
          'ts-jest',
          {
            tsconfig: '<rootDir>/tsconfig.json',
          },
        ],
      },
    },
    {
      displayName: 'app',
      preset: 'jest-expo',
      testMatch: [
        '<rootDir>/components/**/__tests__/**/*.test.ts?(x)',
        '<rootDir>/screens/**/__tests__/**/*.test.ts?(x)',
        '<rootDir>/navigation/**/__tests__/**/*.test.ts?(x)',
        '<rootDir>/store/**/__tests__/**/*.test.ts?(x)',
        '<rootDir>/services/**/__tests__/**/*.test.ts?(x)',
        '<rootDir>/data/**/__tests__/**/*.test.ts?(x)',
      ],
    },
  ],
};
