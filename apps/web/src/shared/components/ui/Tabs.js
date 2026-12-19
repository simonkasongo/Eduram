import { useRef } from 'react';
import PropTypes from 'prop-types';
import './Tabs.css';

/** Attributs à poser sur le panneau affiché sous des onglets `Tabs`. */
export function tabPanelProps(idPrefix, id) {
  return {
    role: 'tabpanel',
    id: `${idPrefix}-panneau-${id}`,
    'aria-labelledby': `${idPrefix}-onglet-${id}`,
    tabIndex: 0,
  };
}

/**
 * Onglets accessibles (role="tablist") : flèches gauche/droite, Début, Fin.
 * Le contenu reste géré par la page ; `tabPanelProps(idPrefix, value)` relie
 * le panneau à l'onglet actif.
 */
function Tabs({ tabs, value, onChange, label, idPrefix = 'onglets' }) {
  const refs = useRef({});

  const activer = (index) => {
    const onglet = tabs[(index + tabs.length) % tabs.length];
    onChange(onglet.id);
    refs.current[onglet.id]?.focus();
  };

  const auClavier = (event, index) => {
    const actions = {
      ArrowRight: () => activer(index + 1),
      ArrowLeft: () => activer(index - 1),
      Home: () => activer(0),
      End: () => activer(tabs.length - 1),
    };
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  };

  return (
    <div className="ui-tabs" role="tablist" aria-label={label}>
      {tabs.map((onglet, index) => {
        const actif = onglet.id === value;
        return (
          <button
            key={onglet.id}
            ref={(el) => {
              refs.current[onglet.id] = el;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-onglet-${onglet.id}`}
            aria-selected={actif}
            aria-controls={`${idPrefix}-panneau-${onglet.id}`}
            tabIndex={actif ? 0 : -1}
            className={actif ? 'ui-tab ui-tab-actif' : 'ui-tab'}
            onClick={() => onChange(onglet.id)}
            onKeyDown={(event) => auClavier(event, index)}
          >
            {onglet.label}
            {onglet.count != null && <span className="ui-tab-compteur">{onglet.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

Tabs.propTypes = {
  tabs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.node.isRequired,
      count: PropTypes.number,
    })
  ).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string,
  idPrefix: PropTypes.string,
};

export default Tabs;
