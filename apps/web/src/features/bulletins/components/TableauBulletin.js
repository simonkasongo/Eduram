import PropTypes from 'prop-types';
import {
  CATEGORIES_BRANCHES,
  LIBELLES_CATEGORIES_BRANCHES,
  SEUIL_REUSSITE,
} from '../../../shared/rbac';

const ORDRE_CATEGORIES = [
  CATEGORIES_BRANCHES.PRINCIPALE,
  CATEGORIES_BRANCHES.SECONDAIRE,
  CATEGORIES_BRANCHES.PRATIQUE,
  CATEGORIES_BRANCHES.CONDUITE,
];

function formaterNombre(valeur, decimales = 2) {
  return Number(valeur || 0).toFixed(decimales);
}

function grouper(lignes) {
  return ORDRE_CATEGORIES.map((categorie) => {
    const lignesCategorie = lignes.filter(
      (l) => (l.categorie || CATEGORIES_BRANCHES.PRINCIPALE) === categorie
    );
    return {
      categorie,
      libelle: LIBELLES_CATEGORIES_BRANCHES[categorie],
      lignes: lignesCategorie,
      total: lignesCategorie.reduce((s, l) => s + Number(l.points || 0), 0),
      maxima: lignesCategorie.reduce((s, l) => s + Number(l.maxima || 0), 0),
    };
  }).filter((groupe) => groupe.lignes.length > 0);
}

function TableauBulletin({
  eleve,
  classe,
  periode,
  lignes,
  total,
  maxima,
  pourcentage,
  mention,
  place,
  effectif,
  reussi,
}) {
  const groupes = grouper(lignes);

  return (
    <section className="bulletin-detail">
      <header className="bulletin-detail-entete">
        <div>
          <h2 className="bulletin-detail-nom">{eleve?.nomComplet || '—'}</h2>
          <p className="bulletin-detail-meta">
            {[classe?.nom, periode?.libelle, periode?.anneeLibelle].filter(Boolean).join(' — ')}
            {eleve?.matricule ? ` · Matricule ${eleve.matricule}` : ''}
          </p>
        </div>
        <span className={`bulletin-verdict ${reussi ? 'bulletin-verdict-reussi' : 'bulletin-verdict-echec'}`}>
          {reussi ? 'Réussi' : 'Échec'} (seuil {SEUIL_REUSSITE} %)
        </span>
      </header>

      {groupes.length === 0 ? (
        <p className="app-empty">Aucune cote publiée pour cette période.</p>
      ) : (
        <table className="tableau-notes bulletin-branches">
          <thead>
            <tr>
              <th>Branche</th>
              <th>Points</th>
              <th>Maximum</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            {groupes.map((groupe) => [
              <tr key={`cat-${groupe.categorie}`} className="bulletin-categorie">
                <th colSpan={4}>{groupe.libelle}</th>
              </tr>,
              ...groupe.lignes.map((ligne) => (
                <tr key={`${groupe.categorie}-${ligne.coursId ?? ligne.coursNom}`}>
                  <td className="bulletin-branche">{ligne.coursNom}</td>
                  <td>{formaterNombre(ligne.points)}</td>
                  <td>{formaterNombre(ligne.maxima, 0)}</td>
                  <td>{formaterNombre(ligne.pourcentage, 1)} %</td>
                </tr>
              )),
              <tr key={`sous-total-${groupe.categorie}`} className="bulletin-sous-total">
                <td>Sous-total</td>
                <td>{formaterNombre(groupe.total)}</td>
                <td>{formaterNombre(groupe.maxima, 0)}</td>
                <td>
                  {groupe.maxima
                    ? `${formaterNombre((groupe.total / groupe.maxima) * 100, 1)} %`
                    : '—'}
                </td>
              </tr>,
            ])}
          </tbody>
          <tfoot>
            <tr>
              <td>Total général</td>
              <td>{formaterNombre(total)}</td>
              <td>{formaterNombre(maxima, 0)}</td>
              <td>{formaterNombre(pourcentage, 1)} %</td>
            </tr>
          </tfoot>
        </table>
      )}

      <div className="bulletin-synthese">
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">
            {formaterNombre(total)} / {formaterNombre(maxima, 0)}
          </span>
          <span className="bulletin-case-libelle">Total des points</span>
        </div>
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">{formaterNombre(pourcentage, 1)} %</span>
          <span className="bulletin-case-libelle">Pourcentage général</span>
        </div>
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">{place ? `${place} / ${effectif}` : '—'}</span>
          <span className="bulletin-case-libelle">Place dans la classe</span>
        </div>
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">{mention || '—'}</span>
          <span className="bulletin-case-libelle">Mention</span>
        </div>
      </div>
    </section>
  );
}

TableauBulletin.propTypes = {
  eleve: PropTypes.shape({
    nomComplet: PropTypes.string,
    matricule: PropTypes.string,
  }),
  classe: PropTypes.shape({
    nom: PropTypes.string,
    niveau: PropTypes.string,
  }),
  periode: PropTypes.shape({
    libelle: PropTypes.string,
    anneeLibelle: PropTypes.string,
  }),
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      coursId: PropTypes.number,
      coursNom: PropTypes.string,
      categorie: PropTypes.string,
      points: PropTypes.number,
      maxima: PropTypes.number,
      pourcentage: PropTypes.number,
    })
  ).isRequired,
  total: PropTypes.number,
  maxima: PropTypes.number,
  pourcentage: PropTypes.number,
  mention: PropTypes.string,
  place: PropTypes.number,
  effectif: PropTypes.number,
  reussi: PropTypes.bool,
};

export default TableauBulletin;
