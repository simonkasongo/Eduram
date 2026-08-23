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

/**
 * Découpe l'année en deux semestres, comme le bulletin papier EPST.
 * Trois trimestres → 1er semestre = T1+T2, 2e semestre = T3.
 * Quatre périodes → 1er semestre = P1+P2, 2e semestre = P3+P4.
 */
export function construireGrilleEpst(periodes = []) {
  const triees = [...periodes].sort((a, b) => Number(a.numero || 0) - Number(b.numero || 0));
  if (triees.length === 0) {
    return { periodes: [], semestres: [] };
  }

  const types = new Set(triees.map((p) => String(p.type || '').toLowerCase()));
  if (types.size === 1 && types.has('semestre')) {
    return {
      periodes: triees,
      semestres: triees.map((p) => ({
        cle: `s${p.id}`,
        libelle: Number(p.numero) === 1 ? '1er semestre' : `${p.numero}e semestre`,
        periodeIds: [p.id],
      })),
    };
  }

  const milieu = Math.ceil(triees.length / 2);
  const premier = triees.slice(0, milieu);
  const second = triees.slice(milieu);
  return {
    periodes: triees,
    semestres: [
      { cle: 's1', libelle: '1er semestre', periodeIds: premier.map((p) => p.id) },
      { cle: 's2', libelle: '2e semestre', periodeIds: second.map((p) => p.id) },
    ].filter((s) => s.periodeIds.length > 0),
  };
}

/** Une période est « concernée » dès qu'elle a commencé (ou qu'elle est clôturée). */
export function periodeConcernee(periode, dateRef = new Date()) {
  if (!periode) return false;
  if (periode.cloturee) return true;
  const debut = periode.dateDebut ? new Date(periode.dateDebut) : null;
  if (debut && !Number.isNaN(debut.getTime()) && debut <= dateRef) return true;
  return false;
}

function pointsBranche(evaluations, coursId) {
  const sous = evaluations.filter((e) => (e.coursId ?? e.coursNom) === coursId);
  const agrege = agregerBulletin(sous);
  return agrege.lignes[0] || null;
}

/**
 * Lignes du bulletin annuel : une cote par période concernée, totaux de semestre,
 * total général. Les périodes non commencées restent vides (`null`).
 *
 * `evaluationsParPeriode` : { [periodeId]: evaluations[] }
 */
export function agregerBulletinAnnuel({
  periodes = [],
  evaluationsParPeriode = {},
  dateRef = new Date(),
} = {}) {
  const grille = construireGrilleEpst(periodes);
  const concernees = new Set(
    grille.periodes.filter((p) => periodeConcernee(p, dateRef)).map((p) => p.id)
  );

  const catalogue = new Map();
  grille.periodes.forEach((periode) => {
    const evaluations = evaluationsParPeriode[periode.id] || [];
    agregerBulletin(evaluations).lignes.forEach((ligne) => {
      const cle = ligne.coursId ?? ligne.coursNom;
      if (!catalogue.has(cle)) {
        catalogue.set(cle, {
          coursId: ligne.coursId,
          coursNom: ligne.coursNom,
          categorie: ligne.categorie,
          maximaPeriode: ligne.maxima,
        });
      }
    });
  });

  const lignes = [...catalogue.values()].map((branche) => {
    const parPeriode = {};
    grille.periodes.forEach((periode) => {
      if (!concernees.has(periode.id)) {
        parPeriode[periode.id] = null;
        return;
      }
      const cote = pointsBranche(evaluationsParPeriode[periode.id] || [], branche.coursId ?? branche.coursNom);
      parPeriode[periode.id] = cote ? cote.points : null;
    });

    const totauxSemestre = {};
    grille.semestres.forEach((semestre) => {
      let total = 0;
      let maxima = 0;
      let rempli = false;
      semestre.periodeIds.forEach((id) => {
        if (parPeriode[id] == null) return;
        rempli = true;
        total += parPeriode[id];
        maxima += branche.maximaPeriode;
      });
      totauxSemestre[semestre.cle] = rempli
        ? {
            points: Math.round(total * 100) / 100,
            maxima,
            pourcentage: pourcentage(total, maxima),
          }
        : null;
    });

    let total = 0;
    let maxima = 0;
    Object.values(parPeriode).forEach((points) => {
      if (points == null) return;
      total += points;
      maxima += branche.maximaPeriode;
    });

    return {
      ...branche,
      parPeriode,
      totauxSemestre,
      total: Math.round(total * 100) / 100,
      maxima,
      pourcentage: pourcentage(total, maxima),
      reussi: pourcentage(total, maxima) >= SEUIL_REUSSITE,
    };
  });

  const total = lignes.reduce((s, l) => s + l.total, 0);
  const maxima = lignes.reduce((s, l) => s + l.maxima, 0);
  const pct = pourcentage(total, maxima);

  return {
    grille,
    periodesConcernees: [...concernees],
    lignes,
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
