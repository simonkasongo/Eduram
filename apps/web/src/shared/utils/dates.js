/**
 * Formatage des dates et des nombres pour l'affichage.
 *
 * L'API renvoie les dates soit en « AAAA-MM-JJ », soit en ISO complet
 * (« 2026-10-14T00:00:00.000Z ») pour des colonnes DATE. Dans les deux cas,
 * seule la partie jour fait foi : on la lit telle quelle plutôt que de passer
 * par `new Date(iso)`, qui interprète minuit UTC et peut afficher la veille
 * selon le fuseau de l'appareil.
 */

const LOCALE = 'fr-FR';

const FORMATS = {
  // 14 oct. 2026
  court: new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }),
  // 14 octobre 2026
  long: new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }),
  // mardi 14 octobre 2026
  complet: new Intl.DateTimeFormat(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
  // 14/10/2026
  numerique: new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' }),
  // 14 oct.
  jourMois: new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }),
};

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

/** Date locale (minuit) correspondant au jour indiqué, ou null si illisible. */
export function lireJour(valeur) {
  if (!valeur) return null;
  if (valeur instanceof Date) {
    return Number.isNaN(valeur.getTime())
      ? null
      : new Date(valeur.getFullYear(), valeur.getMonth(), valeur.getDate());
  }
  const correspondance = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valeur));
  if (!correspondance) return null;
  const [, annee, mois, jour] = correspondance.map(Number);
  const date = new Date(annee, mois - 1, jour);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * « 14 oct. 2026 » par défaut. Styles : court, long, complet, numerique, jourMois.
 * Renvoie `vide` ('—' par défaut) si la valeur est absente ou illisible.
 */
export function formaterDate(valeur, style = 'court', vide = '—') {
  const date = lireJour(valeur);
  if (!date) return vide;
  return (FORMATS[style] || FORMATS.court).format(date);
}

/**
 * Pour les fils de messages et notifications : « Aujourd’hui », « Hier »,
 * « 14 oct. » cette année, « 14 oct. 2025 » sinon.
 */
export function formaterDateRelative(valeur, maintenant = new Date(), vide = '—') {
  const date = lireJour(valeur);
  if (!date) return vide;
  const aujourdhui = lireJour(maintenant);
  const ecart = Math.round((aujourdhui - date) / MS_PAR_JOUR);
  if (ecart === 0) return 'Aujourd’hui';
  if (ecart === 1) return 'Hier';
  if (ecart === -1) return 'Demain';
  return date.getFullYear() === aujourdhui.getFullYear()
    ? FORMATS.jourMois.format(date)
    : FORMATS.court.format(date);
}

/**
 * Jour courant au format « AAAA-MM-JJ » dans le fuseau de l'appareil, pour
 * pré-remplir un <input type="date">. (`toISOString()` donne le jour UTC :
 * entre minuit et 1 h à Kinshasa, ce serait encore la veille.)
 */
export function dateDuJourIso(maintenant = new Date()) {
  const mois = String(maintenant.getMonth() + 1).padStart(2, '0');
  const jour = String(maintenant.getDate()).padStart(2, '0');
  return `${maintenant.getFullYear()}-${mois}-${jour}`;
}

/** Valeur « AAAA-MM-JJ » attendue par un <input type="date">, ou ''. */
export function versValeurChampDate(valeur) {
  const date = lireJour(valeur);
  return date ? dateDuJourIso(date) : '';
}

/** 1 234,5 — séparateurs français, décimales optionnelles. */
export function formaterNombre(valeur, decimalesMax = 2) {
  const nombre = Number(valeur);
  if (!Number.isFinite(nombre)) return '—';
  return nombre.toLocaleString(LOCALE, { maximumFractionDigits: decimalesMax });
}
