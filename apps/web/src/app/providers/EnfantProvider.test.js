import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { eduramApi } from '../../shared/api/eduramApi';
import { ToastProvider } from '../../shared/components/ui';
import MesEnfants from '../../features/parents/pages/MesEnfants';
import RouteProtegee from '../routes/RouteProtegee';
import { EnfantProvider, useEnfant } from './EnfantProvider';

let mockUtilisateur;
jest.mock('./AuthProvider', () => ({
  useAuth: () => ({
    estConnecte: Boolean(mockUtilisateur),
    chargement: false,
    utilisateur: mockUtilisateur,
  }),
}));
jest.mock('./ModulesProvider', () => ({ useModules: () => ({ routeActive: () => true }) }));

const LIGNES = [
  { Id: 11, Prenom: 'Aline', Nom: 'Banza', Matricule: 'A1' },
  { Id: 12, Prenom: 'Bruno', Nom: 'Banza', Matricule: 'B1' },
];

function PageNotes() {
  return <p>Notes de {useEnfant().enfant?.nom || 'personne'}</p>;
}

function application(chemin) {
  const page = (route, element) => (
    <Route path={route} element={<RouteProtegee>{element}</RouteProtegee>} />
  );
  return (
    <MemoryRouter initialEntries={[chemin]}>
      <ToastProvider>
        <EnfantProvider>
          <Routes>
            {page('/notes', <PageNotes />)}
            {page('/presences', <p>Page présences</p>)}
            {page('/agenda', <p>Page agenda</p>)}
            {page('/mes-enfants', <MesEnfants />)}
          </Routes>
        </EnfantProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  mockUtilisateur = { id: 1, role: 'parent', nom: 'Banza' };
  jest.spyOn(eduramApi.parents, 'mesEnfants').mockResolvedValue(LIGNES);
});

afterEach(() => jest.restoreAllMocks());

test('le parent choisit un enfant avant d’ouvrir la page demandée', async () => {
  render(application('/notes'));
  fireEvent.click(await screen.findByRole('button', { name: 'Bruno Banza' }));
  expect(await screen.findByText('Notes de Bruno Banza')).toBeInTheDocument();
});

test('le choix survit au rechargement, pas à la déconnexion ni au retrait de l’enfant', async () => {
  const choix = JSON.stringify({ parentId: 1, enfant: { id: 11, nom: 'Aline Banza' } });
  window.sessionStorage.setItem('eduram_enfant', choix);
  const premier = render(application('/notes'));
  expect(await screen.findByText('Notes de Aline Banza')).toBeInTheDocument();
  premier.unmount();

  eduramApi.parents.mesEnfants.mockResolvedValue([LIGNES[1]]);
  const second = render(application('/notes'));
  expect(await screen.findByRole('button', { name: 'Bruno Banza' })).toBeInTheDocument();
  second.unmount();

  mockUtilisateur = null;
  render(<EnfantProvider>{null}</EnfantProvider>);
  await waitFor(() => expect(window.sessionStorage.getItem('eduram_enfant')).toBeNull());
});

test('un autre parent ne reprend pas l’enfant choisi avant lui', async () => {
  const choix = JSON.stringify({ parentId: 2, enfant: { id: 99, nom: 'Autre Enfant' } });
  window.sessionStorage.setItem('eduram_enfant', choix);
  render(application('/notes'));
  expect(await screen.findByRole('button', { name: 'Aline Banza' })).toBeInTheDocument();
});

test('pour un parent, les présences renvoient à l’agenda ; le personnel garde sa page', async () => {
  const choix = JSON.stringify({ parentId: 1, enfant: { id: 11, nom: 'Aline Banza' } });
  window.sessionStorage.setItem('eduram_enfant', choix);
  const parent = render(application('/presences'));
  expect(await screen.findByText('Page agenda')).toBeInTheDocument();
  parent.unmount();

  mockUtilisateur = { id: 3, role: 'directeur', nom: 'Ilunga' };
  render(application('/presences'));
  expect(screen.getByText('Page présences')).toBeInTheDocument();
});
