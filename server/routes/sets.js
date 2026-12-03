import { Hono } from 'hono';
import { getDb } from '../db/index.js';
import { listSets } from '../services/catalog.js';

const sets = new Hono();

sets.get('/', (c) => {
  const db = getDb();
  return c.json({
    items: listSets(db),
  });
});

sets.get('/:id', (c) => {
  const db = getDb();
  const set = listSets(db).find((item) => item.id === c.req.param('id'));

  if (!set) {
    return c.json({ error: 'Set no encontrado', code: 'set_not_found' }, 404);
  }

  return c.json(set);
});

export default sets;
