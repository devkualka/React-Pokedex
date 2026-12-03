import { getDb } from '../db/index.js';
import { purgePocketSets } from '../services/catalog.js';

const result = purgePocketSets(getDb());

console.log(`Sets de TCG Pocket eliminados: ${result.sets}`);
console.log(`Cartas eliminadas: ${result.cards}`);
