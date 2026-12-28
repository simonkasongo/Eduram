import { render, screen } from '@testing-library/react';
import App from './App';

test('affiche la marque Eduram dans la barre de navigation', () => {
  render(<App />);
  const brandElements = screen.getAllByText(/eduram/i);
  expect(brandElements.length).toBeGreaterThan(0);
});

test('affiche le titre principal de la page d’accueil', () => {
  render(<App />);
  const heading = screen.getByRole('heading', {
    level: 1,
    name: /de l’inscription à la proclamation des résultats/i,
  });
  expect(heading).toBeInTheDocument();
});
