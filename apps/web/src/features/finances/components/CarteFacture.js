import PropTypes from 'prop-types';
import { DEVISES, formaterMontant } from '../../../shared/rbac';
import { Badge, DataTable } from '../../../shared/components/ui';
import TableauPaiements from './TableauPaiements';
import { formaterDate } from '../../../shared/utils/dates';
import './CarteFacture.css';

const STATUTS = {
  solde: { libelle: 'Soldée', ton: 'success' },
  partiel: { libelle: 'Paiement partiel', ton: 'warning' },
  impaye: { libelle: 'Impayée', ton: 'danger' },
};
const STATUTS_TRIMESTRE = { solde: 'Payé', partiel: 'Partiel', impaye: 'À payer' };

const ORDINAUX = { 1: '1er', 2: '2e', 3: '3e' };

/** Minerval annuel réparti en trois trimestres ; les paiements couvrent le premier d'abord. */
function TableauTrimestres({ trimestres, devise }) {
  const montant = (champ) => (t) => formaterMontant(t[champ], devise);
  return (
    <DataTable
      caption="Minerval par trimestre"
      dense
      rowKey="numero"
      rows={trimestres}
      columns={[
        {
          key: 'trimestre',
          header: 'Trimestre',
          primary: true,
          nowrap: true,
          render: (t) => `${ORDINAUX[t.numero]} trimestre`,
        },
        { key: 'echeance', header: 'À payer avant le', render: (t) => formaterDate(t.dateEcheance) },
        { key: 'du', header: 'Montant', align: 'right', nowrap: true, render: montant('montantDu') },
        { key: 'paye', header: 'Payé', align: 'right', nowrap: true, render: montant('montantPaye') },
        { key: 'solde', header: 'Reste', align: 'right', nowrap: true, render: montant('solde') },
        {
          key: 'statut',
          header: 'Statut',
          render: (t) => (
            <Badge tone={STATUTS[t.statut]?.ton || 'neutral'}>{STATUTS_TRIMESTRE[t.statut]}</Badge>
          ),
        },
      ]}
    />
  );
}

TableauTrimestres.propTypes = {
  trimestres: PropTypes.arrayOf(PropTypes.object).isRequired,
  devise: PropTypes.string.isRequired,
};

/**
 * Une facture dans sa devise et les paiements déjà enregistrés, avec un
 * emplacement libre (children) pour un complément d'information.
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
            {facture.trimestres?.length
              ? 'Payable en 3 trimestres'
              : `Échéance : ${formaterDate(facture.dateEcheance, 'long')}`}{' '}
            · facturé en {devise}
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

      {facture.trimestres?.length > 0 && (
        <div className="carte-facture-trimestres">
          <TableauTrimestres trimestres={facture.trimestres} devise={devise} />
        </div>
      )}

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
    trimestres: PropTypes.array,
    paiements: PropTypes.array,
  }).isRequired,
  children: PropTypes.node,
};

export default CarteFacture;
