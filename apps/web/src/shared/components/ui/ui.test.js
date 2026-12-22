import { useState } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  Input,
  LoadingState,
  StatStrip,
  Tabs,
  ToastProvider,
  useToast,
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

  test('en mode compact, marque les cellules vides pour les masquer sur mobile', () => {
    render(
      <DataTable
        mobile="compact"
        columns={[colonnes[0], { key: 'option', header: 'Option', render: (l) => l.option || '-' }]}
        rows={[{ id: 1, nom: 'Amani' }, { id: 2, nom: 'Grâce', option: 'Commerciale' }]}
        rowKey="id"
      />
    );
    expect(screen.getByRole('cell', { name: '-' })).toHaveClass('ui-table-cellule-vide');
    expect(screen.getByRole('cell', { name: 'Commerciale' })).not.toHaveClass('ui-table-cellule-vide');
  });

  test('affiche les lignes avec le rendu personnalisé', () => {
    render(<DataTable columns={colonnes} rows={[{ id: 1, nom: 'Amani', points: 14 }]} rowKey="id" />);
    expect(screen.getByRole('columnheader', { name: 'Points' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '14 / 20' })).toHaveClass('ui-table-align-right');
  });

  test('prépare l’affichage en cartes sur mobile (intitulés et titre)', () => {
    render(
      <DataTable
        columns={[{ key: 'nom', header: 'Nom', primary: true }, ...colonnes.slice(1)]}
        rows={[{ id: 1, nom: 'Amani', points: 14 }]}
        rowKey="id"
      />
    );
    expect(screen.getByRole('cell', { name: 'Amani' })).toHaveClass('ui-table-cellule-principale');
    expect(screen.getByRole('cell', { name: '14 / 20' })).toHaveAttribute('data-label', 'Points');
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

describe('LoadingState', () => {
  test('annonce le chargement aux lecteurs d’écran', () => {
    render(<LoadingState label="Chargement des notes…" variant="table" />);
    const zone = screen.getByRole('status');
    expect(zone).toHaveAttribute('aria-busy', 'true');
    expect(zone).toHaveTextContent('Chargement des notes…');
  });
});

function Declencheur({ onPret }) {
  const toast = useToast();
  onPret(toast);
  return null;
}

function rendreToasts() {
  let api;
  render(
    <ToastProvider>
      <Declencheur
        onPret={(t) => {
          api = t;
        }}
      />
    </ToastProvider>
  );
  return () => api;
}

describe('Toasts', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('affiche une confirmation qui disparaît seule', () => {
    const toast = rendreToasts();
    act(() => {
      toast().success('Observation enregistrée.');
    });
    expect(screen.getByText('Observation enregistrée.')).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.queryByText('Observation enregistrée.')).not.toBeInTheDocument();
  });

  test('suspend la disparition au survol et se ferme au clic', () => {
    const toast = rendreToasts();
    act(() => {
      toast().error('Échec de l’envoi.');
    });
    const notification = screen.getByRole('alert');
    fireEvent.mouseEnter(notification);
    act(() => {
      jest.advanceTimersByTime(20000);
    });
    expect(screen.getByText('Échec de l’envoi.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }));
    expect(screen.queryByText('Échec de l’envoi.')).not.toBeInTheDocument();
  });

  test('ne duplique pas un message identique et limite le nombre affiché', () => {
    const toast = rendreToasts();
    act(() => {
      toast().info('Même message');
      toast().info('Même message');
    });
    expect(screen.getAllByText('Même message')).toHaveLength(1);

    act(() => {
      ['1', '2', '3', '4', '5'].forEach((n) => toast().info(`Message ${n}`));
    });
    expect(screen.queryByText('Message 1')).not.toBeInTheDocument();
    expect(screen.getByText('Message 5')).toBeInTheDocument();
  });
});

describe('StatStrip', () => {
  test('associe chaque valeur à son intitulé', () => {
    render(
      <StatStrip items={[{ key: 'solde', label: 'Reste à payer', value: '120 $', tone: 'warning' }]} />
    );
    expect(screen.getByRole('term')).toHaveTextContent('Reste à payer');
    expect(screen.getByRole('definition')).toHaveTextContent('120 $');
  });
});
