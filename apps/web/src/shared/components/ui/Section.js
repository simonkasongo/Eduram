import PropTypes from 'prop-types';
import './Section.css';

/** Bloc de page avec titre (h2), description et actions optionnelles. */
function Section({ title, description, actions, separated = true, children, className = '' }) {
  return (
    <section className={`ui-section ${separated ? 'ui-section-separee' : ''} ${className}`.trim()}>
      {(title || actions) && (
        <div className="ui-section-entete">
          <div>
            {title && <h2 className="app-section-title">{title}</h2>}
            {description && <p className="ui-section-description">{description}</p>}
          </div>
          {actions && <div className="ui-section-actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

Section.propTypes = {
  title: PropTypes.node,
  description: PropTypes.node,
  actions: PropTypes.node,
  separated: PropTypes.bool,
  children: PropTypes.node,
  className: PropTypes.string,
};

export default Section;
