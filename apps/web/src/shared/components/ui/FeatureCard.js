import PropTypes from 'prop-types';
import './FeatureCard.css';

// Composant réutilisable : reçoit ses données via des props (icon, title, description)
function FeatureCard({ icon, title, description }) {
  return (
    <article className="feature-card">
      <div className="feature-card-icon" aria-hidden="true">
        {icon}
      </div>
      <h3 className="feature-card-title">{title}</h3>
      <p className="feature-card-description">{description}</p>
    </article>
  );
}

// Validation des propriétés (cf. cours 4 - Propriétés & États)
FeatureCard.propTypes = {
  icon: PropTypes.node.isRequired,
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
};

export default FeatureCard;
