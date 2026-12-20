import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { erreursMotDePasse } from './MonCompte';
import RouteProtegee from '../../../app/routes/RouteProtegee';

jest.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: () => ({
    estConnecte: true,
    chargement: false,
    utilisateur: { id: 1, role: 'parent', nom: 'Banza', doitChangerMotDePasse: true },
  }),
}));

jest.mock('../../../app/providers/ModulesProvider', () => ({
  useModules: () => ({ routeActive: () => true }),
}));

test('erreursMotDePasse valide longueur, différence et confirmation', () => {
  expect(erreursMotDePasse({ actuel: '', nouveau: 'court', confirmation: 'x' })).toEqual({
    actuel: expect.any(String),
    nouveau: expect.stringMatching(/8 caractères/),
    confirmation: expect.any(String),
  });
  expect(
    erreursMotDePasse({ actuel: 'Demo123!', nouveau: 'Demo123!', confirmation: 'Demo123!' }).nouveau
  ).toMatch(/différent/);
  expect(
    erreursMotDePasse({ actuel: 'Demo123!', nouveau: 'une phrase longue', confirmation: 'une phrase longue' })
  ).toEqual({});
});

test('un mot de passe provisoire renvoie vers Mon compte', () => {
  render(
    <MemoryRouter initialEntries={['/notes']}>
      <Routes>
        <Route
          path="/notes"
          element={
            <RouteProtegee>
              <p>Page des notes</p>
            </RouteProtegee>
          }
        />
        <Route
          path="/mon-compte"
          element={
            <RouteProtegee>
              <p>Page mon compte</p>
            </RouteProtegee>
          }
        />
      </Routes>
    </MemoryRouter>
  );
  expect(screen.getByText('Page mon compte')).toBeInTheDocument();
  expect(screen.queryByText('Page des notes')).not.toBeInTheDocument();
});
