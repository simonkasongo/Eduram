import { correspond } from './recherche';

test('ignore les accents, la casse et l’ordre des mots', () => {
  const champs = ['Thérèse', 'Mputu', null, 'caisse.boboto@eduram.cd'];
  expect(correspond('mputu therese', champs)).toBe(true);
  expect(correspond('  CAISSE ', champs)).toBe(true);
  expect(correspond('therese kabila', champs)).toBe(false);
});

test('une recherche vide garde tout', () => {
  expect(correspond('', ['Amani'])).toBe(true);
});
