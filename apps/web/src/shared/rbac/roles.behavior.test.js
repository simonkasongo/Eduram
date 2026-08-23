import {
  ROLES,
  PERMISSIONS,
  ACCES_ROUTES,
  roleAPermission,
  roleAAuMoinsUne,
  ROLES_SAISIE_NOTES,
  ROLES_GESTION_FINANCES,
} from './index';

describe('comportement par rôle', () => {
  test('élève lit ses notes mais ne peut pas les saisir', () => {
    expect(roleAPermission(ROLES.ELEVE, PERMISSIONS.NOTES_READ_OWN)).toBe(true);
    expect(roleAPermission(ROLES.ELEVE, PERMISSIONS.NOTES_WRITE)).toBe(false);
    expect(ROLES_SAISIE_NOTES.includes(ROLES.ELEVE)).toBe(false);
  });

  test('enseignant peut saisir notes et présences, pas gérer finances', () => {
    expect(roleAPermission(ROLES.ENSEIGNANT, PERMISSIONS.NOTES_WRITE)).toBe(true);
    expect(roleAPermission(ROLES.ENSEIGNANT, PERMISSIONS.PRESENCES_WRITE)).toBe(true);
    expect(roleAPermission(ROLES.ENSEIGNANT, PERMISSIONS.FINANCES_MANAGE)).toBe(false);
    expect(roleAAuMoinsUne(ROLES.ENSEIGNANT, ACCES_ROUTES['/finances'])).toBe(false);
  });

  test('parent peut payer mais pas gérer l’établissement', () => {
    expect(roleAPermission(ROLES.PARENT, PERMISSIONS.FINANCES_PAY)).toBe(true);
    expect(roleAPermission(ROLES.PARENT, PERMISSIONS.ETABLISSEMENT_MANAGE)).toBe(false);
  });

  test('économe accède aux finances mais pas aux notes', () => {
    expect(roleAAuMoinsUne(ROLES.ECONOME, ACCES_ROUTES['/finances'])).toBe(true);
    expect(roleAAuMoinsUne(ROLES.ECONOME, ACCES_ROUTES['/notes'])).toBe(false);
    expect(ROLES_GESTION_FINANCES.includes(ROLES.ECONOME)).toBe(true);
  });

  test('directeur a une vue large mais pas la saisie des notes', () => {
    expect(roleAPermission(ROLES.DIRECTEUR, PERMISSIONS.ETABLISSEMENT_MANAGE)).toBe(true);
    expect(roleAPermission(ROLES.DIRECTEUR, PERMISSIONS.FINANCES_MANAGE)).toBe(true);
    expect(roleAPermission(ROLES.DIRECTEUR, PERMISSIONS.NOTES_WRITE)).toBe(false);
  });

  test('préfet peut saisir des notes', () => {
    expect(ROLES_SAISIE_NOTES.includes(ROLES.PREFET_ETUDES)).toBe(true);
    expect(roleAPermission(ROLES.PREFET_ETUDES, PERMISSIONS.NOTES_WRITE)).toBe(true);
  });

  test('super_admin possède toutes les permissions atomiques', () => {
    Object.values(PERMISSIONS).forEach((permission) => {
      expect(roleAPermission(ROLES.SUPER_ADMIN, permission)).toBe(true);
    });
  });
});
