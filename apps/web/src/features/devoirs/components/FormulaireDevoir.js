import { useState } from 'react';
import PropTypes from 'prop-types';
import './FormulaireDevoir.css';

// Même principe que FormulaireNote : le formulaire ne connaît pas la liste
// des devoirs, il transmet juste les données saisies au parent via
// onAjouter (flux de données inverse, cf. cours 4).
function FormulaireDevoir({ onAjouter }) {
  const [valeurs, setValeurs] = useState({
    titre: '',
    description: '',
    type: 'devoir',
    dateLimite: '',
    noteSur: '20',
  });

  const gererChangement = (evenement) => {
    const { name, value } = evenement.target;
    setValeurs((precedentes) => ({ ...precedentes, [name]: value }));
  };

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();

    if (!valeurs.titre || !valeurs.dateLimite) {
      return;
    }

    onAjouter({
      titre: valeurs.titre,
      description: valeurs.description,
      type: valeurs.type,
      dateLimite: valeurs.dateLimite,
      noteSur: Number(valeurs.noteSur),
      fichiersJoints: [],
    });

    setValeurs((precedentes) => ({ ...precedentes, titre: '', description: '', dateLimite: '' }));
  };

  return (
    <form className="formulaire-devoir" onSubmit={gererEnvoi}>
      <div className="formulaire-devoir-ligne">
        <input
          type="text"
          name="titre"
          placeholder="Titre du devoir"
          value={valeurs.titre}
          onChange={gererChangement}
          className="formulaire-devoir-champ formulaire-devoir-champ-large"
        />

        <select
          name="type"
          value={valeurs.type}
          onChange={gererChangement}
          className="formulaire-devoir-champ"
          aria-label="Type"
        >
          <option value="devoir">Devoir</option>
          <option value="interrogation">Interrogation</option>
          <option value="projet">Projet</option>
        </select>
      </div>

      <textarea
        name="description"
        placeholder="Consignes pour les élèves"
        value={valeurs.description}
        onChange={gererChangement}
        className="formulaire-devoir-champ formulaire-devoir-texte"
        rows={2}
      />

      <div className="formulaire-devoir-ligne">
        <input
          type="date"
          name="dateLimite"
          value={valeurs.dateLimite}
          onChange={gererChangement}
          className="formulaire-devoir-champ"
          aria-label="Date limite"
        />

        <input
          type="number"
          name="noteSur"
          value={valeurs.noteSur}
          onChange={gererChangement}
          className="formulaire-devoir-champ formulaire-devoir-champ-court"
          min="1"
          aria-label="Noté sur"
        />

        <button type="submit" className="btn btn-primary">Publier le devoir</button>
      </div>
    </form>
  );
}

FormulaireDevoir.propTypes = {
  onAjouter: PropTypes.func.isRequired,
};

export default FormulaireDevoir;
