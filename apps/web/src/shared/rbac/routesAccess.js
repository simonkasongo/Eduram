/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
 */
import { ROLES } from './roles';
import { PERMISSIONS } from './permissions';

/**
 * Accès frontend par route - consommé par RouteProtegee.
 * Une route est accessible si l'utilisateur a AU MOINS une des permissions listées.
 */
export const ACCES_ROUTES = Object.freeze({
  '/tableau-de-bord': [PERMISSIONS.DASHBOARD_VIEW],
  '/notes': [
    PERMISSIONS.NOTES_READ,
    PERMISSIONS.NOTES_READ_OWN,
    PERMISSIONS.NOTES_WRITE,
  ],
  '/devoirs': [
    PERMISSIONS.DEVOIRS_READ,
    PERMISSIONS.DEVOIRS_READ_OWN,
    PERMISSIONS.DEVOIRS_WRITE,
  ],
  '/presences': [
    PERMISSIONS.PRESENCES_READ,
    PERMISSIONS.PRESENCES_READ_OWN,
    PERMISSIONS.PRESENCES_WRITE,
  ],
  '/communication': [
    PERMISSIONS.COMMUNICATION_READ,
    PERMISSIONS.COMMUNICATION_WRITE,
  ],
  '/finances': [
    PERMISSIONS.FINANCES_READ,
    PERMISSIONS.FINANCES_READ_OWN,
    PERMISSIONS.FINANCES_PAY,
    PERMISSIONS.FINANCES_MANAGE,
  ],
  '/agenda': [
    PERMISSIONS.AGENDA_READ,
    PERMISSIONS.AGENDA_READ_OWN,
    PERMISSIONS.AGENDA_WRITE,
  ],
  '/ressources': [
    PERMISSIONS.RESSOURCES_READ,
    PERMISSIONS.RESSOURCES_WRITE,
  ],
  '/discipline': [
    PERMISSIONS.SOI_READ,
    PERMISSIONS.SOI_READ_OWN,
    PERMISSIONS.SOI_WRITE,
    PERMISSIONS.SOI_MANAGE,
  ],
  '/bulletins': [
    PERMISSIONS.BULLETINS_READ_OWN,
    PERMISSIONS.BULLETINS_READ,
    PERMISSIONS.BULLETINS_GENERER,
  ],
  '/absences': [
    PERMISSIONS.ABSENCES_JUSTIFIER,
    PERMISSIONS.ABSENCES_VALIDER,
  ],
  '/reinscription': [
    PERMISSIONS.REINSCRIPTION_SUBMIT,
    PERMISSIONS.REINSCRIPTION_MANAGE,
  ],
  '/mes-enfants': [PERMISSIONS.ENFANTS_RATTACHER],
  '/administration/comptes': [
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ELEVES_WRITE,
    PERMISSIONS.ENSEIGNANTS_WRITE,
  ],
  '/administration/modules': [PERMISSIONS.MODULES_MANAGE],
  '/administration/demandes': [PERMISSIONS.PLATEFORME_MANAGE],
  '/enseignants': [
    PERMISSIONS.ENSEIGNANTS_READ,
    PERMISSIONS.ENSEIGNANTS_WRITE,
  ],
});

/** Rôles autorisés à saisir des notes (enseignant + directeur des études). */
export const ROLES_SAISIE_NOTES = Object.freeze([
  ROLES.ENSEIGNANT,
  ROLES.PREFET_ETUDES,
]);

/** Rôles autorisés à gérer les finances de l'école. */
export const ROLES_GESTION_FINANCES = Object.freeze([
  ROLES.ECONOME,
  ROLES.DIRECTEUR,
  ROLES.PREFET_ETUDES,
  ROLES.SUPER_ADMIN,
]);