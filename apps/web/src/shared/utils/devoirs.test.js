import { statutSoumissionPour, tauxDeRendu, AUJOURDHUI_DEMO } from './devoirs';

const devoir = { id: 1, dateLimite: '2025-10-10' };
const devoirFutur = { id: 2, dateLimite: '2025-12-01' };

test('statutSoumissionPour déduit non_rendu après la date limite', () => {
  expect(statutSoumissionPour(devoir, 9, []).statut).toBe('non_rendu');
  expect(AUJOURDHUI_DEMO).toBe('2025-10-20');
});

test('statutSoumissionPour déduit a_rendre avant la date limite', () => {
  expect(statutSoumissionPour(devoirFutur, 9, []).statut).toBe('a_rendre');
});

test('statutSoumissionPour utilise une soumission existante', () => {
  const soumissions = [
    { devoirId: 1, eleveId: 9, statut: 'rendu', noteObtenue: 15, dateSoumission: '2025-10-09' },
  ];
  expect(statutSoumissionPour(devoir, 9, soumissions)).toMatchObject({
    statut: 'rendu',
    noteObtenue: 15,
  });
});

test('tauxDeRendu calcule le pourcentage de rendus', () => {
  const soumissions = [
    { devoirId: 1, eleveId: 1, statut: 'rendu' },
    { devoirId: 1, eleveId: 2, statut: 'retard' },
  ];
  expect(tauxDeRendu(devoir, [1, 2, 3, 4], soumissions)).toBe(50);
});
