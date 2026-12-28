import pg from 'pg';
import { env } from '../config/env.js';
import { traduireRequete } from './sqlPostgres.js';

const { Pool, types } = pg;

/* Aligner les types pg sur ce que l'API attend déjà de l'ODBC SQL Server. */
types.setTypeParser(1082, (val) => val);
types.setTypeParser(1114, (val) => val);
types.setTypeParser(1184, (val) => val);
types.setTypeParser(1700, (val) => (val == null || val === '' ? null : Number(val)));
types.setTypeParser(20, (val) => Number(val));

export function utilisePostgres() {
  return Boolean(env.databaseUrl);
}

/**
 * Équivalent ODBC de la chaîne SSMS :
 * Data Source=(localdb)\MSSQLLocalDB;Initial Catalog=Eduram;Integrated Security=True;Encrypt=True;...
 */
export function connectionString() {
  return [
    `Driver={${env.dbDriver}}`,
    `Server=${env.dbServer}`,
    `Database=${env.dbName}`,
    'Trusted_Connection=Yes',
    `Encrypt=${env.dbEncrypt}`,
    `TrustServerCertificate=${env.dbTrustServerCertificate}`,
  ].join(';');
}

let pgPool;
let odbcConn;

function creerPoolPostgres() {
  return new Pool({
    connectionString: env.databaseUrl,
    ssl: { rejectUnauthorized: false },
    max: env.nodeEnv === 'production' ? 1 : 5,
    idleTimeoutMillis: 10_000,
  });
}

export async function getPool() {
  if (utilisePostgres()) {
    if (!pgPool) pgPool = creerPoolPostgres();
    return pgPool;
  }
  if (!odbcConn) {
    const odbc = (await import('odbc')).default;
    odbcConn = await odbc.connect(connectionString());
  }
  return odbcConn;
}

/**
 * ODBC Driver 18 envoie souvent `null` JS comme chaîne vide, ce qui casse
 * les colonnes INT / DATE / BIT (erreur 22018). On injecte un NULL SQL.
 */
function interpolerNulls(texte, params) {
  const conserves = [];
  let index = 0;
  const sql = String(texte).replace(/\?/g, () => {
    const valeur = params[index++];
    if (valeur === null || valeur === undefined) return 'NULL';
    conserves.push(valeur);
    return '?';
  });
  return { sql, params: conserves };
}

function journaliserEchec(sql, params, err) {
  console.error('SQL en échec:', String(sql).replace(/\s+/g, ' ').trim());
  console.error(
    'Paramètres:',
    params.map((v) => `${typeof v}:${String(JSON.stringify(v)).slice(0, 200)}`).join(' | ')
  );
  throw err;
}

/**
 * Exécute une requête paramétrée avec des `?`.
 * Retourne { recordset } pour rester proche de l'API mssql.
 */
export async function query(text, params = []) {
  if (utilisePostgres()) {
    const db = await getPool();
    const sql = traduireRequete(text);
    try {
      const result = await db.query(sql, params);
      return { recordset: result.rows };
    } catch (err) {
      journaliserEchec(sql, params, err);
    }
  }

  const db = await getPool();
  const { sql, params: lies } = interpolerNulls(text, params);
  try {
    const result = lies.length ? await db.query(sql, lies) : await db.query(sql);
    return { recordset: [...result] };
  } catch (err) {
    journaliserEchec(sql, lies, err);
  }
}

export async function closePool() {
  if (pgPool) {
    await pgPool.end();
    pgPool = null;
  }
  if (odbcConn) {
    await odbcConn.close();
    odbcConn = null;
  }
}
