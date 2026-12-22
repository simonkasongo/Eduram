/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
 */
/**
 * Dates importantes de l'agenda : chaque catégorie a sa couleur, reprise
 * en fond des jours concernés.
 */
export const CATEGORIES_EVENEMENT = Object.freeze([
  { value: 'conge', label: 'Congé / vacances' },
  { value: 'ferie', label: 'Jour férié' },
  { value: 'examen', label: 'Examens / interrogations' },
  { value: 'epst', label: 'Calendrier officiel EPST' },
  { value: 'reunion', label: 'Réunion' },
  { value: 'evenement', label: 'Événement de l’établissement' },
  { value: 'administratif', label: 'Échéance administrative' },
]);

export const PUBLICS_EVENEMENT = Object.freeze([
  { value: 'tous', label: 'Tout l’établissement' },
  { value: 'personnel', label: 'Personnel uniquement' },
  { value: 'classe', label: 'Une classe' },
]);

export function estCategorieEvenement(valeur) {
  return CATEGORIES_EVENEMENT.some((c) => c.value === valeur);
}

export function libelleCategorieEvenement(valeur) {
  return CATEGORIES_EVENEMENT.find((c) => c.value === valeur)?.label || valeur;
}

export function libellePublicEvenement(valeur) {
  return PUBLICS_EVENEMENT.find((p) => p.value === valeur)?.label || valeur;
}
