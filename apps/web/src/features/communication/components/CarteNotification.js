import PropTypes from 'prop-types';
import './CarteNotification.css';

function CarteNotification({ notification, onMarquerLu }) {
  return (
    <div className={`carte-notification${notification.lu ? '' : ' carte-notification-non-lue'}`}>
      <p className="carte-notification-contenu">{notification.contenu}</p>
      <div className="carte-notification-pied">
        <span className="carte-notification-date">{notification.dateCreation.slice(0, 10)}</span>
        {!notification.lu && (
          <button
            type="button"
            className="carte-notification-bouton"
            onClick={() => onMarquerLu(notification.id)}
          >
            Marquer comme lu
          </button>
        )}
      </div>
    </div>
  );
}

CarteNotification.propTypes = {
  notification: PropTypes.shape({
    id: PropTypes.string.isRequired,
    contenu: PropTypes.string.isRequired,
    dateCreation: PropTypes.string.isRequired,
    lu: PropTypes.bool.isRequired,
  }).isRequired,
  onMarquerLu: PropTypes.func.isRequired,
};

export default CarteNotification;
