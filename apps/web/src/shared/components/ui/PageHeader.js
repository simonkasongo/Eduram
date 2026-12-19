import PropTypes from 'prop-types';
import './PageHeader.css';

/** En-tête de page : surtitre, titre (h1), sous-titre et actions à droite. */
function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="ui-page-header">
      <div className="ui-page-header-texte">
        {eyebrow && <p className="app-page-eyebrow">{eyebrow}</p>}
        <h1 className="app-page-title">{title}</h1>
        {subtitle && <p className="app-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ui-page-header-actions">{actions}</div>}
    </header>
  );
}

PageHeader.propTypes = {
  eyebrow: PropTypes.node,
  title: PropTypes.node.isRequired,
  subtitle: PropTypes.node,
  actions: PropTypes.node,
};

export default PageHeader;
