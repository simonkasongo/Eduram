import PropTypes from 'prop-types';
import './Card.css';

/** Conteneur blanc bordé, avec en-tête optionnel (titre + actions). */
function Card({ title, subtitle, actions, footer, as: Balise = 'div', padding = 'md', className = '', children }) {
  return (
    <Balise className={`ui-card ui-card-padding-${padding} ${className}`.trim()}>
      {(title || actions) && (
        <div className="ui-card-entete">
          <div>
            {title && <h3 className="ui-card-titre">{title}</h3>}
            {subtitle && <p className="ui-card-sous-titre">{subtitle}</p>}
          </div>
          {actions && <div className="ui-card-actions">{actions}</div>}
        </div>
      )}
      {children}
      {footer && <div className="ui-card-pied">{footer}</div>}
    </Balise>
  );
}

Card.propTypes = {
  title: PropTypes.node,
  subtitle: PropTypes.node,
  actions: PropTypes.node,
  footer: PropTypes.node,
  as: PropTypes.elementType,
  padding: PropTypes.oneOf(['none', 'sm', 'md', 'lg']),
  className: PropTypes.string,
  children: PropTypes.node,
};

export default Card;
