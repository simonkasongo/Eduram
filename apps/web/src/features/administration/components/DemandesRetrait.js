import { useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import { formaterDate } from '../../../shared/utils/dates';
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Field,
  Modal,
  Textarea,
} from '../../../shared/components/ui';

/** Demandes des parents pour retirer un enfant de leur compte ; l'école accepte ou refuse. */
function DemandesRetrait({ demandes, onTraitee }) {
  const [decision, setDecision] = useState(null);
  const [commentaire, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  const ouvrir = (demande, statut) => {
    setCommentaire('');
    setErreur('');
    setDecision({ demande, statut });
  };

  const confirmer = async () => {
    setEnvoi(true);
    setErreur('');
    try {
      await eduramApi.parents.traiterRetrait(decision.demande.id, {
        statut: decision.statut,
        commentaire: commentaire.trim() || undefined,
      });
      const { demande, statut } = decision;
      setDecision(null);
      onTraitee(demande, statut);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const accepte = decision?.statut === 'acceptee';

  return (
    <section>
      <DataTable
        caption="Demandes de retrait en attente"
        rowKey="id"
        rows={demandes}
        columns={[
          { key: 'eleveNom', header: 'Enfant', primary: true },
          { key: 'classe', header: 'Classe', render: (d) => d.classeNom || '-' },
          {
            key: 'parent',
            header: 'Demandé par',
            render: (d) => [d.parentNom, d.lienParente && `(${d.lienParente})`].filter(Boolean).join(' '),
          },
          { key: 'telephone', header: 'Téléphone', nowrap: true, render: (d) => d.parentTelephone || '-' },
          { key: 'motif', header: 'Motif', render: (d) => d.motif || '-' },
          { key: 'date', header: 'Date', nowrap: true, render: (d) => formaterDate(d.dateDemande) },
          {
            key: 'actions',
            header: <span className="ui-visuellement-cache">Actions</span>,
            align: 'right',
            render: (d) => (
              <span className="comptes-retrait-actions">
                <Button size="sm" onClick={() => ouvrir(d, 'acceptee')}>
                  Accepter
                </Button>
                <Button size="sm" variant="secondary" onClick={() => ouvrir(d, 'refusee')}>
                  Refuser
                </Button>
              </span>
            ),
          },
        ]}
        empty={
          <EmptyState
            compact
            title="Aucune demande en attente"
            description="Quand un parent demande à retirer un enfant de son compte, sa demande apparaît ici."
          />
        }
      />

      <Modal
        open={Boolean(decision)}
        onClose={envoi ? () => {} : () => setDecision(null)}
        size="sm"
        title={
          decision
            ? `${accepte ? 'Accepter' : 'Refuser'} le retrait de ${decision.demande.eleveNom} ?`
            : ''
        }
        description={
          decision &&
          (accepte
            ? `${decision.demande.parentNom} ne verra plus les informations de cet enfant. Le dossier de l’élève n’est pas modifié.`
            : `L’enfant reste sur le compte de ${decision.demande.parentNom}.`)
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDecision(null)} disabled={envoi}>
              Annuler
            </Button>
            <Button variant={accepte ? 'primary' : 'danger'} onClick={confirmer} loading={envoi}>
              {accepte ? 'Accepter le retrait' : 'Refuser la demande'}
            </Button>
          </>
        }
      >
        {erreur && <Alert tone="danger">{erreur}</Alert>}
        <Field label="Message au parent (facultatif)">
          <Textarea
            rows={3}
            maxLength={300}
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
          />
        </Field>
      </Modal>
    </section>
  );
}

DemandesRetrait.propTypes = {
  demandes: PropTypes.arrayOf(PropTypes.object).isRequired,
  onTraitee: PropTypes.func.isRequired,
};

export default DemandesRetrait;
