import { execFileSync } from 'child_process';
import { env } from '../config/env.js';
import { utilisePostgres } from './pool.js';

if (utilisePostgres()) {
  console.log('Reset PostgreSQL : ré-application du schéma (tables recréées vides).');
  await import('./migrate.js');
  console.log('Lancez ensuite : npm run db:seed');
  process.exit(0);
}

console.log(`Reset base ${env.dbName}…`);

execFileSync(
  'sqlcmd',
  [
    '-S',
    env.dbServer,
    '-Q',
    `IF DB_ID(N'${env.dbName}') IS NOT NULL BEGIN ALTER DATABASE [${env.dbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${env.dbName}]; END; CREATE DATABASE [${env.dbName}];`,
    '-b',
  ],
  { stdio: 'inherit' }
);

console.log('Base recréée. Lancez: npm run db:migrate && npm run db:seed');
