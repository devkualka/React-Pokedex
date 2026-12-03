import { getDb } from '../db/index.js';
import { syncDaily } from '../services/sync.js';

const db = getDb();

console.log('Sincronización diaria: catálogo + precios recientes...');

try {
  const result = await syncDaily({
    db,
    pauseMs: 250,
    priceLimit: 50,
    onProgress: ({ set, name }) => {
      if (set) console.log(`catálogo: ${set} · ${name}`);
    },
  });

  console.log('');
  console.log(
    `Catálogo: ${result.catalog.setsSynced} sets nuevos/actualizados, ${result.catalog.setsKnown ?? 0} ya conocidos, ${result.catalog.cardsSynced} cartas`
  );
  console.log(
    `Precios: ${result.prices.synced}/${result.prices.requested} cartas actualizadas · ${result.prices.compacted} duplicados compactados`
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
