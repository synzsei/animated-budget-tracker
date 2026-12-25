const { createRequestHandler } = require('expo-server/adapter/vercel');
const path = require('node:path');

/**
 * Vercel sends every request that isn't for a file here, and Expo Router hands it to the matching
 * API route in the exported server.
 */
module.exports = createRequestHandler({ build: path.join(__dirname, '../dist/server') });
