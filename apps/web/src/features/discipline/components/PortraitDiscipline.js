import PropTypes from 'prop-types';
import { libelleCategorieSoi } from '../../../shared/rbac';

function PortraitDiscipline({ portrait, classes, classeId, depuis, onFiltrer, onVoirAlertes }) {
  const total = portrait.parCategorie.reduce((somme, ligne) => somme + ligne.nombre, 0);

  return (
    <section className="soi-portrait">
      <div className="soi-filtres">
        <label className="soi-champ">
          Classe
          <select value={classeId} onChange={(e) => onFiltrer({ classeId: e.target.value })}>
            <option value="">Tout l’établissement</option>
            {classes.map((classe) => (
              <option key={classe.Id} value={classe.Id}>
                {classe.Nom}
              </option>
            ))}
          </select>
        </label>
        <label className="soi-champ">
          Depuis le
          <input
            type="date"
            value={depuis}
            onChange={(e) => onFiltrer({ depuis: e.target.value })}
          />
        </label>
      </div>

      {portrait.declenchementsNonTraites > 0 && (
        <button type="button" className="soi-banniere-alerte" onClick={onVoirAlertes}>
          <strong>
            {portrait.declenchementsNonTraites} alerte
            {portrait.declenchementsNonTraites > 1 ? 's' : ''} de protocole non traitée
            {portrait.declenchementsNonTraites > 1 ? 's' : ''}
          </strong>
          <span>Ouvrir la liste des alertes</span>
        </button>
      )}

      <div className="soi-compteurs">
        {portrait.parCategorie.map((ligne) => (
          <article key={ligne.categorie} className={`soi-compteur soi-compteur-${ligne.categorie}`}>
            <span className="soi-compteur-valeur">{ligne.nombre}</span>
            <span className="soi-compteur-libelle">{libelleCategorieSoi(ligne.categorie)}</span>
          </article>
        ))}
        <article className="soi-compteur soi-compteur-neutre">
          <span className="soi-compteur-valeur">{portrait.interventionsEnCours}</span>
          <span className="soi-compteur-libelle">Interventions en cours</span>
        </article>
      </div>

      <div className="app-section">
        <h2 className="app-section-title">Répartition par classe</h2>
        {portrait.parClasse.length === 0 ? (
          <p className="app-empty">
            Aucune observation sur la période retenue ({total} au total).
          </p>
        ) : (
          <table className="tableau-presences">
            <thead>
              <tr>
                <th>Classe</th>
                <th>Positifs</th>
                <th>À surveiller</th>
                <th>À modifier</th>
                <th>Graves</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {portrait.parClasse.map((ligne) => (
                <tr key={ligne.classeId}>
                  <td>{ligne.classeNom}</td>
                  <td className="soi-cellule-positif">{ligne.positifs}</td>
                  <td className="soi-cellule-a_surveiller">{ligne.aSurveiller}</td>
                  <td className="soi-cellule-a_modifier">{ligne.aModifier}</td>
                  <td className="soi-cellule-grave">{ligne.graves}</td>
                  <td>
                    <strong>{ligne.total}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="app-section">
        <h2 className="app-section-title">Élèves à suivre</h2>
        {portrait.elevesAsuivre.length === 0 ? (
          <p className="app-empty">
            Aucun élève ne cumule de faits à modifier ou graves sur la période.
          </p>
        ) : (
          <table className="tableau-presences">
            <thead>
              <tr>
                <th>Élève</th>
                <th>Classe</th>
                <th>À modifier</th>
                <th>Graves</th>
                <th>Positifs</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {portrait.elevesAsuivre.map((ligne) => (
                <tr key={ligne.eleveId}>
                  <td>{ligne.eleveNom}</td>
                  <td>{ligne.classeNom || '—'}</td>
                  <td className="soi-cellule-a_modifier">{ligne.aModifier}</td>
                  <td className="soi-cellule-grave">{ligne.graves}</td>
                  <td className="soi-cellule-positif">{ligne.positifs}</td>
                  <td>
                    <strong>{ligne.total}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

PortraitDiscipline.propTypes = {
  portrait: PropTypes.shape({
    parCategorie: PropTypes.arrayOf(
      PropTypes.shape({
        categorie: PropTypes.string.isRequired,
        nombre: PropTypes.number.isRequired,
      })
    ).isRequired,
    parClasse: PropTypes.arrayOf(
      PropTypes.shape({
        classeId: PropTypes.number,
        classeNom: PropTypes.string,
        positifs: PropTypes.number,
        aSurveiller: PropTypes.number,
        aModifier: PropTypes.number,
        graves: PropTypes.number,
        total: PropTypes.number,
      })
    ).isRequired,
    elevesAsuivre: PropTypes.arrayOf(
      PropTypes.shape({
        eleveId: PropTypes.number,
        eleveNom: PropTypes.string,
        classeNom: PropTypes.string,
      })
    ).isRequired,
    interventionsEnCours: PropTypes.number.isRequired,
    declenchementsNonTraites: PropTypes.number.isRequired,
  }).isRequired,
  classes: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Nom: PropTypes.string,
    })
  ).isRequired,
  classeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  depuis: PropTypes.string.isRequired,
  onFiltrer: PropTypes.func.isRequired,
  onVoirAlertes: PropTypes.func.isRequired,
};

export default PortraitDiscipline;
