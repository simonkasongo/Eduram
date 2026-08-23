import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../../.env') });

function ouiNon(valeur, defaut) {
  if (valeur == null || valeur === '') return defaut;
  return /^(1|true|yes|oui)$/i.test(String(valeur)) ? 'Yes' : 'No';
}

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'eduram-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  // Aligné SSMS : Data Source=(localdb)\MSSQLLocalDB; Initial Catalog=Eduram
  dbServer: (process.env.DB_SERVER || '(localdb)\\MSSQLLocalDB').replace(/\\\\/g, '\\'),
  dbName: process.env.DB_NAME || 'Eduram',
  dbDriver: process.env.DB_DRIVER || 'ODBC Driver 18 for SQL Server',
  dbEncrypt: ouiNon(process.env.DB_ENCRYPT, 'Yes'),
  dbTrustServerCertificate: ouiNon(process.env.DB_TRUST_SERVER_CERTIFICATE, 'Yes'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  /* Présent sur Vercel / Neon. Absent en local → SQL Server via ODBC. */
  databaseUrl: process.env.DATABASE_URL || '',
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '',
};
