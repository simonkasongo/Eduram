import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agregerBulletin,
  calculerPlaces,
  mentionPour,
  pourcentage,
  CATEGORIES_BRANCHES,
} from './bulletin.js';

test('les cotes sont ramenées au maximum officiel de la branche', () => {
  // 45 sur 60 en cumulé, pour une branche cotée sur 40 : 30 points attendus.
  const resultat = agregerBulletin([
    {
      coursId: 1,
      coursNom: 'Mathématiques',
      categorie: CATEGORIES_BRANCHES.PRINCIPALE,
      maximaPeriode: 40,
      pointsObtenus: 15,
      pointsMax: 20,
    },
    {
      coursId: 1,
      coursNom: 'Mathématiques',
      categorie: CATEGORIES_BRANCHES.PRINCIPALE,
      maximaPeriode: 40,
      pointsObtenus: 30,
      pointsMax: 40,
    },
  ]);

  assert.equal(resultat.lignes.length, 1);
  assert.equal(resultat.lignes[0].points, 30);
  assert.equal(resultat.lignes[0].maxima, 40);
  assert.equal(resultat.total, 30);
  assert.equal(resultat.maxima, 40);
  assert.equal(resultat.pourcentage, 75);
});

test('une évaluation non publiée reste hors du bulletin', () => {
  const resultat = agregerBulletin([
    {
      coursId: 1,
      coursNom: 'Français',
      maximaPeriode: 20,
      pointsObtenus: 18,
      pointsMax: 20,
      publie: true,
    },
    {
      coursId: 2,
      coursNom: 'Anglais',
      maximaPeriode: 20,
      pointsObtenus: 4,
      pointsMax: 20,
      publie: false,
    },
  ]);

  assert.equal(resultat.lignes.length, 1);
  assert.equal(resultat.lignes[0].coursNom, 'Français');
});

test('un bulletin sans évaluation ne divise pas par zéro', () => {
  const resultat = agregerBulletin([]);
  assert.equal(resultat.total, 0);
  assert.equal(resultat.maxima, 0);
  assert.equal(resultat.pourcentage, 0);
  assert.equal(resultat.reussi, false);
});

test('le seuil de réussite est atteint à 50 %', () => {
  const resultat = agregerBulletin([
    { coursId: 1, coursNom: 'Physique', maximaPeriode: 20, pointsObtenus: 10, pointsMax: 20 },
  ]);
  assert.equal(resultat.pourcentage, 50);
  assert.equal(resultat.reussi, true);
});

test('les élèves à égalité partagent la même place', () => {
  const places = calculerPlaces([
    { eleveId: 1, total: 180 },
    { eleveId: 2, total: 200 },
    { eleveId: 3, total: 180 },
    { eleveId: 4, total: 150 },
  ]);

  assert.equal(places[0].eleveId, 2);
  assert.equal(places[0].place, 1);
  assert.equal(places[1].place, 2);
  assert.equal(places[2].place, 2);
  // La place suivante tient compte des ex æquo : le quatrième est 4e, pas 3e.
  assert.equal(places[3].place, 4);
  assert.equal(places[3].effectif, 4);
});

test('les mentions suivent les paliers officiels', () => {
  assert.equal(mentionPour(95).cle, 'excellent');
  assert.equal(mentionPour(80).cle, 'tres_bien');
  assert.equal(mentionPour(70).cle, 'bien');
  assert.equal(mentionPour(60).cle, 'assez_bien');
  assert.equal(mentionPour(50).cle, 'satisfaisant');
  assert.equal(mentionPour(49.9).cle, 'insuffisant');
});

test('le pourcentage garde deux décimales', () => {
  assert.equal(pourcentage(1, 3), 33.33);
  assert.equal(pourcentage(0, 0), 0);
});
