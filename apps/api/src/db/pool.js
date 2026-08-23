import odbc from 'odbc';
import { env } from '../config/env.js';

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

let pool;

export async function getPool() {
  if (!pool) {
    /* Une seule connexion : le pool ODBC 18 réutilise parfois un statement
       préparé avec d’autres types, ce qui provoque l’erreur 22018. */
    pool = await odbc.connect(connectionString());
  }
  return pool;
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

/**
 * Exécute une requête paramétrée avec des `?`.
 * Retourne { recordset } pour rester proche de l'API mssql.
 */
export async function query(text, params = []) {
  const db = await getPool();
  const { sql, params: lies } = interpolerNulls(text, params);
  try {
    const result = lies.length ? await db.query(sql, lies) : await db.query(sql);
    return { recordset: [...result] };
  } catch (err) {
    console.error('SQL en échec:', sql.replace(/\s+/g, ' ').trim());
    console.error(
      'Paramètres:',
      lies.map((v) => `${typeof v}:${JSON.stringify(v)}`).join(' | ')
    );
    throw err;
  }
}

export async function closePool() {
  if (pool) {
    await pool.close();
    pool = null;
  }
}
