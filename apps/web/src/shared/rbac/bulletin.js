/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src — ne pas modifier ici.
 */
/**
 * Bulletin au format EPST (Enseignement primaire, secondaire et technique).
 *
 * Contrairement au modèle québécois par compétences, le bulletin congolais
 * raisonne en maxima de points par branche et par période, avec un total
 * général, un pourcentage, une place dans la classe et une mention.
 */

export const CATEGORIES_BRANCHES = Object.freeze({
  PRINCIPALE: 'principale',
  SECONDAIRE: 'secondaire',
  PRATIQUE: 'pratique',
  CONDUITE: 'conduite',
});

export const LIBELLES_CATEGORIES_BRANCHES = Object.freeze({
  [CATEGORIES_BRANCHES.PRINCIPALE]: 'Branches principales',
  [CATEGORIES_BRANCHES.SECONDAIRE]: 'Branches secondaires',
  [CATEGORIES_BRANCHES.PRATIQUE]: 'Activités pratiques',
  [CATEGORIES_BRANCHES.CONDUITE]: 'Conduite',
});

/** Mentions officielles selon le pourcentage obtenu. */
export const MENTIONS = Object.freeze([
  { min: 90, cle: 'excellent', libelle: 'Excellent' },
  { min: 80, cle: 'tres_bien', libelle: 'Très bien' },
  { min: 70, cle: 'bien', libelle: 'Bien' },
  { min: 60, cle: 'assez_bien', libelle: 'Assez bien' },
  { min: 50, cle: 'satisfaisant', libelle: 'Satisfaisant' },
  { min: 0, cle: 'insuffisant', libelle: 'Insuffisant' },
]);

/** Seuil de réussite retenu par défaut pour le passage de classe. */
export const SEUIL_REUSSITE = 50;

export function mentionPour(pourcentage) {
  const valeur = Number(pourcentage || 0);
  return MENTIONS.find((m) => valeur >= m.min) || MENTIONS[MENTIONS.length - 1];
}

export function pourcentage(total, maxima) {
  const t = Number(total || 0);
  const m = Number(maxima || 0);
  if (!m) return 0;
  return Math.round((t / m) * 10000) / 100;
}

/**
 * Agrège les évaluations d'un élève en lignes de bulletin.
 *
 * `evaluations` : [{ coursId, coursNom, categorie, maximaPeriode, pointsObtenus, pointsMax, publie }]
 * Les évaluations non publiées sont ignorées : l'enseignant garde la main sur
 * ce qui devient visible.
 */
export function agregerBulletin(evaluations = []) {
  const parCours = new Map();

  evaluations
    .filter((e) => e.publie !== false && e.publie !== 0)
    .forEach((e) => {
      const cle = e.coursId ?? e.coursNom;
      if (!parCours.has(cle)) {
        parCours.set(cle, {
          coursId: e.coursId,
          coursNom: e.coursNom,
          categorie: e.categorie || CATEGORIES_BRANCHES.PRINCIPALE,
          maximaPeriode: Number(e.maximaPeriode || 20),
          sommeObtenus: 0,
          sommeMax: 0,
          nombre: 0,
        });
      }
      const ligne = parCours.get(cle);
      ligne.sommeObtenus += Number(e.pointsObtenus || 0);
      ligne.sommeMax += Number(e.pointsMax || 0);
      ligne.nombre += 1;
    });

  const lignes = [...parCours.values()].map((ligne) => {
    // Les cotes des interrogations sont ramenées au maximum officiel de la branche.
    const ratio = ligne.sommeMax ? ligne.sommeObtenus / ligne.sommeMax : 0;
    const points = Math.round(ratio * ligne.maximaPeriode * 100) / 100;
    return {
      coursId: ligne.coursId,
      coursNom: ligne.coursNom,
      categorie: ligne.categorie,
      nombreEvaluations: ligne.nombre,
      points,
      maxima: ligne.maximaPeriode,
      pourcentage: pourcentage(points, ligne.maximaPeriode),
      reussi: pourcentage(points, ligne.maximaPeriode) >= SEUIL_REUSSITE,
    };
  });

  const total = lignes.reduce((s, l) => s + l.points, 0);
  const maxima = lignes.reduce((s, l) => s + l.maxima, 0);
  const pct = pourcentage(total, maxima);

  return {
    lignes: lignes.sort((a, b) => String(a.coursNom).localeCompare(String(b.coursNom), 'fr')),
    total: Math.round(total * 100) / 100,
    maxima,
    pourcentage: pct,
    mention: mentionPour(pct).libelle,
    reussi: pct >= SEUIL_REUSSITE,
  };
}

/** Classement décroissant par total de points, places ex æquo partagées. */
export function calculerPlaces(resultats = []) {
  const tries = [...resultats].sort((a, b) => Number(b.total || 0) - Number(a.total || 0));
  let placeCourante = 0;
  let precedent = null;
  return tries.map((r, index) => {
    if (precedent === null || Number(r.total) !== Number(precedent)) {
      placeCourante = index + 1;
      precedent = r.total;
    }
    return { ...r, place: placeCourante, effectif: tries.length };
  });
}
