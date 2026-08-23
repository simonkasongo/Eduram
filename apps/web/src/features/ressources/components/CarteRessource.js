import { useState } from 'react';
import PropTypes from 'prop-types';

const LIBELLES_TYPE = {
  lien: 'Lien',
  fichier: 'Fichier',
  video: 'Vidéo',
};

function CarteRessource({ ressource, classes, peutGerer, onPartager, onSupprimer }) {
  const [panneauOuvert, setPanneauOuvert] = useState(false);
  const [classeIds, setClasseIds] = useState(ressource.classeIds);
  const [visibleParents, setVisibleParents] = useState(ressource.visibleParents);

  const basculerClasse = (classeId) => {
    setClasseIds((precedents) =>
      precedents.includes(classeId)
        ? precedents.filter((id) => id !== classeId)
        : [...precedents, classeId]
    );
  };

  const enregistrerPartage = () => {
    onPartager(ressource.id, {
      classeIds,
      visibleEleves: true,
      visibleParents,
    });
    setPanneauOuvert(false);
  };

  return (
    <article className="ressource-carte">
      <div className="ressource-carte-entete">
        <div>
          <span className="ressource-carte-type">
            {LIBELLES_TYPE[ressource.type] || ressource.type}
          </span>
          <h3 className="ressource-carte-titre">{ressource.titre}</h3>
        </div>
        {ressource.url && (
          <a
            className="btn btn-secondary ressource-carte-lien"
            href={ressource.url}
            target="_blank"
            rel="noreferrer"
          >
            Ouvrir
          </a>
        )}
      </div>

      {ressource.note && <p className="ressource-carte-note">{ressource.note}</p>}

      <p className="ressource-carte-meta">
        {[
          ressource.classeNom,
          ressource.dossierNom,
          ressource.proprietaireNom ? `Partagé par ${ressource.proprietaireNom}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>

      {peutGerer && (
        <div className="ressource-carte-actions">
          <button
            type="button"
            className="btn btn-secondary ressource-bouton-discret"
            onClick={() => setPanneauOuvert((ouvert) => !ouvert)}
          >
            {panneauOuvert ? 'Fermer le partage' : 'Partager'}
          </button>
          <button
            type="button"
            className="btn btn-secondary ressource-bouton-discret ressource-bouton-danger"
            onClick={() => onSupprimer(ressource.id)}
          >
            Supprimer
          </button>
        </div>
      )}

      {peutGerer && panneauOuvert && (
        <div className="ressource-partage">
          <p className="ressource-partage-titre">Classes destinataires</p>
          <div className="ressource-partage-classes">
            {classes.map((classe) => (
              <label key={classe.Id} className="ressource-partage-case">
                <input
                  type="checkbox"
                  checked={classeIds.includes(classe.Id)}
                  onChange={() => basculerClasse(classe.Id)}
                />
                {classe.Nom}
              </label>
            ))}
            {classes.length === 0 && (
              <p className="ressource-partage-vide">Aucune classe disponible.</p>
            )}
          </div>

          <label className="ressource-partage-case">
            <input
              type="checkbox"
              checked={visibleParents}
              onChange={() => setVisibleParents((valeur) => !valeur)}
            />
            Visible aussi par les parents
          </label>

          <button type="button" className="btn btn-accent" onClick={enregistrerPartage}>
            Enregistrer le partage
          </button>
        </div>
      )}
    </article>
  );
}

CarteRessource.propTypes = {
  ressource: PropTypes.shape({
    id: PropTypes.number.isRequired,
    titre: PropTypes.string.isRequired,
    type: PropTypes.string,
    url: PropTypes.string,
    note: PropTypes.string,
    dossierNom: PropTypes.string,
    classeNom: PropTypes.string,
    proprietaireNom: PropTypes.string,
    visibleParents: PropTypes.bool,
    classeIds: PropTypes.arrayOf(PropTypes.number).isRequired,
  }).isRequired,
  classes: PropTypes.arrayOf(
    PropTypes.shape({ Id: PropTypes.number, Nom: PropTypes.string })
  ).isRequired,
  peutGerer: PropTypes.bool,
  onPartager: PropTypes.func.isRequired,
  onSupprimer: PropTypes.func.isRequired,
};

export default CarteRessource;
