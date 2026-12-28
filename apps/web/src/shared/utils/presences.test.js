import { compterParStatut, calculerTauxPresence, statutPourCreneau } from './presences';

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

describe('statutPourCreneau', () => {
  const maintenant = new Date(2026, 11, 16, 9, 30);
  const creneau = { attributionCoursId: 7, heureDebut: '08:00' };
  const statut = (date, extra = {}) =>
    statutPourCreneau({ creneau, date, presences: [], maintenant, ...extra });

  test('présent par défaut dès que le cours a commencé', () => {
    expect(statut('2026-12-15')).toBe('present');
    expect(statut('2026-12-16')).toBe('present');
    expect(statut('2026-12-16', { creneau: { ...creneau, heureDebut: '10:00' } })).toBeNull();
    expect(statut('2026-12-17')).toBeNull();
    expect(statut('2026-12-15', { sansClasse: true })).toBeNull();
  });

  test('le relevé du cours passe avant celui de la journée', () => {
    const jour = { DatePresence: '2026-12-15T00:00:00.000Z', AttributionCoursId: null, Statut: 'absent' };
    const autreCours = { ...jour, AttributionCoursId: 8, Statut: 'retard' };
    const ceCours = { ...jour, AttributionCoursId: 7, Statut: 'absent_justifie' };
    expect(statut('2026-12-15', { presences: [jour] })).toBe('absent');
    expect(statut('2026-12-15', { presences: [autreCours] })).toBe('present');
    expect(statut('2026-12-15', { presences: [jour, ceCours] })).toBe('absent_justifie');
    expect(statut('2026-12-14', { presences: [jour] })).toBe('present');
  });
});
