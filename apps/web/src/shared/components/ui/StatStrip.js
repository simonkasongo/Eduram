import PropTypes from 'prop-types';
import './StatStrip.css';

/**
 * Bandeau de chiffres clés, lu comme une liste « intitulé : valeur ».
 * `tone` colore la valeur quand elle appelle une action.
 */
function StatStrip({ items, label }) {
  return (
    <dl className="ui-stats" aria-label={label}>
      {items.map((item) => (
        <div key={item.key} className="ui-stat">
          <dt className="ui-stat-libelle">{item.label}</dt>
          <dd className={`ui-stat-valeur ui-stat-${item.tone || 'neutral'}`}>{item.value}</dd>
          {item.detail && <dd className="ui-stat-detail">{item.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

StatStrip.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.node.isRequired,
      value: PropTypes.node.isRequired,
      detail: PropTypes.node,
      tone: PropTypes.oneOf(['neutral', 'success', 'warning', 'danger']),
    })
  ).isRequired,
  label: PropTypes.string,
};

export default StatStrip;
