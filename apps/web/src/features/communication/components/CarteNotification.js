import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { formaterDateRelative } from '../../../shared/utils/dates';
import './CarteNotification.css';

/** Une notification ; son lien éventuel mène à la page concernée et la marque comme lue. */
function CarteNotification({ notification, onMarquerLu }) {
  const lienInterne = notification.lienAction?.startsWith('/') ? notification.lienAction : null;
  const marquer = () => {
    if (!notification.lu) onMarquerLu(notification.id);
  };

  return (
    <div className={`carte-notification${notification.lu ? '' : ' carte-notification-non-lue'}`}>
      <p className="carte-notification-contenu">
        {!notification.lu && <span className="ui-visuellement-cache">Non lue : </span>}
        {lienInterne ? (
          <Link to={lienInterne} className="carte-notification-lien" onClick={marquer}>
            {notification.contenu}
          </Link>
        ) : (
          notification.contenu
        )}
      </p>
      <div className="carte-notification-pied">
        <span className="carte-notification-date">
          {formaterDateRelative(notification.dateCreation)}
        </span>
        {!notification.lu && (
          <button type="button" className="carte-notification-bouton" onClick={marquer}>
            Marquer comme lue
          </button>
        )}
      </div>
    </div>
  );
}

CarteNotification.propTypes = {
  notification: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    contenu: PropTypes.string.isRequired,
    dateCreation: PropTypes.string.isRequired,
    lienAction: PropTypes.string,
    lu: PropTypes.bool.isRequired,
  }).isRequired,
  onMarquerLu: PropTypes.func.isRequired,
};

export default CarteNotification;
