// Every built app carries its configuration, but Jest runs without a build.
jest.mock('expo-constants', () => {
  const actual = jest.requireActual('expo-constants');
  const { expo } = jest.requireActual('../../app.json');
  return {
    ...actual,
    __esModule: true,
    default: Object.create(actual.default, {
      expoConfig: { value: expo, writable: true, configurable: true },
      executionEnvironment: { value: 'standalone', writable: true, configurable: true },
    }),
  };
});
