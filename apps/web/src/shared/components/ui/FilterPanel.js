import { useState } from 'react';
import PropTypes from 'prop-types';
import './FilterPanel.css';

/**
 * Panneau de filtres repliable : une grille de champs (enfants), le nombre de
 * filtres actifs, le décompte des résultats et la remise à zéro.
 * Déplié sur grand écran, replié sur téléphone pour laisser voir la liste.
 */
function FilterPanel({ children, actifs = 0, resultats, total, onReset, titre = 'Filtres' }) {
  const [ouvert, setOuvert] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 641px)').matches
  );

  return (
    <section className="ui-filtres" aria-label={titre}>
      <div className="ui-filtres-entete">
        <button
          type="button"
          className="ui-filtres-bascule"
          aria-expanded={ouvert}
          onClick={() => setOuvert((v) => !v)}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {titre}
          {actifs > 0 && <span className="ui-filtres-compteur">{actifs}</span>}
        </button>
        <div className="ui-filtres-resume">
          {resultats != null && (
            <span aria-live="polite">
              {resultats}
              {total != null && total !== resultats ? ` sur ${total}` : ''} résultat
              {resultats > 1 ? 's' : ''}
            </span>
          )}
          {actifs > 0 && onReset && (
            <button type="button" className="ui-filtres-reset" onClick={onReset}>
              Réinitialiser
            </button>
          )}
        </div>
      </div>
      {ouvert && <div className="ui-filtres-grille">{children}</div>}
    </section>
  );
}

FilterPanel.propTypes = {
  children: PropTypes.node.isRequired,
  actifs: PropTypes.number,
  resultats: PropTypes.number,
  total: PropTypes.number,
  onReset: PropTypes.func,
  titre: PropTypes.string,
};

export default FilterPanel;
