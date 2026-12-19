import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { CATEGORIES_SOI, libelleCategorieSoi } from '../../../shared/rbac';
import { dateDuJourIso } from '../../../shared/utils/dates';

const ORDRE_CATEGORIES = [
  CATEGORIES_SOI.POSITIF,
  CATEGORIES_SOI.A_SURVEILLER,
  CATEGORIES_SOI.A_MODIFIER,
  CATEGORIES_SOI.GRAVE,
];

const VALEURS_INITIALES = {
  eleveId: '',
  descripteurId: '',
  dateObservation: dateDuJourIso(),
  lieu: '',
  commentaire: '',
  partageParent: false,
  partageEleve: false,
};

/**
 * La saisie passe obligatoirement par un descripteur de la banque : c'est ce
 * qui rend les observations comparables d'un enseignant à l'autre.
 */
function FormulaireObservation({ descripteurs, eleves, onEnregistrer }) {
  const [valeurs, setValeurs] = useState(VALEURS_INITIALES);
  const [envoi, setEnvoi] = useState(false);

  const groupes = useMemo(
    () =>
      ORDRE_CATEGORIES.map((categorie) => ({
        categorie,
        libelle: libelleCategorieSoi(categorie),
        options: descripteurs.filter((d) => d.Categorie === categorie),
      })).filter((groupe) => groupe.options.length > 0),
    [descripteurs]
  );

  const gerer = (champ) => (evenement) => {
    const { type, checked, value } = evenement.target;
    setValeurs((precedentes) => ({
      ...precedentes,
      [champ]: type === 'checkbox' ? checked : value,
    }));
  };

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (!valeurs.eleveId || !valeurs.descripteurId || envoi) return;

    setEnvoi(true);
    try {
      const enregistre = await onEnregistrer({
        eleveId: Number(valeurs.eleveId),
        descripteurId: Number(valeurs.descripteurId),
        dateObservation: valeurs.dateObservation,
        lieu: valeurs.lieu,
        commentaire: valeurs.commentaire,
        partageParent: valeurs.partageParent,
        partageEleve: valeurs.partageEleve,
      });
      if (enregistre) {
        setValeurs((precedentes) => ({
          ...VALEURS_INITIALES,
          eleveId: precedentes.eleveId,
          dateObservation: precedentes.dateObservation,
        }));
      }
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form className="soi-formulaire" onSubmit={envoyer}>
      <h2 className="app-section-title">Consigner une observation</h2>

      <div className="soi-formulaire-grille">
        <label className="soi-champ">
          Élève *
          <select required value={valeurs.eleveId} onChange={gerer('eleveId')}>
            <option value="">Choisir…</option>
            {eleves.map((eleve) => (
              <option key={eleve.Id} value={eleve.Id}>
                {[eleve.Prenom, eleve.Postnom, eleve.Nom].filter(Boolean).join(' ')}
                {eleve.ClasseNom ? ` — ${eleve.ClasseNom}` : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="soi-champ soi-champ-large">
          Descripteur *
          <select required value={valeurs.descripteurId} onChange={gerer('descripteurId')}>
            <option value="">Choisir dans la banque…</option>
            {groupes.map((groupe) => (
              <optgroup key={groupe.categorie} label={groupe.libelle}>
                {groupe.options.map((descripteur) => (
                  <option key={descripteur.Id} value={descripteur.Id}>
                    {descripteur.Libelle}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label className="soi-champ">
          Date
          <input type="date" value={valeurs.dateObservation} onChange={gerer('dateObservation')} />
        </label>

        <label className="soi-champ">
          Lieu
          <input
            value={valeurs.lieu}
            onChange={gerer('lieu')}
            placeholder="Salle, cour, réfectoire…"
          />
        </label>
      </div>

      <label className="soi-champ">
        Précisions
        <textarea
          rows={3}
          value={valeurs.commentaire}
          onChange={gerer('commentaire')}
          placeholder="Contexte du fait constaté, éléments utiles au suivi."
        />
      </label>

      <div className="soi-formulaire-partages">
        <label className="soi-check">
          <input
            type="checkbox"
            checked={valeurs.partageParent}
            onChange={gerer('partageParent')}
          />
          Partager avec le tuteur
        </label>
        <label className="soi-check">
          <input type="checkbox" checked={valeurs.partageEleve} onChange={gerer('partageEleve')} />
          Partager avec l’élève
        </label>
      </div>

      <button type="submit" className="btn btn-primary" disabled={envoi}>
        {envoi ? 'Enregistrement…' : 'Enregistrer l’observation'}
      </button>
    </form>
  );
}

FormulaireObservation.propTypes = {
  descripteurs: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Categorie: PropTypes.string.isRequired,
      Libelle: PropTypes.string.isRequired,
      Gravite: PropTypes.number,
    })
  ).isRequired,
  eleves: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Nom: PropTypes.string,
      Postnom: PropTypes.string,
      Prenom: PropTypes.string,
      ClasseNom: PropTypes.string,
    })
  ).isRequired,
  onEnregistrer: PropTypes.func.isRequired,
};

export default FormulaireObservation;
