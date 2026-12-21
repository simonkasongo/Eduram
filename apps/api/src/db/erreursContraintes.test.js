import test from 'node:test';
import assert from 'node:assert/strict';
import { estDoublon, traduireErreurContrainte } from './erreursContraintes.js';

test('PostgreSQL : doublon nommé, valeur refusée, référence invalide', () => {
  const doublon = { code: '23505', constraint: 'UQ_Eleve_Matricule' };
  assert.deepEqual(traduireErreurContrainte(doublon), {
    status: 409,
    message: 'Un élève de l’école a déjà ce matricule.',
  });
  assert.ok(estDoublon(doublon, 'UQ_Eleve_Matricule'));
  assert.ok(!estDoublon(doublon, 'UX_Paiement_Recu'));
  assert.equal(traduireErreurContrainte({ code: '23514', constraint: 'CK_Eval_Points' }).status, 400);
  assert.equal(traduireErreurContrainte({ code: '23503' }).status, 400);
  assert.equal(traduireErreurContrainte({ code: '23505', constraint: 'Inconnue' }).status, 409);
});

test('SQL Server : le nom de l’index est lu dans le message ODBC', () => {
  const err = {
    message: '[odbc] Error executing the sql statement',
    odbcErrors: [
      {
        code: 2601,
        message:
          "Cannot insert duplicate key row in object 'dbo.Paiement' with unique index 'UX_Paiement_Recu'.",
      },
    ],
  };
  assert.ok(estDoublon(err, 'UX_Paiement_Recu'));
  assert.equal(traduireErreurContrainte(err).message, 'Ce numéro de reçu est déjà utilisé.');
});

test('une erreur ordinaire n’est pas prise pour une contrainte', () => {
  assert.equal(traduireErreurContrainte(new Error('connexion perdue')), null);
});
