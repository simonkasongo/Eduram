import {
  messagesPour,
  notificationsPour,
  annoncesPour,
  compterNonLues,
  EVENEMENT_NON_LUS,
  signalerNonLusModifies,
} from './communication';

const utilisateur = { id: 5, role: 'parent' };

test('messagesPour filtre par expéditeur, destinataire ou rôle', () => {
  const messages = [
    { id: 1, expediteurId: 5, destinataireId: 2 },
    { id: 2, expediteurId: 1, destinataireId: 5 },
    { id: 3, expediteurId: 1, destinataireId: null, destinataireRole: 'parent' },
    { id: 4, expediteurId: 1, destinataireId: 9, destinataireRole: 'eleve' },
  ];
  expect(messagesPour(utilisateur, messages).map((m) => m.id)).toEqual([1, 2, 3]);
});

test('notificationsPour filtre par utilisateur', () => {
  const notifications = [
    { id: 1, utilisateurId: 5, lu: false },
    { id: 2, utilisateurId: 8, lu: true },
  ];
  expect(notificationsPour(utilisateur, notifications)).toHaveLength(1);
});

test('annoncesPour filtre par rôle et trie les épinglées', () => {
  const annonces = [
    {
      id: 1,
      rolesCibles: ['parent'],
      epinglee: false,
      datePublication: '2025-10-01',
    },
    {
      id: 2,
      rolesCibles: ['parent', 'enseignant'],
      epinglee: true,
      datePublication: '2025-09-01',
    },
    {
      id: 3,
      rolesCibles: ['enseignant'],
      epinglee: false,
      datePublication: '2025-10-02',
    },
  ];
  expect(annoncesPour(utilisateur, annonces).map((a) => a.id)).toEqual([2, 1]);
});

test('compterNonLues compte les notifications non lues', () => {
  expect(
    compterNonLues([
      { lu: false },
      { lu: true },
      { lu: false },
    ])
  ).toBe(2);
});

test('signalerNonLusModifies émet l’événement écouté par la navigation', () => {
  const ecouteur = jest.fn();
  window.addEventListener(EVENEMENT_NON_LUS, ecouteur);
  signalerNonLusModifies();
  window.removeEventListener(EVENEMENT_NON_LUS, ecouteur);
  expect(ecouteur).toHaveBeenCalledTimes(1);
});
