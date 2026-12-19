import PropTypes from 'prop-types';
import { Badge } from '../../../shared/components/ui';
import { formaterDateRelative } from '../../../shared/utils/dates';
import './CarteMessage.css';

function CarteMessage({
  objet,
  contenu,
  dateEnvoi,
  libelleExpediteur,
  libelleDestinataire,
  nouveau = false,
  action,
}) {
  return (
    <div className="carte-message">
      <div className="carte-message-entete">
        <span className="carte-message-trajet">{libelleExpediteur} → {libelleDestinataire}</span>
        <span className="carte-message-date">{formaterDateRelative(dateEnvoi)}</span>
      </div>
      <p className="carte-message-objet">
        {objet}
        {nouveau && (
          <Badge tone="info" className="carte-message-nouveau">
            Nouveau
          </Badge>
        )}
      </p>
      <p className="carte-message-contenu">{contenu}</p>
      {action && <div className="carte-message-action">{action}</div>}
    </div>
  );
}

CarteMessage.propTypes = {
  objet: PropTypes.string.isRequired,
  contenu: PropTypes.string.isRequired,
  dateEnvoi: PropTypes.string.isRequired,
  libelleExpediteur: PropTypes.string.isRequired,
  libelleDestinataire: PropTypes.string.isRequired,
  nouveau: PropTypes.bool,
  action: PropTypes.node,
};

export default CarteMessage;
