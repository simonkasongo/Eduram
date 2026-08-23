import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { convertirSchemaSqlServer } from './sqlPostgres.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const source = readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
const cible = path.join(__dirname, 'schema.postgres.sql');
const entete = `/* Eduram - schéma PostgreSQL (Neon). Généré depuis schema.sql. */\n`;
writeFileSync(cible, entete + convertirSchemaSqlServer(source), 'utf8');
console.log('Écrit', cible);
