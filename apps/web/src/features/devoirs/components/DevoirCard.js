import PropTypes from 'prop-types';
import { libellesStatutSoumission } from '../../../shared/utils/devoirs';
import { formaterDate } from '../../../shared/utils/dates';
import './DevoirCard.css';

// Composant réutilisable : affiche un devoir, un statut optionnel (pour la
// vue élève/parent) et un emplacement libre pour une action (bouton, ou
// tableau des soumissions pour la vue enseignant) via la prop `children`.
function DevoirCard({ devoir, coursNom, statut, children }) {
  const matiere = coursNom || devoir.coursNom || '';
  return (
    <div className="devoir-card">
      <div className="devoir-card-entete">
        <div>
          <span className="devoir-card-cours">{matiere}</span>
          <h2 className="devoir-card-titre">{devoir.titre}</h2>
        </div>
        {statut && (
          <span className={`devoir-card-badge devoir-card-badge-${statut}`}>
            {libellesStatutSoumission[statut]}
          </span>
        )}
      </div>
      <p className="devoir-card-description">{devoir.description}</p>
      <p className="devoir-card-dates">
        {devoir.eleveNom ? `${devoir.eleveNom} · ` : ''}
        {devoir.classeNom ? `${devoir.classeNom} · ` : ''}
        À rendre pour le <strong>{formaterDate(devoir.dateLimite, 'complet')}</strong>
        {devoir.noteSur != null ? ` · Sur\u00a0${devoir.noteSur}\u00a0points` : ''}
      </p>
      {children && <div className="devoir-card-pied">{children}</div>}
    </div>
  );
}

DevoirCard.propTypes = {
  devoir: PropTypes.shape({
    titre: PropTypes.string.isRequired,
    description: PropTypes.string,
    datePublication: PropTypes.string,
    dateLimite: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]).isRequired,
    noteSur: PropTypes.number,
    coursNom: PropTypes.string,
    classeNom: PropTypes.string,
    eleveNom: PropTypes.string,
  }).isRequired,
  coursNom: PropTypes.string,
  statut: PropTypes.oneOf(['a_rendre', 'rendu', 'retard', 'non_rendu']),
  children: PropTypes.node,
};

export default DevoirCard;
