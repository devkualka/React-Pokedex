import { getDb } from '../db/index.js';
import { syncCatalog } from '../services/sync.js';

function parseArgs(argv) {
  const options = { limit: null, setIds: null, pauseMs: 250 };

  for (const arg of argv) {
    if (arg.startsWith('--limit=')) options.limit = Number(arg.slice('--limit='.length));
    if (arg.startsWith('--set=')) {
      options.setIds = arg
        .slice('--set='.length)
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    }
    if (arg.startsWith('--pause=')) options.pauseMs = Number(arg.slice('--pause='.length));
  }

  return options;
}

const options = parseArgs(process.argv.slice(2));
const db = getDb();

console.log(
  `Sincronizando catálogo${options.limit ? ` (${options.limit} sets)` : ''}${
    options.setIds ? ` (${options.setIds.join(', ')})` : ''
  }...`
);

try {
  const stats = await syncCatalog({
    db,
    setLimit: options.limit,
    setIds: options.setIds,
    pauseMs: options.pauseMs,
    onProgress: ({ set, name, cards, stats: progress }) => {
      console.log(
        `[${progress.setsSynced}/${progress.setsSeen}] ${set} · ${name} · ${cards} cartas`
      );
    },
  });

  console.log('');
  console.log(`Sets sincronizados: ${stats.setsSynced}/${stats.setsSeen}`);
  console.log(`Sets omitidos (TCG Pocket): ${stats.setsSkipped}`);
  if (stats.setsKnown > 0) {
    console.log(`Sets ya conocidos omitidos: ${stats.setsKnown}`);
  }
  if (stats.pocketPurged > 0) {
    console.log(`Sets digitales eliminados: ${stats.pocketPurged}`);
  }
  console.log(`Cartas indexadas: ${stats.cardsSynced}`);
  console.log(`Errores: ${stats.errors.length}`);

  if (stats.errors.length > 0) {
    for (const error of stats.errors) {
      console.error(`- ${error.set}: ${error.error}`);
    }
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
