import PropTypes from 'prop-types';
import './CarteBulletin.css';

function CarteBulletin({
  eleveNom,
  portee = 'Toutes les évaluations',
  nombre,
  pointsObtenus,
  pointsMax,
  pourcentage,
  rang,
  effectif,
}) {
  const nombreFr = (v, d = 0) =>
    Number(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  return (
    <div className="carte-bulletin">
      <div className="carte-bulletin-entete">
        <h3 className="carte-bulletin-nom">{eleveNom}</h3>
        <span className="carte-bulletin-periode">{portee}</span>
      </div>
      <div className="carte-bulletin-corps">
        <div className="carte-bulletin-stat">
          <span className="carte-bulletin-valeur">
            {nombreFr(pointsObtenus, pointsObtenus % 1 ? 1 : 0)} / {nombreFr(pointsMax)}
          </span>
          <span className="carte-bulletin-label">Total des points</span>
        </div>
        <div className="carte-bulletin-stat">
          <span className="carte-bulletin-valeur">{nombreFr(pourcentage, 1)} %</span>
          <span className="carte-bulletin-label">Pourcentage</span>
        </div>
        {nombre != null && (
          <div className="carte-bulletin-stat">
            <span className="carte-bulletin-valeur">{nombre}</span>
            <span className="carte-bulletin-label">Évaluation{nombre > 1 ? 's' : ''}</span>
          </div>
        )}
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
  portee: PropTypes.string,
  nombre: PropTypes.number,
  pointsObtenus: PropTypes.number.isRequired,
  pointsMax: PropTypes.number.isRequired,
  pourcentage: PropTypes.number.isRequired,
  rang: PropTypes.number,
  effectif: PropTypes.number,
};

export default CarteBulletin;
