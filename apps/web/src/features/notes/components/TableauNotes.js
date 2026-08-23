import PropTypes from 'prop-types';
import './TableauNotes.css';

// Composant purement présentationnel : reçoit ses lignes toutes prêtes via
// props et se contente de les afficher (cf. cours 4 - Propriétés).
function TableauNotes({ lignes, colonneEleve = false }) {
  if (lignes.length === 0) {
    return <p className="tableau-notes-vide">Aucune note enregistrée pour l’instant.</p>;
  }

  return (
    <table className="tableau-notes">
      <thead>
        <tr>
          <th>Date</th>
          {colonneEleve && <th>Élève</th>}
          <th>Matière</th>
          <th>Type</th>
          <th>Intitulé</th>
          <th>Points</th>
          <th>%</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr key={ligne.id}>
            <td>{String(ligne.dateEvaluation || ligne.date || '').slice(0, 10)}</td>
            {colonneEleve && <td>{ligne.eleveNom}</td>}
            <td>{ligne.coursNom}</td>
            <td>{ligne.type}</td>
            <td>{ligne.intitule}</td>
            <td>{ligne.pointsObtenus} / {ligne.pointsMax}</td>
            <td>{Math.round((ligne.pointsObtenus / ligne.pointsMax) * 100)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

TableauNotes.propTypes = {
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      date: PropTypes.string.isRequired,
      eleveNom: PropTypes.string,
      coursNom: PropTypes.string.isRequired,
      type: PropTypes.string.isRequired,
      intitule: PropTypes.string.isRequired,
      pointsObtenus: PropTypes.number.isRequired,
      pointsMax: PropTypes.number.isRequired,
    })
  ).isRequired,
  colonneEleve: PropTypes.bool,
};

export default TableauNotes;
