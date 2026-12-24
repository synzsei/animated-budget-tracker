const expoPreset = require('jest-expo/jest-preset');

const script = '\\.[jt]sx?$';

// Better Auth and what it depends on ship only as ES modules, which Jest has to convert as well.
const esModules =
  'better-auth|@better-auth|better-call|@better-fetch|jose|@noble|nanostores|kysely|rou3';

module.exports = {
  preset: 'jest-expo',
  // The first run converts all of Better Auth inside whichever test needs it first.
  testTimeout: 60_000,
  setupFiles: ['<rootDir>/tests/support/app-config.ts'],
  moduleNameMapper: {
    // Hash passwords as the deployed server does. Jest would pick the slow version made for phones.
    '^@better-auth/utils/password$':
      '<rootDir>/node_modules/@better-auth/utils/dist/password.node.cjs',
  },
  transform: { '\\.mjs$': expoPreset.transform[script] },
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(.pnpm|', `(.pnpm|${esModules}|`),
  ),
};
