import PropTypes from 'prop-types';
import { formaterDate } from '../../../shared/utils/dates';
import './CarteAnnonce.css';

function CarteAnnonce({ annonce, auteurNom }) {
  return (
    <div className={`carte-annonce${annonce.epinglee ? ' carte-annonce-epinglee' : ''}`}>
      <div className="carte-annonce-entete">
        <h3 className="carte-annonce-titre">{annonce.titre}</h3>
        {annonce.epinglee && <span className="carte-annonce-badge">Épinglée</span>}
      </div>
      <p className="carte-annonce-contenu">{annonce.contenu}</p>
      <p className="carte-annonce-pied">Publié le {formaterDate(annonce.datePublication, 'long')} par {auteurNom}</p>
    </div>
  );
}

CarteAnnonce.propTypes = {
  annonce: PropTypes.shape({
    titre: PropTypes.string.isRequired,
    contenu: PropTypes.string.isRequired,
    epinglee: PropTypes.bool.isRequired,
    datePublication: PropTypes.string.isRequired,
  }).isRequired,
  auteurNom: PropTypes.string.isRequired,
};

export default CarteAnnonce;
