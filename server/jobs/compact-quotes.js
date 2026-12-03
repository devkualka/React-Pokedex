import { getDb } from '../db/index.js';
import { compactPriceQuotes } from '../services/catalog.js';

const db = getDb();
const removed = compactPriceQuotes(db);

console.log(`Cotizaciones duplicadas eliminadas: ${removed}`);
