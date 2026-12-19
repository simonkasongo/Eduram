import PropTypes from 'prop-types';
import { libelleCategorieSoi } from '../../../shared/rbac';
import { formaterDate } from '../../../shared/utils/dates';

function CarteObservation({ observation, avecEleve = true, action = null }) {
  return (
    <article className={`soi-carte soi-carte-${observation.categorie}`}>
      <div className="soi-carte-entete">
        <div>
          <span className={`soi-badge soi-badge-${observation.categorie}`}>
            {libelleCategorieSoi(observation.categorie)}
          </span>
          <h3 className="soi-carte-titre">{observation.descripteur}</h3>
        </div>
        <span className="soi-carte-date">{formaterDate(observation.dateObservation, 'long')}</span>
      </div>

      <p className="soi-carte-meta">
        {avecEleve && observation.eleveNom ? `${observation.eleveNom} · ` : ''}
        {observation.classeNom ? `${observation.classeNom} · ` : ''}
        {observation.lieu ? `${observation.lieu} · ` : ''}
        Constaté par {observation.auteurNom || 'personnel'}
      </p>

      {observation.commentaire && (
        <p className="soi-carte-commentaire">{observation.commentaire}</p>
      )}

      <div className="soi-carte-pied">
        <span className="soi-carte-partage">
          {observation.partageParent ? 'Tuteur informé' : 'Non partagé au tuteur'}
          {observation.partageEleve ? ' · Visible par l’élève' : ''}
        </span>
        {action}
      </div>
    </article>
  );
}

CarteObservation.propTypes = {
  observation: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    eleveNom: PropTypes.string,
    classeNom: PropTypes.string,
    descripteur: PropTypes.string,
    categorie: PropTypes.string,
    gravite: PropTypes.number,
    lieu: PropTypes.string,
    commentaire: PropTypes.string,
    dateObservation: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    auteurNom: PropTypes.string,
    partageParent: PropTypes.bool,
    partageEleve: PropTypes.bool,
  }).isRequired,
  avecEleve: PropTypes.bool,
  action: PropTypes.node,
};

export default CarteObservation;
