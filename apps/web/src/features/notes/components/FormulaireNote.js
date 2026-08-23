import { useState } from 'react';
import PropTypes from 'prop-types';
import './FormulaireNote.css';

// Flux de données inverse (cf. cours 4) : ce composant enfant ne modifie
// jamais les données lui-même. Il transmet la nouvelle note au composant
// parent via la fonction reçue en props (onAjouter), qui décide quoi en
// faire (ici : mettre à jour le state des évaluations dans Notes.js).
function FormulaireNote({ eleves, onAjouter }) {
  const [valeurs, setValeurs] = useState({
    eleveId: eleves[0]?.id ?? '',
    type: 'interrogation',
    intitule: '',
    pointsObtenus: '',
    pointsMax: '',
    date: '',
  });

  const gererChangement = (evenement) => {
    const { name, value } = evenement.target;
    setValeurs((precedentes) => ({ ...precedentes, [name]: value }));
  };

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();

    if (!valeurs.intitule || !valeurs.pointsObtenus || !valeurs.pointsMax || !valeurs.date) {
      return;
    }

    onAjouter({
      eleveId: Number(valeurs.eleveId),
      type: valeurs.type,
      intitule: valeurs.intitule,
      pointsObtenus: Number(valeurs.pointsObtenus),
      pointsMax: Number(valeurs.pointsMax),
      date: valeurs.date,
      publie: true,
    });

    setValeurs((precedentes) => ({ ...precedentes, intitule: '', pointsObtenus: '', pointsMax: '' }));
  };

  return (
    <form className="formulaire-note" onSubmit={gererEnvoi}>
      <select
        name="eleveId"
        value={valeurs.eleveId}
        onChange={gererChangement}
        className="formulaire-note-champ"
        aria-label="Élève"
      >
        {eleves.map((eleve) => (
          <option key={eleve.id} value={eleve.id}>{eleve.nom}</option>
        ))}
      </select>

      <select
        name="type"
        value={valeurs.type}
        onChange={gererChangement}
        className="formulaire-note-champ"
        aria-label="Type d'évaluation"
      >
        <option value="interrogation">Interrogation</option>
        <option value="devoir">Devoir</option>
        <option value="examen">Examen</option>
        <option value="tp">TP</option>
      </select>

      <input
        type="text"
        name="intitule"
        placeholder="Intitulé (ex : Interro n°3)"
        value={valeurs.intitule}
        onChange={gererChangement}
        className="formulaire-note-champ formulaire-note-champ-large"
      />

      <input
        type="number"
        name="pointsObtenus"
        placeholder="Points obtenus"
        value={valeurs.pointsObtenus}
        onChange={gererChangement}
        className="formulaire-note-champ formulaire-note-champ-court"
        min="0"
      />

      <input
        type="number"
        name="pointsMax"
        placeholder="Points max"
        value={valeurs.pointsMax}
        onChange={gererChangement}
        className="formulaire-note-champ formulaire-note-champ-court"
        min="1"
      />

      <input
        type="date"
        name="date"
        value={valeurs.date}
        onChange={gererChangement}
        className="formulaire-note-champ"
        aria-label="Date de l'évaluation"
      />

      <button type="submit" className="btn btn-primary formulaire-note-bouton">
        Ajouter la note
      </button>
    </form>
  );
}

FormulaireNote.propTypes = {
  eleves: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number.isRequired,
      nom: PropTypes.string.isRequired,
    })
  ).isRequired,
  onAjouter: PropTypes.func.isRequired,
};

export default FormulaireNote;
