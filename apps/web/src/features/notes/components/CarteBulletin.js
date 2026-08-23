import PropTypes from 'prop-types';
import './CarteBulletin.css';

function CarteBulletin({ eleveNom, pointsObtenus, pointsMax, pourcentage, rang, effectif }) {
  return (
    <div className="carte-bulletin">
      <div className="carte-bulletin-entete">
        <h3 className="carte-bulletin-nom">{eleveNom}</h3>
        <span className="carte-bulletin-periode">1ère période</span>
      </div>
      <div className="carte-bulletin-corps">
        <div className="carte-bulletin-stat">
          <span className="carte-bulletin-valeur">{pointsObtenus} / {pointsMax}</span>
          <span className="carte-bulletin-label">Total des points</span>
        </div>
        <div className="carte-bulletin-stat">
          <span className="carte-bulletin-valeur">{pourcentage.toFixed(1)}%</span>
          <span className="carte-bulletin-label">Pourcentage</span>
        </div>
        {rang != null && effectif != null && (
          <div className="carte-bulletin-stat">
            <span className="carte-bulletin-valeur">{rang} / {effectif}</span>
            <span className="carte-bulletin-label">Rang de classe</span>
          </div>
        )}
      </div>
    </div>
  );
}

CarteBulletin.propTypes = {
  eleveNom: PropTypes.string.isRequired,
  pointsObtenus: PropTypes.number.isRequired,
  pointsMax: PropTypes.number.isRequired,
  pourcentage: PropTypes.number.isRequired,
  rang: PropTypes.number,
  effectif: PropTypes.number,
};

export default CarteBulletin;
