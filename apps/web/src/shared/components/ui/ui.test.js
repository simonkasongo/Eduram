import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  Tabs,
} from '.';

describe('Field', () => {
  test('relie le libellé, l’aide et l’erreur au contrôle', () => {
    render(
      <Field label="Matricule" hint="Sur la carte d’élève" error="Matricule inconnu" required>
        <Input />
      </Field>
    );
    const champ = screen.getByLabelText(/Matricule/);
    expect(champ).toBeRequired();
    expect(champ).toHaveAttribute('aria-invalid', 'true');
    expect(champ).toHaveAccessibleDescription('Sur la carte d’élève Matricule inconnu');
  });

  test('conserve l’id fourni par la page', () => {
    render(
      <Field label="Nom">
        <Input id="nom-eleve" />
      </Field>
    );
    expect(screen.getByLabelText('Nom')).toHaveAttribute('id', 'nom-eleve');
  });
});

describe('Button', () => {
  test('rend un lien avec `to` et se désactive pendant le chargement', () => {
    render(
      <MemoryRouter>
        <Button to="/notes">Notes</Button>
        <Button loading>Enregistrer</Button>
      </MemoryRouter>
    );
    expect(screen.getByRole('link', { name: 'Notes' })).toHaveAttribute('href', '/notes');
    const bouton = screen.getByRole('button', { name: 'Enregistrer' });
    expect(bouton).toBeDisabled();
    expect(bouton).toHaveAttribute('type', 'button');
  });
});

describe('Alert', () => {
  test('annonce les erreurs immédiatement et les succès poliment', () => {
    render(
      <>
        <Alert tone="danger">Échec</Alert>
        <Alert tone="success">Enregistré</Alert>
      </>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Échec');
    expect(screen.getByRole('status')).toHaveTextContent('Enregistré');
  });
});

function OngletsTest() {
  const [valeur, setValeur] = useState('a');
  return (
    <Tabs
      label="Test"
      idPrefix="t"
      value={valeur}
      onChange={setValeur}
      tabs={[
        { id: 'a', label: 'Premier' },
        { id: 'b', label: 'Deuxième', count: 3 },
        { id: 'c', label: 'Troisième' },
      ]}
    />
  );
}

describe('Tabs', () => {
  test('se parcourt au clavier et ne garde qu’un onglet tabulable', () => {
    render(<OngletsTest />);
    const premier = screen.getByRole('tab', { name: 'Premier' });
    expect(premier).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Deuxième/ })).toHaveAttribute('tabindex', '-1');

    fireEvent.keyDown(premier, { key: 'ArrowRight' });
    const deuxieme = screen.getByRole('tab', { name: /Deuxième/ });
    expect(deuxieme).toHaveAttribute('aria-selected', 'true');
    expect(deuxieme).toHaveFocus();

    fireEvent.keyDown(deuxieme, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Troisième' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Troisième' }), { key: 'ArrowRight' });
    expect(premier).toHaveAttribute('aria-selected', 'true');
  });
});

describe('ConfirmDialog', () => {
  test('met le focus sur Annuler, confirme, et se ferme avec Échap', () => {
    const confirmer = jest.fn();
    const annuler = jest.fn();
    render(
      <ConfirmDialog
        open
        tone="danger"
        title="Retirer Amani ?"
        description="Action réversible."
        confirmLabel="Retirer"
        onConfirm={confirmer}
        onCancel={annuler}
      />
    );
    const dialogue = screen.getByRole('dialog', { name: 'Retirer Amani ?' });
    expect(dialogue).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Annuler' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(confirmer).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(annuler).toHaveBeenCalledTimes(1);
  });

  test('n’affiche rien quand il est fermé', () => {
    render(
      <ConfirmDialog open={false} title="X" onConfirm={() => {}} onCancel={() => {}} />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('DataTable', () => {
  const colonnes = [
    { key: 'nom', header: 'Nom' },
    { key: 'points', header: 'Points', align: 'right', render: (l) => `${l.points} / 20` },
  ];

  test('affiche les lignes avec le rendu personnalisé', () => {
    render(<DataTable columns={colonnes} rows={[{ id: 1, nom: 'Amani', points: 14 }]} rowKey="id" />);
    expect(screen.getByRole('columnheader', { name: 'Points' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '14 / 20' })).toHaveClass('ui-table-align-right');
  });

  test('affiche l’état vide quand il n’y a aucune ligne', () => {
    render(
      <DataTable
        columns={colonnes}
        rows={[]}
        rowKey="id"
        empty={<EmptyState title="Aucune note" />}
      />
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Aucune note')).toBeInTheDocument();
  });
});
