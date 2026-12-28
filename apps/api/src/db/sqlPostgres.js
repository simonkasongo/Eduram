/**
 * Traduit le T-SQL (SQL Server / ODBC) vers PostgreSQL (Neon).
 * Les requêtes de l'API restent écrites avec `?`, `dbo.`, `OUTPUT INSERTED`, etc.
 */

const MOTS_SQL = new Set(
  `
    SELECT INSERT UPDATE DELETE FROM WHERE JOIN LEFT RIGHT INNER OUTER FULL CROSS
    ON AND OR NOT NULL AS IN IS EXISTS CASE WHEN THEN ELSE END SET VALUES INTO
    TABLE CREATE DROP ALTER INDEX UNIQUE PRIMARY KEY REFERENCES CONSTRAINT DEFAULT
    ORDER BY GROUP HAVING UNION ALL DISTINCT TOP OUTPUT INSERTED USING MERGE MATCHED
    WITH CAST CONVERT VARCHAR NVARCHAR INT INTEGER DATE DATETIME2 BIT TIME DECIMAL
    TEXT SMALLINT TIMESTAMPTZ CHAR IDENTITY GENERATED ALWAYS LIMIT RETURNING OVER
    PARTITION OFFSET FETCH NEXT ROWS ONLY ASC DESC LIKE BETWEEN COUNT MAX MIN SUM
    AVG COALESCE ISNULL STRING_AGG DATEADD DATEFROMPARTS YEAR MONTH GETDATE
    SYSUTCDATETIME OBJECT_ID NOW CURRENT_DATE CURRENT_TIMESTAMP INTERVAL EXTRACT
    TRUE FALSE CASCADE IF BEGIN GO DECLARE BOOLEAN SERIAL TIMESTAMP ZONE AT
    PARTIAL INCLUDE REPLACE TEMP TEMPORARY COMMIT ROLLBACK TRANSACTION
    FOREIGN CHECK COLUMN SCHEMA DATABASE USE NOCOUNT QUOTED_IDENTIFIER OFF
    ADD FOR SHARE NOWAIT SKIP LOCKED LATERAL NATURAL COLLATE WINDOW INTERSECT
    EXCEPT SOME ANY SYMMETRIC BOTH LEADING TRAILING SIMILAR ESCAPE UNKNOWN
    ARRAY ROW DO CONFLICT NOTHING EXCLUDED FILTER WITHIN TO HOUR MINUTE SECOND
    DAY EXISTS INFORMATION_SCHEMA TABLES TABLE_NAME
  `
    .trim()
    .split(/\s+/)
);

function copierChaineOuCommentaire(sql, i) {
  if (sql[i] === "'" ) {
    let j = i + 1;
    while (j < sql.length) {
      if (sql[j] === "'" ) {
        if (sql[j + 1] === "'") {
          j += 2;
          continue;
        }
        return { fin: j + 1, texte: sql.slice(i, j + 1) };
      }
      j += 1;
    }
    return { fin: sql.length, texte: sql.slice(i) };
  }
  if (sql[i] === '"') {
    const j = sql.indexOf('"', i + 1);
    const fin = j === -1 ? sql.length : j + 1;
    return { fin, texte: sql.slice(i, fin) };
  }
  if (sql[i] === '-' && sql[i + 1] === '-') {
    const j = sql.indexOf('\n', i);
    const fin = j === -1 ? sql.length : j;
    return { fin, texte: sql.slice(i, fin) };
  }
  if (sql[i] === '/' && sql[i + 1] === '*') {
    const j = sql.indexOf('*/', i + 2);
    const fin = j === -1 ? sql.length : j + 2;
    return { fin, texte: sql.slice(i, fin) };
  }
  return null;
}

function transformerCode(sql, transformer) {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const bloc = copierChaineOuCommentaire(sql, i);
    if (bloc) {
      out += bloc.texte;
      i = bloc.fin;
      continue;
    }
    let j = i + 1;
    while (j < sql.length && !copierChaineOuCommentaire(sql, j) && sql[j] !== "'" && sql[j] !== '"') {
      if (sql[j] === '-' && sql[j + 1] === '-') break;
      if (sql[j] === '/' && sql[j + 1] === '*') break;
      j += 1;
    }
    out += transformer(sql.slice(i, j));
    i = j;
  }
  return out;
}

function doitCiter(mot) {
  if (MOTS_SQL.has(mot.toUpperCase()) && mot === mot.toUpperCase()) return false;
  if (mot === mot.toLowerCase()) return false;
  if (mot === mot.toUpperCase()) return false;
  return /[A-Z]/.test(mot);
}

export function citerIdentifiants(sql) {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const bloc = copierChaineOuCommentaire(sql, i);
    if (bloc) {
      out += bloc.texte;
      i = bloc.fin;
      continue;
    }
    const reste = sql.slice(i);
    const id = reste.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (id) {
      out += doitCiter(id[0]) ? `"${id[0]}"` : id[0];
      i += id[0].length;
      continue;
    }
    out += sql[i];
    i += 1;
  }
  return out;
}

function substituerPlaceholders(sql) {
  let n = 0;
  return transformerCode(sql, (code) => code.replace(/\?/g, () => `$${++n}`));
}

function finDeSelect(sql, selectPos) {
  let i = selectPos + 'SELECT'.length;
  let depth = 0;
  while (i < sql.length) {
    const bloc = copierChaineOuCommentaire(sql, i);
    if (bloc) {
      i = bloc.fin;
      continue;
    }
    const c = sql[i];
    if (c === '(') depth += 1;
    else if (c === ')') {
      if (depth === 0) return i;
      depth -= 1;
    } else if (c === ';' && depth === 0) return i;
    i += 1;
  }
  return sql.length;
}

function injecterLimites(sql) {
  const re = /SELECT\s+TOP\s*(?:\(\s*(\$\d+|\d+)\s*\)|(\$\d+|\d+))\s*/gi;
  const matches = [...sql.matchAll(re)];
  for (const m of matches.reverse()) {
    const limite = m[1] || m[2];
    const start = m.index;
    const sansTop = `${sql.slice(0, start)}SELECT ${sql.slice(start + m[0].length)}`;
    const insertAt = finDeSelect(sansTop, start);
    sql = `${sansTop.slice(0, insertAt)} LIMIT ${limite}${sansTop.slice(insertAt)}`;
  }
  return sql;
}

function deplacerOutput(sql) {
  const re =
    /\sOUTPUT\s+(INSERTED\.\*|INSERTED\.[A-Za-z_][A-Za-z0-9_]*(?:\s*,\s*INSERTED\.[A-Za-z_][A-Za-z0-9_]*)*)\s*/gi;
  const matches = [...sql.matchAll(re)];
  if (!matches.length) return sql;
  const colonnes = [];
  for (const m of matches.reverse()) {
    const spec = m[1].trim();
    colonnes.unshift(
      spec === 'INSERTED.*'
        ? '*'
        : spec
            .split(',')
            .map((c) => c.trim().replace(/^INSERTED\./i, ''))
            .join(', ')
    );
    sql = sql.slice(0, m.index) + ' ' + sql.slice(m.index + m[0].length);
  }
  const returning = ` RETURNING ${colonnes.join(', ')}`;
  if (sql.trim().endsWith(';')) {
    return sql.replace(/;\s*$/, `${returning};`);
  }
  return sql + returning;
}

function traduireFonctions(sql) {
  return sql
    .replace(/DATEFROMPARTS\s*\(\s*YEAR\s*\(\s*GETDATE\s*\(\s*\)\s*\)\s*,\s*MONTH\s*\(\s*GETDATE\s*\(\s*\)\s*\)\s*,\s*1\s*\)/gi, "date_trunc('month', CURRENT_DATE)::date")
    .replace(/CONVERT\s*\(\s*date\s*,\s*GETDATE\s*\(\s*\)\s*\)/gi, 'CURRENT_DATE')
    .replace(/\bSYSUTCDATETIME\s*\(\s*\)/gi, 'NOW()')
    .replace(/\bGETDATE\s*\(\s*\)/gi, 'NOW()')
    .replace(/CONVERT\s*\(\s*date\s*,\s*([^,]+?)\s*,\s*\d+\s*\)/gi, '($1)::date')
    .replace(/CONVERT\s*\(\s*time\s*,\s*([^,]+?)\s*,\s*\d+\s*\)/gi, '($1)::time')
    .replace(/CONVERT\s*\(\s*varchar\s*\(\s*\d+\s*\)\s*,\s*([^,]+?)\s*,\s*108\s*\)/gi, "to_char($1, 'HH24:MI')")
    .replace(/CONVERT\s*\(\s*varchar\s*\(\s*\d+\s*\)\s*,\s*([^)]+?)\s*\)/gi, '($1)::text')
    // Le nombre de jours est typé : sans cela, PostgreSQL refuse « -$n » (opérateur ambigu).
    .replace(
      /DATEADD\s*\(\s*day\s*,\s*([^,]+?)\s*,\s*([^)]+?)\)/gi,
      (_, jours, date) =>
        `((${date}) + (${jours.replace(/\$\d+/g, '$&::int')}) * INTERVAL '1 day')`
    )
    .replace(/\bYEAR\s*\(\s*([^)]+?)\s*\)/gi, 'EXTRACT(YEAR FROM $1)::int')
    .replace(/\bMONTH\s*\(\s*([^)]+?)\s*\)/gi, 'EXTRACT(MONTH FROM $1)::int');
}

export function traduireRequete(sql) {
  let texte = String(sql);
  texte = texte.replace(/\bN'/g, "'");
  texte = texte.replace(/\[Plan\]/g, '"Plan"');
  texte = substituerPlaceholders(texte);
  texte = traduireFonctions(texte);
  texte = texte.replace(/\bdbo\./gi, '');
  texte = deplacerOutput(texte);
  texte = injecterLimites(texte);
  texte = citerIdentifiants(texte);
  return texte.replace(/[ \t]+\n/g, '\n').trim();
}

export function convertirSchemaSqlServer(tsql) {
  let sql = String(tsql)
    .replace(/SET NOCOUNT ON;\s*/gi, '')
    .replace(/SET QUOTED_IDENTIFIER ON;\s*/gi, '')
    .replace(/\/\* Eduram - schéma SQL Server LocalDB \*\//, '')
    .replace(/^\s*GO\s*;?\s*$/gim, '')
    .replace(
      /IF OBJECT_ID\('dbo\.(\w+)', 'U'\) IS NOT NULL DROP TABLE dbo\.\1;/gi,
      'DROP TABLE IF EXISTS "$1" CASCADE;'
    )
    .replace(/\bNVARCHAR\(MAX\)/gi, 'TEXT')
    .replace(/\bNVARCHAR\((\d+)\)/gi, 'VARCHAR($1)')
    .replace(/\bDATETIME2\b/gi, 'TIMESTAMPTZ')
    .replace(/\bINT IDENTITY\(1,1\)/gi, 'INTEGER GENERATED BY DEFAULT AS IDENTITY')
    .replace(/\bBIT\b/gi, 'SMALLINT')
    .replace(/CONVERT\(date, GETDATE\(\)\)/gi, 'CURRENT_DATE')
    .replace(/\bSYSUTCDATETIME\(\)/gi, 'NOW()')
    .replace(/\[Plan\]/g, '"Plan"')
    .replace(/\bdbo\./g, '');
  sql = citerIdentifiants(sql);
  return `${sql.trim()}\n`;
}
