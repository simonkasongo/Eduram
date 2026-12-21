import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  formaterMontant,
  libelleMethodePaiement,
  libelleOperateur,
} from '../../../shared/rbac';
import { imprimerRecu } from '../imprimerRecu';
import { Button, DataTable, useToast } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './TableauPaiements.css';

/** Encaissements d'une facture, avec réimpression du reçu. */
function TableauPaiements({ lignes }) {
  const [enCours, setEnCours] = useState(null);
  const toast = useToast();

  const imprimer = async (paiementId) => {
    setEnCours(paiementId);
    try {
      await imprimerRecu(paiementId);
    } catch (err) {
      toast.error(err.message, { title: 'Impression du reçu' });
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
      render: (l) =>
        l.recuNumero ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => imprimer(l.id)}
            loading={enCours === l.id}
            aria-label={`Imprimer le reçu ${l.recuNumero}`}
          >
            {l.recuNumero}
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <DataTable
      columns={colonnes}
      rows={lignes}
      pageSize={25}
      rowKey="id"
      dense
      caption="Encaissements"
      empty={<p className="tableau-paiements-vide">Aucun encaissement pour l’instant.</p>}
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
      montant: PropTypes.number.isRequired,
      devise: PropTypes.string.isRequired,
      tauxApplique: PropTypes.number,
      montantEquivalent: PropTypes.number,
      deviseImputation: PropTypes.string,
    })
  ).isRequired,
};

export default TableauPaiements;
