import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROLES,
  PERMISSIONS,
  permissionsDuRole,
  roleAPermission,
  roleAAuMoinsUne,
  ACCES_ROUTES,
} from './index.js';

describe('permissionsDuRole', () => {
  it('retourne un tableau vide pour un rôle inconnu', () => {
    assert.deepEqual(permissionsDuRole('inconnu'), []);
  });

  it('donne au directeur la gestion de l’établissement', () => {
    assert.equal(roleAPermission(ROLES.DIRECTEUR, PERMISSIONS.ETABLISSEMENT_MANAGE), true);
  });

  it('interdit à l’élève d’écrire des notes', () => {
    assert.equal(roleAPermission(ROLES.ELEVE, PERMISSIONS.NOTES_WRITE), false);
  });

  it('autorise le parent à payer les frais', () => {
    assert.equal(roleAPermission(ROLES.PARENT, PERMISSIONS.FINANCES_PAY), true);
  });

  it('autorise l’enseignant à saisir notes et présences', () => {
    assert.equal(roleAPermission(ROLES.ENSEIGNANT, PERMISSIONS.NOTES_WRITE), true);
    assert.equal(roleAPermission(ROLES.ENSEIGNANT, PERMISSIONS.PRESENCES_WRITE), true);
  });

  it('donne toutes les permissions au super_admin', () => {
    const toutes = Object.values(PERMISSIONS);
    const possedees = permissionsDuRole(ROLES.SUPER_ADMIN);
    assert.equal(possedees.length, toutes.length);
    for (const p of toutes) {
      assert.equal(possedees.includes(p), true, `manque ${p}`);
    }
  });
});

describe('roleAAuMoinsUne', () => {
  it('autorise l’élève à accéder à /notes via NOTES_READ_OWN', () => {
    assert.equal(
      roleAAuMoinsUne(ROLES.ELEVE, ACCES_ROUTES['/notes']),
      true
    );
  });

  it('refuse l’accès finances_manage à l’enseignant', () => {
    assert.equal(
      roleAAuMoinsUne(ROLES.ENSEIGNANT, [PERMISSIONS.FINANCES_MANAGE]),
      false
    );
  });
});
