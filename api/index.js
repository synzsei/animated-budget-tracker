// Vercel's entry point. It hands every request to the server that `expo export` builds from the
// API routes in `src/app`.
const path = require('node:path');
const { createRequestHandler } = require('expo-server/adapter/vercel');

const handle = createRequestHandler({ build: path.join(__dirname, '../dist/server') });

module.exports = async (request, response) => {
  try {
    await handle(request, response);
  } catch (error) {
    // Left uncaught, one failed request would stop the server for everyone it is answering.
    console.error(error);
    if (!response.headersSent) response.writeHead(500);
    response.end();
  }
};
