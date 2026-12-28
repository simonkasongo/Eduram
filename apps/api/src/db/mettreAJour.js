import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { env } from '../config/env.js';
import { adresseMigration, confirmationDonnee, decrireBase, estBaseLocale } from './garde.js';

/*
 * Ajoute à une base existante les tables apparues depuis sa création, sans
 * toucher aux données (contrairement à migrate.js, qui recrée tout à vide).
 * Les scripts de `maj/` sont rejouables. Une base distante doit être nommée :
 * EDURAM_CONFIRMER_BASE=<nom>.
 */

const dossier = path.join(path.dirname(fileURLToPath(import.meta.url)), 'maj');
const url = adresseMigration(env);
const base = url ? decodeURIComponent(new URL(url).pathname.slice(1)) : '';

if (!url) {
  console.error('Aucune base PostgreSQL configurée (DATABASE_URL).');
  process.exit(1);
}
if (!estBaseLocale(url) && confirmationDonnee() !== base) {
  console.error(
    `Mise à jour refusée : ${decrireBase(url)} est une base distante. Relancez avec EDURAM_CONFIRMER_BASE=${base}.`
  );
  process.exit(1);
}

console.log(`Mise à jour → ${decrireBase(url)}`);
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('BEGIN');
  for (const fichier of readdirSync(dossier).filter((f) => f.endsWith('.sql')).sort()) {
    await client.query(readFileSync(path.join(dossier, fichier), 'utf8'));
    console.log(`  ${fichier}`);
  }
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  await client.end();
}
console.log('Base à jour.');
