import { compterParStatut, calculerTauxPresence } from './presences';

const presences = [
  { statut: 'present' },
  { statut: 'absent' },
  { statut: 'retard' },
  { statut: 'absent_justifie' },
];

test('compterParStatut agrège les occurrences', () => {
  expect(compterParStatut(presences)).toEqual({
    present: 1,
    absent: 1,
    retard: 1,
    absent_justifie: 1,
  });
});

test('calculerTauxPresence compte présents et retards', () => {
  expect(calculerTauxPresence(presences)).toBe(50);
});

test('calculerTauxPresence retourne 100 si liste vide', () => {
  expect(calculerTauxPresence([])).toBe(100);
});
