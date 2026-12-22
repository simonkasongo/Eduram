import PropTypes from 'prop-types';
import { libelleCategorieSoi } from '../../../shared/rbac';
import { DataTable } from '../../../shared/components/ui';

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
          <DataTable
            mobile="compact"
            caption="Observations par classe"
            rowKey="classeId"
            rows={portrait.parClasse}
            columns={[
              { key: 'classeNom', header: 'Classe', primary: true },
              {
                key: 'positif',
                header: 'Positifs',
                align: 'right',
                render: (l) => <span className="soi-cellule-positif">{l.positifs}</span>,
              },
              {
                key: 'a_surveiller',
                header: 'À surveiller',
                align: 'right',
                render: (l) => <span className="soi-cellule-a_surveiller">{l.aSurveiller}</span>,
              },
              {
                key: 'a_modifier',
                header: 'À modifier',
                align: 'right',
                render: (l) => <span className="soi-cellule-a_modifier">{l.aModifier}</span>,
              },
              {
                key: 'grave',
                header: 'Graves',
                align: 'right',
                render: (l) => <span className="soi-cellule-grave">{l.graves}</span>,
              },
              {
                key: 'total',
                header: 'Total',
                align: 'right',
                render: (l) => <strong>{l.total}</strong>,
              },
            ]}
          />
        )}
      </div>

      <div className="app-section">
        <h2 className="app-section-title">Élèves à suivre</h2>
        {portrait.elevesAsuivre.length === 0 ? (
          <p className="app-empty">
            Aucun élève ne cumule de faits à modifier ou graves sur la période.
          </p>
        ) : (
          <DataTable
            mobile="compact"
            caption="Élèves à suivre"
            rowKey="eleveId"
            rows={portrait.elevesAsuivre}
            columns={[
              { key: 'eleveNom', header: 'Élève', primary: true },
              { key: 'classe', header: 'Classe', render: (l) => l.classeNom || '-' },
              {
                key: 'a_modifier',
                header: 'À modifier',
                align: 'right',
                render: (l) => <span className="soi-cellule-a_modifier">{l.aModifier}</span>,
              },
              {
                key: 'grave',
                header: 'Graves',
                align: 'right',
                render: (l) => <span className="soi-cellule-grave">{l.graves}</span>,
              },
              {
                key: 'positif',
                header: 'Positifs',
                align: 'right',
                render: (l) => <span className="soi-cellule-positif">{l.positifs}</span>,
              },
              {
                key: 'total',
                header: 'Total',
                align: 'right',
                render: (l) => <strong>{l.total}</strong>,
              },
            ]}
          />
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
