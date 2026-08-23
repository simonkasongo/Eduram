import { calculerTotauxFactures, calculerRevenuEduram } from './finances';

test('calculerTotauxFactures additionne les montants', () => {
  const totaux = calculerTotauxFactures([
    { montantDu: 50, montantPaye: 50, solde: 0 },
    { montantDu: 200, montantPaye: 80, solde: 120 },
  ]);
  expect(totaux).toEqual({ montantDu: 250, montantPaye: 130, solde: 120 });
});

test('calculerRevenuEduram multiplie prix et effectif', () => {
  expect(
    calculerRevenuEduram({ prixParEleve: 30, nombreElevesFactures: 10 })
  ).toBe(300);
});

test('calculerRevenuEduram retourne 0 sans abonnement', () => {
  expect(calculerRevenuEduram(null)).toBe(0);
});
