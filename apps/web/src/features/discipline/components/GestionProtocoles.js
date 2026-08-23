import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  CATEGORIES_SOI,
  GRAVITE_CATEGORIE,
  LIBELLES_ROLES,
  ROLES,
  libelleCategorieSoi,
} from '../../../shared/rbac';

const ROLES_NOTIFIABLES = [
  ROLES.DIRECTEUR,
  ROLES.PREFET_ETUDES,
  ROLES.DIRECTEUR_DISCIPLINE,
  ROLES.SECRETAIRE,
  ROLES.ENSEIGNANT,
];

const VALEURS_INITIALES = {
  nom: '',
  categorieDeclencheur: CATEGORIES_SOI.A_MODIFIER,
  seuilOccurrences: '3',
  fenetreJours: '30',
  rolesNotifies: [ROLES.DIRECTEUR_DISCIPLINE],
  notifierTuteur: true,
};

function GestionProtocoles({ protocoles, onBasculer, onCreer }) {
  const [valeurs, setValeurs] = useState(VALEURS_INITIALES);
  const [envoi, setEnvoi] = useState(false);

  const basculerRole = (role) => {
    setValeurs((precedentes) => ({
      ...precedentes,
      rolesNotifies: precedentes.rolesNotifies.includes(role)
        ? precedentes.rolesNotifies.filter((r) => r !== role)
        : [...precedentes.rolesNotifies, role],
    }));
  };

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (!valeurs.nom || valeurs.rolesNotifies.length === 0 || envoi) return;

    setEnvoi(true);
    try {
      const cree = await onCreer({
        nom: valeurs.nom,
        categorieDeclencheur: valeurs.categorieDeclencheur,
        graviteMinimale: GRAVITE_CATEGORIE[valeurs.categorieDeclencheur],
        seuilOccurrences: Number(valeurs.seuilOccurrences),
        fenetreJours: Number(valeurs.fenetreJours),
        rolesNotifies: valeurs.rolesNotifies.join(','),
        notifierTuteur: valeurs.notifierTuteur,
      });
      if (cree) setValeurs(VALEURS_INITIALES);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <section>
      <p className="app-page-subtitle">
        Un protocole compte les faits d’une même catégorie sur une fenêtre glissante et
        prévient automatiquement les personnes désignées dès que le seuil est atteint.
      </p>

      {protocoles.length === 0 ? (
        <p className="app-empty">Aucun protocole défini.</p>
      ) : (
        <div className="soi-protocoles">
          {protocoles.map((protocole) => (
            <article
              key={protocole.Id}
              className={protocole.Actif ? 'soi-protocole' : 'soi-protocole soi-protocole-inactif'}
            >
              <div className="soi-protocole-entete">
                <div>
                  <span
                    className={`soi-badge soi-badge-${protocole.CategorieDeclencheur}`}
                  >
                    {libelleCategorieSoi(protocole.CategorieDeclencheur)}
                  </span>
                  <h3 className="soi-carte-titre">{protocole.Nom}</h3>
                </div>
                <label className="soi-check">
                  <input
                    type="checkbox"
                    checked={Boolean(protocole.Actif)}
                    onChange={() => onBasculer(protocole.Id, !protocole.Actif)}
                  />
                  {protocole.Actif ? 'Actif' : 'Inactif'}
                </label>
              </div>
              <p className="soi-carte-meta">
                {protocole.SeuilOccurrences} fait(s) de gravité {protocole.GraviteMinimale} et plus
                sur {protocole.FenetreJours} jours
              </p>
              <p className="soi-carte-meta">
                Prévient :{' '}
                {String(protocole.RolesNotifies || '')
                  .split(',')
                  .map((role) => LIBELLES_ROLES[role.trim()] || role.trim())
                  .filter(Boolean)
                  .join(', ')}
                {protocole.NotifierTuteur ? ' · et le tuteur' : ''}
              </p>
            </article>
          ))}
        </div>
      )}

      <form className="soi-formulaire" onSubmit={envoyer}>
        <h2 className="app-section-title">Nouveau protocole</h2>

        <div className="soi-formulaire-grille">
          <label className="soi-champ soi-champ-large">
            Nom *
            <input
              required
              value={valeurs.nom}
              onChange={(e) => setValeurs({ ...valeurs, nom: e.target.value })}
              placeholder="Trois retards en deux semaines"
            />
          </label>

          <label className="soi-champ">
            Catégorie déclencheuse
            <select
              value={valeurs.categorieDeclencheur}
              onChange={(e) => setValeurs({ ...valeurs, categorieDeclencheur: e.target.value })}
            >
              {Object.values(CATEGORIES_SOI).map((categorie) => (
                <option key={categorie} value={categorie}>
                  {libelleCategorieSoi(categorie)}
                </option>
              ))}
            </select>
          </label>

          <label className="soi-champ">
            Seuil d’occurrences
            <input
              type="number"
              min="1"
              value={valeurs.seuilOccurrences}
              onChange={(e) => setValeurs({ ...valeurs, seuilOccurrences: e.target.value })}
            />
          </label>

          <label className="soi-champ">
            Fenêtre (jours)
            <input
              type="number"
              min="1"
              value={valeurs.fenetreJours}
              onChange={(e) => setValeurs({ ...valeurs, fenetreJours: e.target.value })}
            />
          </label>
        </div>

        <fieldset className="soi-roles">
          <legend>Personnes prévenues</legend>
          <div className="soi-roles-grille">
            {ROLES_NOTIFIABLES.map((role) => (
              <label key={role} className="soi-check">
                <input
                  type="checkbox"
                  checked={valeurs.rolesNotifies.includes(role)}
                  onChange={() => basculerRole(role)}
                />
                {LIBELLES_ROLES[role]}
              </label>
            ))}
            <label className="soi-check">
              <input
                type="checkbox"
                checked={valeurs.notifierTuteur}
                onChange={(e) => setValeurs({ ...valeurs, notifierTuteur: e.target.checked })}
              />
              Le tuteur de l’élève
            </label>
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary" disabled={envoi}>
          {envoi ? 'Création…' : 'Créer le protocole'}
        </button>
      </form>
    </section>
  );
}

GestionProtocoles.propTypes = {
  protocoles: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Nom: PropTypes.string.isRequired,
      CategorieDeclencheur: PropTypes.string.isRequired,
      GraviteMinimale: PropTypes.number,
      SeuilOccurrences: PropTypes.number,
      FenetreJours: PropTypes.number,
      RolesNotifies: PropTypes.string,
      NotifierTuteur: PropTypes.oneOfType([PropTypes.bool, PropTypes.number]),
      Actif: PropTypes.oneOfType([PropTypes.bool, PropTypes.number]),
    })
  ).isRequired,
  onBasculer: PropTypes.func.isRequired,
  onCreer: PropTypes.func.isRequired,
};

export default GestionProtocoles;
