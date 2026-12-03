import { getDb } from '../db/index.js';
import { getCardIdsBySet } from '../services/catalog.js';
import { syncPrices } from '../services/sync.js';

function parseArgs(argv) {
  const options = { limit: 50, days: 7, setId: null, pauseMs: 250, cardIds: [] };

  for (const arg of argv) {
    if (arg.startsWith('--limit=')) options.limit = Number(arg.slice('--limit='.length));
    if (arg.startsWith('--days=')) options.days = Number(arg.slice('--days='.length));
    if (arg.startsWith('--set=')) options.setId = arg.slice('--set='.length);
    if (arg.startsWith('--pause=')) options.pauseMs = Number(arg.slice('--pause='.length));
    if (!arg.startsWith('--')) options.cardIds.push(arg);
  }

  return options;
}

const options = parseArgs(process.argv.slice(2));
const db = getDb();

let cardIds = options.cardIds;

if (options.setId) {
  cardIds = getCardIdsBySet(db, options.setId, options.limit);
}

if (cardIds.length === 0) {
  console.log('No se indicaron cartas. Se usarán las vistas recientemente.');
}

console.log(`Actualizando precios de ${cardIds.length || options.limit} cartas...`);

try {
  const stats = await syncPrices({
    db,
    cardIds: cardIds.length > 0 ? cardIds : null,
    limit: options.limit,
    days: options.days,
    pauseMs: options.pauseMs,
    onProgress: ({ cardId, stats: progress }) => {
      console.log(`[${progress.synced}/${progress.requested}] ${cardId}`);
    },
  });

  console.log('');
  console.log(`Cartas actualizadas: ${stats.synced}/${stats.requested}`);
  console.log(`Cotizaciones duplicadas compactadas: ${stats.compacted}`);
  console.log(`Errores: ${stats.errors.length}`);

  if (stats.errors.length > 0) {
    for (const error of stats.errors) {
      console.error(`- ${error.cardId}: ${error.error}`);
    }
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
