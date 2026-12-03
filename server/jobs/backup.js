import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { getDb } from '../db/index.js';

const db = getDb();
const dir = resolve('backups');
mkdirSync(dir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19);
const file = resolve(dir, `pokedex-${stamp}.db`);
const escaped = file.replace(/'/g, "''");

db.exec(`VACUUM INTO '${escaped}'`);
console.log(`Copia creada: ${file}`);
