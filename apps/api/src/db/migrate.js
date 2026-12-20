import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { env } from '../config/env.js';
import { utilisePostgres } from './pool.js';
import { adresseMigration, exigerCibleConfirmee } from './garde.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function migrerPostgres() {
  const schemaPath = path.join(__dirname, 'schema.postgres.sql');
  const sql = readFileSync(schemaPath, 'utf8');
  const url = adresseMigration(env);
  // Le schéma commence par DROP TABLE : toutes les données de la cible sont perdues.
  exigerCibleConfirmee(url, 'Migration (tables recréées vides)');
  const client = new pg.Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
  console.log('Schéma PostgreSQL appliqué avec succès.');
}

function migrerSqlServer() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  console.log(`Migration Eduram → ${env.dbServer} / ${env.dbName}`);
  execFileSync(
    'sqlcmd',
    ['-S', env.dbServer, '-d', env.dbName, '-I', '-i', schemaPath, '-b'],
    { stdio: 'inherit' }
  );
  console.log('Schéma appliqué avec succès.');
}

if (utilisePostgres()) {
  await migrerPostgres();
} else {
  migrerSqlServer();
}
