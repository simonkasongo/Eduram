import test from 'node:test';
import assert from 'node:assert/strict';
import { rendreRecu } from './recu.js';

const PAIEMENT = {
  RecuNumero: 'EDU-2026-000123',
  DatePaiement: '2026-12-01',
  Montant: 140000,
  Devise: 'CDF',
  TauxApplique: 2800,
  MontantEquivalent: 50,
  Methode: 'especes',
  Reference: 'REF-1',
  FactureDevise: 'USD',
  MontantDu: 150,
  Solde: 100,
  FraisLibelle: 'Minerval',
  ElevePrenom: 'Grâce',
  EleveNom: 'Kabongo',
  EcoleNom: 'École <script>alert(1)</script>',
};

test('reçu : numéro, date et contre-valeur d’un paiement en francs', () => {
  const html = rendreRecu(PAIEMENT, new Date(2026, 11, 28));
  assert.match(html, /EDU-2026-000123/);
  assert.match(html, /Payé le 01\/12\/2026/);
  assert.match(html, /\$50,00 au taux de/);
  assert.match(html, /Reste à payer au 28\/12\/2026/);
  assert.match(html, /\$100,00/);
});

test('reçu : pas de contre-valeur quand les devises coïncident', () => {
  const html = rendreRecu({ ...PAIEMENT, Montant: 50, Devise: 'USD', TauxApplique: null });
  assert.doesNotMatch(html, /Montant imputé/);
});

test('reçu : les textes saisis par l’école sont échappés', () => {
  const html = rendreRecu(PAIEMENT);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});
