const expo = require('jest-expo/jest-preset');

// Better Auth and the packages it needs ship only as ES modules, which Jest can't load as they are.
const esModules = ['better-auth', '@better-auth', 'better-call', '@better-fetch', 'nanostores', 'rou3', 'defu', 'jose', 'kysely', '@noble'];
const [ignoredPackages, ...ignoredPaths] = expo.transformIgnorePatterns;

module.exports = {
  preset: 'jest-expo',
  // The first run compiles all of Better Auth, inside whichever test needs it first.
  testTimeout: 30_000,
  setupFiles: ['./tests/support/phone-modules.js'],
  moduleNameMapper: {
    // Hash passwords with Node, as the deployed server does. Jest would pick the version made for
    // phones, which takes seconds.
    '^@better-auth/utils/password$': '<rootDir>/node_modules/@better-auth/utils/dist/password.node.mjs',
  },
  transform: { '\\.mjs$': expo.transform['\\.[jt]sx?$'] },
  transformIgnorePatterns: [
    ignoredPackages.replace('(?!(', `(?!(${esModules.join('|')}|`),
    ...ignoredPaths,
  ],
};
