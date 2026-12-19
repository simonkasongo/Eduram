import PropTypes from 'prop-types';
import { formaterDateRelative } from '../../../shared/utils/dates';
import './CarteNotification.css';

function CarteNotification({ notification, onMarquerLu }) {
  return (
    <div className={`carte-notification${notification.lu ? '' : ' carte-notification-non-lue'}`}>
      <p className="carte-notification-contenu">{notification.contenu}</p>
      <div className="carte-notification-pied">
        <span className="carte-notification-date">{formaterDateRelative(notification.dateCreation)}</span>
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
