import {
  dateDuJourIso,
  formaterDate,
  formaterDateRelative,
  formaterNombre,
  lireJour,
  versValeurChampDate,
} from './dates';

// Intl insère des espaces insécables : on les normalise pour comparer.
const texte = (valeur) => valeur.replace(/[\u00a0\u202f]/g, ' ');

test('formaterDate lit le jour sans décalage de fuseau', () => {
  expect(texte(formaterDate('2026-10-14'))).toBe('14 oct. 2026');
  expect(texte(formaterDate('2026-10-14T00:00:00.000Z'))).toBe('14 oct. 2026');
  expect(lireJour('2026-10-14T00:00:00.000Z').getDate()).toBe(14);
});

test('formaterDate propose plusieurs styles', () => {
  expect(texte(formaterDate('2026-10-14', 'long'))).toBe('14 octobre 2026');
  expect(texte(formaterDate('2026-10-14', 'complet'))).toBe('mercredi 14 octobre 2026');
  expect(formaterDate('2026-10-14', 'numerique')).toBe('14/10/2026');
});

test('formaterDate renvoie un tiret pour une valeur absente ou illisible', () => {
  expect(formaterDate(null)).toBe('-');
  expect(formaterDate('')).toBe('-');
  expect(formaterDate('pas une date')).toBe('-');
  expect(formaterDate(undefined, 'court', '')).toBe('');
});

test('formaterDateRelative parle comme un humain', () => {
  const maintenant = new Date(2026, 9, 14, 9, 30);
  expect(formaterDateRelative('2026-10-14T08:00:00Z', maintenant)).toBe('Aujourd’hui');
  expect(formaterDateRelative('2026-10-13', maintenant)).toBe('Hier');
  expect(texte(formaterDateRelative('2026-09-02', maintenant))).toBe('2 sept.');
  expect(texte(formaterDateRelative('2025-09-02', maintenant))).toBe('2 sept. 2025');
});

test('dateDuJourIso utilise le jour local, pas le jour UTC', () => {
  expect(dateDuJourIso(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  expect(versValeurChampDate('2026-01-05T00:00:00.000Z')).toBe('2026-01-05');
  expect(versValeurChampDate(null)).toBe('');
});

test('formaterNombre utilise les séparateurs français', () => {
  expect(texte(formaterNombre(2850))).toBe('2 850');
  expect(formaterNombre(12.345)).toBe('12,35');
  expect(formaterNombre('abc')).toBe('-');
});
