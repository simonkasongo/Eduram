import { useState } from 'react';
import PropTypes from 'prop-types';
import './FormulairePresence.css';

const OPTIONS_STATUT = [
  { value: 'present', label: 'Présent' },
  { value: 'absent', label: 'Absent' },
  { value: 'retard', label: 'Retard' },
  { value: 'absent_justifie', label: 'Absence justifiée' },
];

// Prise de présence groupée : un statut par défaut ("présent") pour toute
// la classe, que l'enseignant corrige seulement pour les exceptions.
function FormulairePresence({ eleves, onEnregistrer }) {
  const [date, setDate] = useState('');
  const [statuts, setStatuts] = useState(() =>
    Object.fromEntries(eleves.map((eleve) => [eleve.id, 'present']))
  );

  const gererChangementStatut = (eleveId, statut) => {
    setStatuts((precedents) => ({ ...precedents, [eleveId]: statut }));
  };

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();

    if (!date) {
      return;
    }

    // Flux de données inverse : le formulaire remonte la date et le statut
    // choisi pour chaque élève ; c'est la page parente qui décide comment
    // transformer ça en enregistrements de présence.
    onEnregistrer(date, statuts);
    setDate('');
  };

  return (
    <form className="formulaire-presence" onSubmit={gererEnvoi}>
      <div className="formulaire-presence-entete">
        <label htmlFor="date-presence">Date</label>
        <input
          id="date-presence"
          type="date"
          value={date}
          onChange={(evenement) => setDate(evenement.target.value)}
          className="formulaire-presence-date"
        />
      </div>

      <div className="formulaire-presence-liste">
        {eleves.map((eleve) => (
          <div key={eleve.id} className="formulaire-presence-ligne">
            <span className="formulaire-presence-nom">{eleve.nom}</span>
            <select
              value={statuts[eleve.id]}
              onChange={(evenement) => gererChangementStatut(eleve.id, evenement.target.value)}
              className="formulaire-presence-select"
              aria-label={`Statut de ${eleve.nom}`}
            >
              {OPTIONS_STATUT.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <button type="submit" className="btn btn-primary">Enregistrer la présence du jour</button>
    </form>
  );
}

FormulairePresence.propTypes = {
  eleves: PropTypes.arrayOf(
    PropTypes.shape({ id: PropTypes.number.isRequired, nom: PropTypes.string.isRequired })
  ).isRequired,
  onEnregistrer: PropTypes.func.isRequired,
};

export default FormulairePresence;
