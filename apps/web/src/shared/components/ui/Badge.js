import PropTypes from 'prop-types';
import './Badge.css';

/** Pastille de statut (présent, payé, en retard…). */
function Badge({ tone = 'neutral', children, className = '' }) {
  return <span className={`ui-badge ui-badge-${tone} ${className}`.trim()}>{children}</span>;
}

Badge.propTypes = {
  tone: PropTypes.oneOf(['neutral', 'info', 'success', 'warning', 'danger']),
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};

export default Badge;
