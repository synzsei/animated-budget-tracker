// Vercel's entry point. It hands every request to the server that `expo export` builds from the
// API routes in `src/app`.
const path = require('node:path');
const { createRequestHandler } = require('expo-server/adapter/vercel');

module.exports = createRequestHandler({ build: path.join(__dirname, '../dist/server') });
