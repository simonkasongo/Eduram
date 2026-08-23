import PropTypes from 'prop-types';
import { libellesStatutPresence } from '../../../shared/utils/presences';
import './TableauPresences.css';

function TableauPresences({ lignes, colonneEleve = true }) {
  if (lignes.length === 0) {
    return <p className="tableau-presences-vide">Aucune présence enregistrée pour l’instant.</p>;
  }

  return (
    <table className="tableau-presences">
      <thead>
        <tr>
          <th>Date</th>
          {colonneEleve && <th>Élève</th>}
          <th>Statut</th>
          <th>Justificatif</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr key={ligne.id}>
            <td>{String(ligne.datePresence || ligne.date).slice(0, 10)}</td>
            {colonneEleve && <td>{ligne.eleveNom}</td>}
            <td>
              <span className={`badge-presence badge-presence-${ligne.statut}`}>
                {libellesStatutPresence[ligne.statut] || ligne.statut}
              </span>
            </td>
            <td>{ligne.justificatif || '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

TableauPresences.propTypes = {
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      date: PropTypes.string,
      datePresence: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
      eleveNom: PropTypes.string,
      statut: PropTypes.string.isRequired,
      justificatif: PropTypes.string,
    })
  ).isRequired,
  colonneEleve: PropTypes.bool,
};

export default TableauPresences;
