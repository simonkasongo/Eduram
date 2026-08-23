import PropTypes from 'prop-types';
import './CarteMessage.css';

function CarteMessage({ objet, contenu, dateEnvoi, libelleExpediteur, libelleDestinataire }) {
  return (
    <div className="carte-message">
      <div className="carte-message-entete">
        <span className="carte-message-trajet">{libelleExpediteur} → {libelleDestinataire}</span>
        <span className="carte-message-date">{dateEnvoi.slice(0, 10)}</span>
      </div>
      <p className="carte-message-objet">{objet}</p>
      <p className="carte-message-contenu">{contenu}</p>
    </div>
  );
}

CarteMessage.propTypes = {
  objet: PropTypes.string.isRequired,
  contenu: PropTypes.string.isRequired,
  dateEnvoi: PropTypes.string.isRequired,
  libelleExpediteur: PropTypes.string.isRequired,
  libelleDestinataire: PropTypes.string.isRequired,
};

export default CarteMessage;
