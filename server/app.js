import { Hono } from 'hono';
import { cors } from 'hono/cors';
import cards from './routes/cards.js';
import sets from './routes/sets.js';
import { getDb } from './db/index.js';
import { getStats } from './services/catalog.js';

const app = new Hono();

app.use('*', cors({ origin: '*' }));

app.get('/api/health', (c) => {
  const db = getDb();

  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    ...getStats(db),
  });
});

app.route('/api/cards', cards);
app.route('/api/sets', sets);

app.notFound((c) =>
  c.json({ error: 'Ruta no encontrada', code: 'not_found' }, 404)
);

app.onError((error, c) => {
  console.error('[api]', error);

  return c.json(
    {
      error: 'Error interno',
      code: 'internal_error',
      detail:
        process.env.NODE_ENV === 'development'
          ? error instanceof Error
            ? error.message
            : String(error)
          : undefined,
    },
    500
  );
});

export { app };
