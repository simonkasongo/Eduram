import PropTypes from 'prop-types';
import { IconFermer } from '../icons/Icons';
import './Alert.css';

const SYMBOLES = { info: 'i', success: '✓', warning: '!', danger: '!' };

/**
 * Message contextuel. Les erreurs et avertissements sont annoncés tout de
 * suite aux lecteurs d'écran (role="alert"), les autres poliment.
 */
function Alert({ tone = 'info', title, children, onClose, action, className = '' }) {
  const urgent = tone === 'danger' || tone === 'warning';
  return (
    <div
      className={`ui-alert ui-alert-${tone} ${className}`.trim()}
      role={urgent ? 'alert' : 'status'}
    >
      <span className="ui-alert-symbole" aria-hidden="true">
        {SYMBOLES[tone]}
      </span>
      <div className="ui-alert-corps">
        {title && <p className="ui-alert-titre">{title}</p>}
        {children && <div className="ui-alert-texte">{children}</div>}
        {action && <div className="ui-alert-action">{action}</div>}
      </div>
      {onClose && (
        <button type="button" className="ui-alert-fermer" onClick={onClose} aria-label="Fermer">
          <IconFermer size={16} />
        </button>
      )}
    </div>
  );
}

Alert.propTypes = {
  tone: PropTypes.oneOf(['info', 'success', 'warning', 'danger']),
  title: PropTypes.node,
  children: PropTypes.node,
  onClose: PropTypes.func,
  action: PropTypes.node,
  className: PropTypes.string,
};

export default Alert;
