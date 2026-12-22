import { useState } from 'react';
import PropTypes from 'prop-types';

const VALEURS_INITIALES = {
  titre: '',
  type: 'lien',
  url: '',
  note: '',
  coursId: '',
  classeId: '',
  dossierId: '',
};

/**
 * Le formulaire ne connaît pas la liste des ressources : il remonte la saisie
 * au parent, qui appelle l'API et rafraîchit l'affichage.
 */
function FormulaireRessource({ cours, classes, dossiers, onAjouter }) {
  const [valeurs, setValeurs] = useState(VALEURS_INITIALES);

  const gererChangement = (evenement) => {
    const { name, value } = evenement.target;
    setValeurs((precedentes) => ({ ...precedentes, [name]: value }));
  };

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();
    if (!valeurs.titre.trim() || !valeurs.url.trim()) return;

    onAjouter({
      titre: valeurs.titre.trim(),
      type: valeurs.type,
      url: valeurs.url.trim(),
      note: valeurs.note.trim() || null,
      coursId: valeurs.coursId ? Number(valeurs.coursId) : null,
      classeId: valeurs.classeId ? Number(valeurs.classeId) : null,
      dossierId: valeurs.dossierId ? Number(valeurs.dossierId) : null,
    });

    setValeurs((precedentes) => ({
      ...precedentes,
      titre: '',
      url: '',
      note: '',
    }));
  };

  return (
    <form className="ressource-formulaire" onSubmit={gererEnvoi}>
      <div className="ressource-formulaire-ligne">
        <input
          type="text"
          name="titre"
          aria-label="Titre de la ressource"
          placeholder="Titre de la ressource"
          value={valeurs.titre}
          onChange={gererChangement}
          className="ressource-champ ressource-champ-large"
        />
        <select
          name="type"
          value={valeurs.type}
          onChange={gererChangement}
          className="ressource-champ"
          aria-label="Type de ressource"
        >
          <option value="lien">Lien</option>
          <option value="fichier">Fichier</option>
          <option value="video">Vidéo</option>
        </select>
      </div>

      <input
        type="url"
        name="url"
        aria-label="Adresse de la ressource"
        placeholder="Adresse (https://…)"
        value={valeurs.url}
        onChange={gererChangement}
        className="ressource-champ"
      />

      <textarea
        name="note"
        aria-label="Note pour les élèves"
        placeholder="Note pour les élèves (facultatif)"
        value={valeurs.note}
        onChange={gererChangement}
        className="ressource-champ ressource-champ-texte"
        rows={2}
      />

      <div className="ressource-formulaire-ligne">
        <select
          name="coursId"
          value={valeurs.coursId}
          onChange={gererChangement}
          className="ressource-champ"
          aria-label="Cours concerné"
        >
          <option value="">Cours concerné (facultatif)</option>
          {cours.map((c) => (
            <option key={c.Id} value={c.Id}>
              {c.Nom}
            </option>
          ))}
        </select>

        <select
          name="classeId"
          value={valeurs.classeId}
          onChange={gererChangement}
          className="ressource-champ"
          aria-label="Classe du cours"
        >
          <option value="">Classe du cours</option>
          {classes.map((classe) => (
            <option key={classe.Id} value={classe.Id}>
              {classe.Nom}
            </option>
          ))}
        </select>

        <select
          name="dossierId"
          value={valeurs.dossierId}
          onChange={gererChangement}
          className="ressource-champ"
          aria-label="Dossier"
        >
          <option value="">Sans dossier</option>
          {dossiers.map((dossier) => (
            <option key={dossier.Id} value={dossier.Id}>
              {dossier.Nom}
            </option>
          ))}
        </select>

        <button type="submit" className="btn btn-primary">
          Ajouter la ressource
        </button>
      </div>
    </form>
  );
}

FormulaireRessource.propTypes = {
  cours: PropTypes.arrayOf(
    PropTypes.shape({ Id: PropTypes.number, Nom: PropTypes.string })
  ).isRequired,
  classes: PropTypes.arrayOf(
    PropTypes.shape({ Id: PropTypes.number, Nom: PropTypes.string })
  ).isRequired,
  dossiers: PropTypes.arrayOf(
    PropTypes.shape({ Id: PropTypes.number, Nom: PropTypes.string })
  ).isRequired,
  onAjouter: PropTypes.func.isRequired,
};

export default FormulaireRessource;
