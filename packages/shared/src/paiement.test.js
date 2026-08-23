import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertir,
  formaterMontant,
  numeroRecu,
  normaliserTelephoneRdc,
  telephoneRdcValide,
  DEVISES,
} from './paiement.js';

test('un paiement en francs est imputé en dollars au taux du jour', () => {
  assert.equal(convertir(280000, DEVISES.CDF, DEVISES.USD, 2800), 100);
});

test('une conversion vers le franc est arrondie à l’unité', () => {
  assert.equal(convertir(12.5, DEVISES.USD, DEVISES.CDF, 2850), 35625);
});

test('sans changement de devise le montant est intact', () => {
  assert.equal(convertir(150.75, DEVISES.USD, DEVISES.USD, 2800), 150.75);
});

test('un taux absent retombe sur le taux indicatif au lieu de rendre zéro', () => {
  const montant = convertir(28000, DEVISES.CDF, DEVISES.USD, null);
  assert.equal(montant, 10);
});

test('les montants en dollars gardent deux décimales, les francs aucune', () => {
  assert.match(formaterMontant(1234.5, DEVISES.USD), /^\$1[\s\u202f\u00a0]?234,50$/);
  assert.match(formaterMontant(1234.5, DEVISES.CDF), /^1[\s\u202f\u00a0]?235[\s\u202f\u00a0]?FC$/);
});

test('le numéro de reçu est séquentiel et lisible', () => {
  assert.equal(numeroRecu(2026, 123), 'EDU-2026-000123');
});

test('les numéros congolais sont normalisés au format international', () => {
  assert.equal(normaliserTelephoneRdc('0812345678'), '+243812345678');
  assert.equal(normaliserTelephoneRdc('+243 81 234 5678'), '+243812345678');
  assert.equal(normaliserTelephoneRdc('243812345678'), '+243812345678');
  assert.equal(normaliserTelephoneRdc('81 234 56 78'), '+243812345678');
});

test('un numéro incomplet est rejeté plutôt que tronqué', () => {
  assert.equal(normaliserTelephoneRdc('08123'), '');
  assert.equal(normaliserTelephoneRdc(''), '');
  assert.equal(normaliserTelephoneRdc(null), '');
  assert.equal(telephoneRdcValide('0812345678'), true);
  assert.equal(telephoneRdcValide('123'), false);
});
