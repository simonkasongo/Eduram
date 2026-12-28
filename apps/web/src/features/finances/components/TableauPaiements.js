import { useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import {
  formaterMontant,
  libelleMethodePaiement,
  libelleOperateur,
} from '../../../shared/rbac';
import { Button, DataTable, useToast } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './TableauPaiements.css';

/** Paiements déjà enregistrés pour une facture, avec impression du reçu. */
function TableauPaiements({ lignes }) {
  const toast = useToast();
  const [enCours, setEnCours] = useState(null);

  const imprimerRecu = async (paiement) => {
    // Ouverte dès le clic : après l'attente du serveur, le navigateur la bloquerait.
    const fenetre = window.open('', '_blank');
    if (!fenetre) {
      toast.error('Autorisez les fenêtres surgissantes pour imprimer le reçu.');
      return;
    }
    setEnCours(paiement.id);
    try {
      const html = await eduramApi.finances.recu(paiement.id);
      fenetre.document.open();
      fenetre.document.write(html);
      fenetre.document.close();
      fenetre.focus();
      fenetre.print();
    } catch (err) {
      fenetre.close();
      toast.error(err.message, { title: 'Impression impossible' });
    } finally {
      setEnCours(null);
    }
  };

  const colonnes = [
    { key: 'date', header: 'Date', render: (l) => formaterDate(l.date), nowrap: true },
    {
      key: 'methode',
      header: 'Méthode',
      render: (l) =>
        `${libelleMethodePaiement(l.methode)}${l.operateur ? ` (${libelleOperateur(l.operateur)})` : ''}`,
    },
    {
      key: 'montant',
      header: 'Montant',
      align: 'right',
      render: (l) => (
        <>
          <span className="tableau-paiements-montant">{formaterMontant(l.montant, l.devise)}</span>
          {l.tauxApplique != null && l.montantEquivalent != null && (
            <span className="tableau-paiements-equivalent">
              soit {formaterMontant(l.montantEquivalent, l.deviseImputation)} au taux de{' '}
              {Number(l.tauxApplique).toLocaleString('fr-FR')}
            </span>
          )}
        </>
      ),
    },
    {
      key: 'recu',
      header: 'Reçu',
      align: 'right',
      nowrap: true,
      render: (l) => l.recuNumero || '-',
    },
    {
      key: 'actions',
      header: <span className="ui-visuellement-cache">Actions</span>,
      align: 'right',
      render: (l) =>
        l.recuNumero && l.statut === 'confirme' ? (
          <Button
            size="sm"
            variant="secondary"
            loading={enCours === l.id}
            disabled={enCours !== null}
            onClick={() => imprimerRecu(l)}
            aria-label={`Imprimer le reçu ${l.recuNumero}`}
          >
            Imprimer
          </Button>
        ) : null,
    },
  ];

  return (
    <DataTable
      columns={colonnes}
      rows={lignes}
      pageSize={25}
      rowKey="id"
      dense
      caption="Paiements enregistrés"
      empty={<p className="tableau-paiements-vide">Aucun paiement enregistré.</p>}
    />
  );
}

TableauPaiements.propTypes = {
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
      date: PropTypes.string,
      methode: PropTypes.string.isRequired,
      operateur: PropTypes.string,
      recuNumero: PropTypes.string,
      statut: PropTypes.string,
      montant: PropTypes.number.isRequired,
      devise: PropTypes.string.isRequired,
      tauxApplique: PropTypes.number,
      montantEquivalent: PropTypes.number,
      deviseImputation: PropTypes.string,
    })
  ).isRequired,
};

export default TableauPaiements;
