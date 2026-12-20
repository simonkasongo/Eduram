/**
 * Garde-fous des scripts qui effacent la base (migrate, seed, reset).
 *
 * 1. La migration vise la même base que l'API : l'adresse directe
 *    (DATABASE_URL_UNPOOLED) n'est préférée que si elle désigne la même base
 *    que DATABASE_URL ; sinon une variable oubliée dans l'environnement
 *    enverrait les DROP TABLE vers une autre base.
 * 2. Une base distante n'est effacée qu'avec une confirmation qui la nomme :
 *    EDURAM_CONFIRMER_BASE=<nom> ou --confirmer-base=<nom>.
 */

const HOTES_LOCAUX = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function analyser(url) {
  try {
    const u = new URL(url);
    return {
      hote: u.hostname.toLowerCase(),
      // Neon : ep-xxx-pooler.region… (mutualisée) et ep-xxx.region… (directe).
      hoteSansPooler: u.hostname.toLowerCase().replace('-pooler.', '.'),
      base: decodeURIComponent(u.pathname.replace(/^\//, '')) || 'postgres',
    };
  } catch {
    return null;
  }
}

/** « hôte/base », sans identifiants, pour annoncer la cible. */
export function decrireBase(url) {
  const a = analyser(url);
  return a ? `${a.hote}/${a.base}` : '(adresse illisible)';
}

export function estBaseLocale(url) {
  const a = analyser(url);
  return Boolean(a && HOTES_LOCAUX.has(a.hote));
}

export function memeBase(urlA, urlB) {
  const a = analyser(urlA);
  const b = analyser(urlB);
  return Boolean(a && b && a.hoteSansPooler === b.hoteSansPooler && a.base === b.base);
}

/** Adresse à utiliser pour migrer : celle de l'API, en direct si possible. */
export function adresseMigration({ databaseUrl, databaseUrlUnpooled }) {
  if (!databaseUrl) return databaseUrlUnpooled || '';
  if (databaseUrlUnpooled && memeBase(databaseUrl, databaseUrlUnpooled)) return databaseUrlUnpooled;
  return databaseUrl;
}

export function confirmationDonnee(argv = process.argv, envProcessus = process.env) {
  const arg = argv.find((a) => a.startsWith('--confirmer-base='));
  return (arg ? arg.slice('--confirmer-base='.length) : envProcessus.EDURAM_CONFIRMER_BASE) || '';
}

/**
 * Refuse d'effacer une base distante sans confirmation nommant la base.
 * Renvoie un message d'erreur, ou null si l'opération peut continuer.
 */
export function verifierCible(url, action, confirmation) {
  if (!url) return `${action} : aucune base PostgreSQL configurée (DATABASE_URL).`;
  if (estBaseLocale(url)) return null;
  const a = analyser(url);
  if (!a) return `${action} : adresse de base illisible.`;
  if (confirmation === a.base) return null;
  return [
    `${action} refusé : ${decrireBase(url)} est une base distante et cette opération efface toutes ses données.`,
    `Pour confirmer, relancez avec EDURAM_CONFIRMER_BASE=${a.base} (ou --confirmer-base=${a.base}).`,
  ].join('\n');
}

/** À appeler en tête des scripts destructeurs : arrête le processus si la cible n'est pas confirmée. */
export function exigerCibleConfirmee(url, action) {
  const erreur = verifierCible(url, action, confirmationDonnee());
  if (erreur) {
    console.error(erreur);
    process.exit(1);
  }
  console.log(`${action} → ${decrireBase(url)}`);
}
