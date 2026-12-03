import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { getDb } from '../db/index.js';

const keepArg = process.argv.find((arg) => arg.startsWith('--keep='));
const keep = Math.max(1, Number(keepArg?.slice('--keep='.length) ?? 7));

const db = getDb();
const dir = resolve('backups');
mkdirSync(dir, { recursive: true });

const stamp = new Date()
  .toISOString()
  .replace(/[:.]/g, '-')
  .replace('T', '_')
  .slice(0, 23);
const file = resolve(dir, `pokedex-${stamp}.db`);
const escaped = file.replace(/'/g, "''");

db.exec(`VACUUM INTO '${escaped}'`);

const backups = readdirSync(dir)
  .filter((name) => /^pokedex-.*\.db$/.test(name))
  .map((name) => ({ name, path: resolve(dir, name), time: statSync(resolve(dir, name)).mtimeMs }))
  .sort((a, b) => b.time - a.time);

for (const old of backups.slice(keep)) {
  unlinkSync(old.path);
}

console.log(`Copia creada: ${file}`);
console.log(`Copias conservadas: ${Math.min(backups.length, keep)}/${keep}`);
