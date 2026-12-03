import { app } from './app.js';

const port = Number(process.env.PORT ?? 3001);
const hostname = process.env.HOST ?? '127.0.0.1';

const server = Bun.serve({
  port,
  hostname,
  fetch: app.fetch,
  idleTimeout: 30,
});

console.log(`API de cartas en http://${hostname}:${server.port}`);

const shutdown = () => {
  server.stop();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
