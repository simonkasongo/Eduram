import { calculerTotaux, calculerPourcentage, calculerClassement } from './notes';

const evaluations = [
  { eleveId: 1, pointsObtenus: 40, pointsMax: 60 },
  { eleveId: 1, pointsObtenus: 30, pointsMax: 40 },
  { eleveId: 2, pointsObtenus: 50, pointsMax: 60 },
];

test('calculerTotaux additionne points obtenus et max', () => {
  expect(calculerTotaux(evaluations.filter((e) => e.eleveId === 1))).toEqual({
    pointsObtenus: 70,
    pointsMax: 100,
  });
});

test('calculerPourcentage retourne 0 si pointsMax = 0', () => {
  expect(calculerPourcentage([])).toBe(0);
});

test('calculerPourcentage calcule le ratio', () => {
  expect(calculerPourcentage(evaluations.filter((e) => e.eleveId === 1))).toBe(70);
});

test('calculerClassement trie les élèves par pourcentage décroissant', () => {
  const classement = calculerClassement(evaluations, [1, 2]);
  expect(classement[0].eleveId).toBe(2);
  expect(classement[1].eleveId).toBe(1);
});
