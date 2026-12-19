import PropTypes from 'prop-types';
import { DEVISES, formaterMontant } from '../../../shared/rbac';
import { Badge } from '../../../shared/components/ui';
import TableauPaiements from './TableauPaiements';
import { formaterDate } from '../../../shared/utils/dates';
import './CarteFacture.css';

const STATUTS = {
  paye: { libelle: 'Soldée', ton: 'success' },
  solde: { libelle: 'Soldée', ton: 'success' },
  partiel: { libelle: 'Paiement partiel', ton: 'warning' },
  impaye: { libelle: 'Impayée', ton: 'danger' },
};

/**
 * Une facture dans sa devise, ses encaissements, et un emplacement libre
 * (children) pour une action comme le formulaire d'encaissement.
 */
function CarteFacture({ facture, children }) {
  const devise = facture.devise || DEVISES.USD;
  const statut = STATUTS[facture.statut] || { libelle: facture.statut, ton: 'neutral' };

  return (
    <article className="carte-facture">
      <header className="carte-facture-entete">
        <div>
          <h3 className="carte-facture-libelle">{facture.fraisLibelle || 'Frais scolaire'}</h3>
          <p className="carte-facture-echeance">
            Échéance : {formaterDate(facture.dateEcheance, 'long')} · facturé en {devise}
          </p>
        </div>
        <Badge tone={statut.ton}>{statut.libelle}</Badge>
      </header>

      <dl className="carte-facture-montants">
        <div>
          <dt>Montant dû</dt>
          <dd>{formaterMontant(facture.montantDu, devise)}</dd>
        </div>
        <div>
          <dt>Déjà payé</dt>
          <dd>{formaterMontant(facture.montantPaye, devise)}</dd>
        </div>
        <div className={facture.solde > 0 ? 'carte-facture-reste' : undefined}>
          <dt>Reste à payer</dt>
          <dd>{formaterMontant(facture.solde, devise)}</dd>
        </div>
      </dl>

      {facture.paiements?.length > 0 && (
        <div className="carte-facture-paiements">
          <TableauPaiements lignes={facture.paiements} />
        </div>
      )}

      {children && <div className="carte-facture-pied">{children}</div>}
    </article>
  );
}

CarteFacture.propTypes = {
  facture: PropTypes.shape({
    dateEcheance: PropTypes.string,
    statut: PropTypes.string.isRequired,
    devise: PropTypes.string,
    fraisLibelle: PropTypes.string,
    montantDu: PropTypes.number.isRequired,
    montantPaye: PropTypes.number.isRequired,
    solde: PropTypes.number.isRequired,
    paiements: PropTypes.array,
  }).isRequired,
  children: PropTypes.node,
};

export default CarteFacture;
