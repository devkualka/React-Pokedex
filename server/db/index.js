import { Database } from 'bun:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

let instance = null;

export function createDatabase(path = ':memory:') {
  if (path !== ':memory:') {
    mkdirSync(dirname(resolve(path)), { recursive: true });
  }

  const database = new Database(path, { create: true });
  database.exec('PRAGMA journal_mode = WAL;');
  database.exec('PRAGMA foreign_keys = ON;');
  database.exec('PRAGMA busy_timeout = 5000;');
  database.exec(schema);

  return database;
}

export function getDb() {
  if (!instance) {
    instance = createDatabase(process.env.DB_PATH ?? 'data/pokedex.db');
  }

  return instance;
}

export function closeDb() {
  if (instance) {
    instance.close();
    instance = null;
  }
}

export function nowIso() {
  return new Date().toISOString();
}
