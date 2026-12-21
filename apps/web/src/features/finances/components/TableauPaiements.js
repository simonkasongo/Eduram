import PropTypes from 'prop-types';
import {
  formaterMontant,
  libelleMethodePaiement,
  libelleOperateur,
} from '../../../shared/rbac';
import { DataTable } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './TableauPaiements.css';

/** Paiements déjà enregistrés pour une facture (consultation seule). */
function TableauPaiements({ lignes }) {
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
      montant: PropTypes.number.isRequired,
      devise: PropTypes.string.isRequired,
      tauxApplique: PropTypes.number,
      montantEquivalent: PropTypes.number,
      deviseImputation: PropTypes.string,
    })
  ).isRequired,
};

export default TableauPaiements;
