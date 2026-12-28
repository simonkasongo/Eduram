import test from 'node:test';
import assert from 'node:assert/strict';
import { estMinervalAnnuel, repartirMinerval } from './tranches.js';

const TRIMESTRES = [
  { Numero: 1, DateFin: '2025-12-20' },
  { Numero: 2, DateFin: '2026-03-31' },
  { Numero: 3, DateFin: '2026-07-15' },
];

test('seul le minerval annuel est réparti', () => {
  assert.equal(estMinervalAnnuel('Minerval (année complète)'), true);
  assert.equal(estMinervalAnnuel('Minerval 1er trimestre'), false);
  assert.equal(estMinervalAnnuel("Frais d'inscription"), false);
});

test('les paiements couvrent les trimestres dans l’ordre, au centime près', () => {
  const tranches = repartirMinerval(
    { MontantDu: 200, MontantPaye: 100, DateEcheance: '2026-06-30' },
    TRIMESTRES
  );
  assert.deepEqual(tranches.map((t) => t.MontantDu), [66.66, 66.66, 66.68]);
  assert.deepEqual(tranches.map((t) => t.MontantPaye), [66.66, 33.34, 0]);
  assert.deepEqual(tranches.map((t) => t.Statut), ['solde', 'partiel', 'impaye']);
  assert.deepEqual(tranches.map((t) => t.DateEcheance), ['2025-12-20', '2026-03-31', '2026-06-30']);
});

test('une facture soldée solde les trois trimestres, même sans dates de trimestre', () => {
  const tranches = repartirMinerval({ MontantDu: 100, MontantPaye: 100, DateEcheance: '2026-06-30' });
  assert.ok(tranches.every((t) => t.Statut === 'solde' && t.Solde === 0));
  assert.deepEqual(tranches.map((t) => t.DateEcheance), [null, null, '2026-06-30']);
});
