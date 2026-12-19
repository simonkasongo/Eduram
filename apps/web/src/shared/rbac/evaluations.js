/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src — ne pas modifier ici.
 */
/** Types d'évaluation reconnus pour la saisie des cotes. */
export const TYPES_EVALUATION = Object.freeze([
  { cle: 'interrogation', libelle: 'Interrogation' },
  { cle: 'devoir', libelle: 'Devoir' },
  { cle: 'tp', libelle: 'Travail pratique' },
  { cle: 'examen', libelle: 'Examen' },
]);

export function estTypeEvaluation(type) {
  return TYPES_EVALUATION.some((t) => t.cle === type);
}

export function libelleTypeEvaluation(type) {
  return TYPES_EVALUATION.find((t) => t.cle === type)?.libelle || type || '';
}

/** Types de travail donnés en devoir. */
export const TYPES_DEVOIR = Object.freeze([
  { cle: 'devoir', libelle: 'Devoir' },
  { cle: 'exercices', libelle: 'Exercices' },
  { cle: 'projet', libelle: 'Projet' },
  { cle: 'lecture', libelle: 'Lecture' },
]);

export function estTypeDevoir(type) {
  return TYPES_DEVOIR.some((t) => t.cle === type);
}

export function libelleTypeDevoir(type) {
  return TYPES_DEVOIR.find((t) => t.cle === type)?.libelle || type || '';
}
