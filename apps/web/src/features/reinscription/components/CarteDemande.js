import PropTypes from 'prop-types';
import { libelleStatutReinscription, STATUTS_REINSCRIPTION } from '../../../shared/rbac';
import { formaterDate } from '../../../shared/utils/dates';

function CarteDemande({ demande, action = null }) {
  return (
    <article className={`reinscription-carte reinscription-carte-${demande.statut}`}>
      <div className="reinscription-carte-entete">
        <div>
          <h3 className="reinscription-carte-titre">{demande.eleveNom}</h3>
          <p className="reinscription-carte-meta">
            {demande.matricule ? `Matricule ${demande.matricule} · ` : ''}
            Classe actuelle : {demande.classeActuelle || '—'}
          </p>
        </div>
        <span className={`reinscription-badge reinscription-badge-${demande.statut}`}>
          {libelleStatutReinscription(demande.statut)}
        </span>
      </div>

      <p className="reinscription-carte-meta">
        {demande.campagneLibelle}
        {demande.dateFermeture
          ? ` · à confirmer avant le ${formaterDate(demande.dateFermeture, 'long')}`
          : ''}
      </p>

      {demande.classeSouhaitee && (
        <p className="reinscription-carte-meta">
          Classe souhaitée : {demande.classeSouhaitee}
        </p>
      )}
      {demande.commentaireParent && (
        <p className="reinscription-carte-commentaire">{demande.commentaireParent}</p>
      )}
      {demande.commentaireEcole && (
        <p className="reinscription-carte-commentaire">
          École : {demande.commentaireEcole}
        </p>
      )}
      {demande.statut === STATUTS_REINSCRIPTION.ABANDON && (
        <p className="reinscription-carte-commentaire">Départ annoncé par le tuteur.</p>
      )}
      {action}
    </article>
  );
}

CarteDemande.propTypes = {
  demande: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    eleveNom: PropTypes.string,
    matricule: PropTypes.string,
    classeActuelle: PropTypes.string,
    classeSouhaitee: PropTypes.string,
    statut: PropTypes.string,
    campagneLibelle: PropTypes.string,
    dateFermeture: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    commentaireParent: PropTypes.string,
    commentaireEcole: PropTypes.string,
  }).isRequired,
  action: PropTypes.node,
};

export default CarteDemande;
