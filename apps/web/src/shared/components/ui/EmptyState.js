import PropTypes from 'prop-types';
import './EmptyState.css';

/** État vide ou bloquant : icône, titre, explication et action pour en sortir. */
function EmptyState({ icon, title, description, action, compact = false }) {
  return (
    <div className={`ui-empty ${compact ? 'ui-empty-compact' : ''}`.trim()}>
      {icon && (
        <span className="ui-empty-icone" aria-hidden="true">
          {icon}
        </span>
      )}
      <p className="ui-empty-titre">{title}</p>
      {description && <p className="ui-empty-description">{description}</p>}
      {action && <div className="ui-empty-action">{action}</div>}
    </div>
  );
}

EmptyState.propTypes = {
  icon: PropTypes.node,
  title: PropTypes.node.isRequired,
  description: PropTypes.node,
  action: PropTypes.node,
  compact: PropTypes.bool,
};

export default EmptyState;
