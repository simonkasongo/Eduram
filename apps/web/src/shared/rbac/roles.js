/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src — ne pas modifier ici.
 */
/** Rôles métier Eduram - source de vérité partagée front + API. */
export const ROLES = Object.freeze({
  ELEVE: 'eleve',
  PARENT: 'parent',
  ENSEIGNANT: 'enseignant',
  SECRETAIRE: 'secretaire',
  ECONOME: 'econome',
  PREFET_ETUDES: 'prefet_etudes',
  DIRECTEUR_DISCIPLINE: 'directeur_discipline',
  DIRECTEUR: 'directeur',
  SUPER_ADMIN: 'super_admin',
});

export const LIBELLES_ROLES = Object.freeze({
  [ROLES.ELEVE]: 'Élève',
  [ROLES.PARENT]: 'Parent',
  [ROLES.ENSEIGNANT]: 'Enseignant',
  [ROLES.SECRETAIRE]: 'Secrétaire',
  [ROLES.ECONOME]: 'Économe',
  [ROLES.PREFET_ETUDES]: 'Directeur des études',
  [ROLES.DIRECTEUR_DISCIPLINE]: 'Directeur de discipline',
  [ROLES.DIRECTEUR]: 'Directeur',
  [ROLES.SUPER_ADMIN]: 'Super administrateur',
});

/** Rôles administratifs créables par l’école (hors enseignant). */
export const ROLES_ADMIN_ECOLE = Object.freeze([
  ROLES.SECRETAIRE,
  ROLES.ECONOME,
  ROLES.PREFET_ETUDES,
  ROLES.DIRECTEUR_DISCIPLINE,
]);

export const TOUS_LES_ROLES = Object.freeze(Object.values(ROLES));

export function estRoleValide(role) {
  return TOUS_LES_ROLES.includes(role);
}
