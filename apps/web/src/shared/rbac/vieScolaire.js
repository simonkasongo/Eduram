/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src — ne pas modifier ici.
 */
/** Vocabulaire commun des justifications d'absence et de la réinscription. */

export const CATEGORIES_JUSTIFICATION = Object.freeze([
  { cle: 'maladie', libelle: 'Maladie', pieceRecommandee: true },
  { cle: 'deuil', libelle: 'Deuil familial', pieceRecommandee: false },
  { cle: 'voyage', libelle: 'Voyage familial', pieceRecommandee: false },
  { cle: 'rendez_vous', libelle: 'Rendez-vous médical', pieceRecommandee: true },
  { cle: 'obligation_familiale', libelle: 'Obligation familiale', pieceRecommandee: false },
  { cle: 'transport', libelle: 'Problème de transport', pieceRecommandee: false },
  { cle: 'autre', libelle: 'Autre motif', pieceRecommandee: false },
]);

export const STATUTS_JUSTIFICATION = Object.freeze({
  EN_ATTENTE: 'en_attente',
  ACCEPTEE: 'acceptee',
  REFUSEE: 'refusee',
});

export const LIBELLES_STATUTS_JUSTIFICATION = Object.freeze({
  [STATUTS_JUSTIFICATION.EN_ATTENTE]: 'En attente de validation',
  [STATUTS_JUSTIFICATION.ACCEPTEE]: 'Acceptée',
  [STATUTS_JUSTIFICATION.REFUSEE]: 'Refusée',
});

export const STATUTS_REINSCRIPTION = Object.freeze({
  EN_ATTENTE: 'en_attente',
  CONFIRMEE: 'confirmee',
  VALIDEE: 'validee',
  REFUSEE: 'refusee',
  ABANDON: 'abandon',
});

export const LIBELLES_STATUTS_REINSCRIPTION = Object.freeze({
  [STATUTS_REINSCRIPTION.EN_ATTENTE]: 'À confirmer par le tuteur',
  [STATUTS_REINSCRIPTION.CONFIRMEE]: 'Confirmée, en attente de l’école',
  [STATUTS_REINSCRIPTION.VALIDEE]: 'Validée par l’école',
  [STATUTS_REINSCRIPTION.REFUSEE]: 'Refusée',
  [STATUTS_REINSCRIPTION.ABANDON]: 'Départ de l’établissement',
});

export function libelleCategorieJustification(cle) {
  return CATEGORIES_JUSTIFICATION.find((c) => c.cle === cle)?.libelle || cle;
}

export function libelleStatutJustification(statut) {
  return LIBELLES_STATUTS_JUSTIFICATION[statut] || statut;
}

export function libelleStatutReinscription(statut) {
  return LIBELLES_STATUTS_REINSCRIPTION[statut] || statut;
}

/**
 * Statuts proposés à l'appel. « Absence justifiée » n'y figure pas : elle
 * résulte de la validation d'une justification par le secrétariat.
 */
export const STATUTS_PRESENCE_APPEL = Object.freeze([
  { cle: 'present', libelle: 'Présent' },
  { cle: 'retard', libelle: 'En retard' },
  { cle: 'absent', libelle: 'Absent' },
]);

export function estStatutPresenceAppel(statut) {
  return STATUTS_PRESENCE_APPEL.some((s) => s.cle === statut);
}
