// A real build carries the app's configuration, which Jest leaves out.
jest.mock('expo-constants', () => {
  const actual = jest.requireActual('expo-constants');
  const { expo } = jest.requireActual('../../app.json');
  return {
    ...actual,
    __esModule: true,
    default: { ...actual.default, expoConfig: expo, executionEnvironment: 'standalone' },
  };
});

// Better Auth watches the connection. Jest's own stand-in can't be unsubscribed from.
jest.mock('expo-network', () => ({
  addNetworkStateListener: () => ({ remove: () => {} }),
}));
