import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, 'schema.sql');

console.log(`Migration Eduram → ${env.dbServer} / ${env.dbName}`);

execFileSync(
  'sqlcmd',
  ['-S', env.dbServer, '-d', env.dbName, '-I', '-i', schemaPath, '-b'],
  { stdio: 'inherit' }
);

console.log('Schéma appliqué avec succès.');
