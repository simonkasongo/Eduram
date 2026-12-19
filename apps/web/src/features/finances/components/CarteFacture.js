import PropTypes from 'prop-types';
import { DEVISES, formaterMontant, LIBELLES_DEVISES } from '../../../shared/rbac';
import TableauPaiements from './TableauPaiements';
import { formaterDate } from '../../../shared/utils/dates';
import './CarteFacture.css';

const LIBELLES_STATUT = {
  paye: 'Soldée',
  solde: 'Soldée',
  partiel: 'Paiement partiel',
  impaye: 'Impayée',
};

// Composant réutilisable : affiche une facture dans sa devise et laisse un
// emplacement libre (children) pour une action (formulaire de paiement).
function CarteFacture({ facture, libelleFrais, children }) {
  const libelle = libelleFrais || facture.fraisLibelle || 'Frais scolaire';
  const devise = facture.devise || DEVISES.USD;
  const paiements = facture.paiements || [];

  return (
    <div className="carte-facture">
      <div className="carte-facture-entete">
        <div>
          <span className="carte-facture-libelle">{libelle}</span>
          <p className="carte-facture-echeance">
            {facture.eleveNom ? `${facture.eleveNom} · ` : ''}
            Échéance : {formaterDate(facture.dateEcheance, 'long')}
          </p>
        </div>
        <div>
          <span className={`carte-facture-badge carte-facture-badge-${facture.statut}`}>
            {LIBELLES_STATUT[facture.statut] || facture.statut}
          </span>
          <span className="carte-facture-devise">
            Facturé en {devise} — {LIBELLES_DEVISES[devise] || devise}
          </span>
        </div>
      </div>

      <div className="carte-facture-montants">
        <div className="carte-facture-montant">
          <span className="carte-facture-valeur">{formaterMontant(facture.montantDu, devise)}</span>
          <span className="carte-facture-label">Montant dû</span>
        </div>
        <div className="carte-facture-montant">
          <span className="carte-facture-valeur">
            {formaterMontant(facture.montantPaye, devise)}
          </span>
          <span className="carte-facture-label">Déjà payé</span>
        </div>
        <div className="carte-facture-montant">
          <span className="carte-facture-valeur">{formaterMontant(facture.solde, devise)}</span>
          <span className="carte-facture-label">Solde restant</span>
        </div>
      </div>

      {paiements.length > 0 && (
        <div className="carte-facture-paiements">
          <p className="carte-facture-paiements-titre">Encaissements</p>
          <TableauPaiements lignes={paiements} />
        </div>
      )}

      {children && <div className="carte-facture-pied">{children}</div>}
    </div>
  );
}

CarteFacture.propTypes = {
  facture: PropTypes.shape({
    dateEcheance: PropTypes.string,
    statut: PropTypes.string.isRequired,
    devise: PropTypes.string,
    eleveNom: PropTypes.string,
    fraisLibelle: PropTypes.string,
    montantDu: PropTypes.number.isRequired,
    montantPaye: PropTypes.number.isRequired,
    solde: PropTypes.number.isRequired,
    paiements: PropTypes.array,
  }).isRequired,
  libelleFrais: PropTypes.string,
  children: PropTypes.node,
};

export default CarteFacture;
