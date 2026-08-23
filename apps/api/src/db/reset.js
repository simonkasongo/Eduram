import { execFileSync } from 'child_process';
import { env } from '../config/env.js';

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
