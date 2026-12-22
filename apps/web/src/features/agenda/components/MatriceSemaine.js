import PropTypes from 'prop-types';
import { formaterDate } from '../../../shared/utils/dates';
import { categoriePrincipale, marquagesDuJour } from '../marquages';

const capitaliser = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/**
 * Vue d'ensemble de la semaine pour la direction : une ligne par classe
 * (ou par enseignant), une colonne par jour. Les jours marqués gardent leur
 * couleur ; un clic sur une ligne ouvre l'agenda détaillé de la classe ou de
 * l'enseignant.
 */
function MatriceSemaine({
  axe,
  lignes,
  jours,
  creneaux,
  devoirs,
  marquages,
  dateAujourdhui,
  onChoisirLigne,
  onOuvrirMarquage,
}) {
  const cle = axe === 'classe' ? 'classeId' : 'enseignantId';
  const detail = (c) => (axe === 'classe' ? c.enseignantNom : c.classeNom);

  return (
    <div className="matrice-defilement">
      <table className="matrice-semaine">
        <thead>
          <tr>
            <th scope="col" className="matrice-coin">
              {axe === 'classe' ? 'Classe' : 'Enseignant'}
            </th>
            {jours.map(({ jour, date }) => {
              const marques = marquagesDuJour(marquages, date);
              const categorie = categoriePrincipale(marques);
              return (
                <th
                  key={jour}
                  scope="col"
                  className={[
                    'matrice-jour',
                    date === dateAujourdhui && 'matrice-jour-actuel',
                    categorie && `marquage-${categorie}`,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className="matrice-jour-nom">{capitaliser(jour)}</span>
                  <span className="matrice-jour-date">{formaterDate(date, 'jourMois', date)}</span>
                  {marques.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`marquage-puce marquage-${m.categorie}`}
                      onClick={() => onOuvrirMarquage(m)}
                    >
                      {m.titre}
                    </button>
                  ))}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.id}>
              <th scope="row" className="matrice-ligne">
                <button type="button" onClick={() => onChoisirLigne(ligne.id)}>
                  <span className="matrice-ligne-nom">{ligne.nom}</span>
                  {ligne.detail && <span className="matrice-ligne-detail">{ligne.detail}</span>}
                </button>
              </th>
              {jours.map(({ jour, date }) => {
                const cours = creneaux.filter((c) => c[cle] === ligne.id && c.jour === jour);
                const aRemettre = devoirs.filter((d) => d[cle] === ligne.id && d.jour === jour);
                const categorie = categoriePrincipale(marquagesDuJour(marquages, date));
                return (
                  <td key={jour} className={categorie ? `marquage-fond-${categorie}` : undefined}>
                    {cours.map((c) => (
                      <p key={c.id} className="matrice-creneau" title={`${c.heureDebut} - ${c.heureFin} · ${c.coursNom} · ${detail(c)}`}>
                        <span className="matrice-creneau-cours">{c.coursNom}</span>
                        <span className="matrice-creneau-detail">
                          {c.heureDebut} · {detail(c)}
                        </span>
                      </p>
                    ))}
                    {aRemettre.map((d) => (
                      <p key={`d-${d.id}`} className="matrice-devoir">
                        À remettre : {d.coursNom}
                      </p>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

MatriceSemaine.propTypes = {
  axe: PropTypes.oneOf(['classe', 'enseignant']).isRequired,
  lignes: PropTypes.arrayOf(
    PropTypes.shape({ id: PropTypes.number, nom: PropTypes.string, detail: PropTypes.string })
  ).isRequired,
  jours: PropTypes.arrayOf(PropTypes.shape({ jour: PropTypes.string, date: PropTypes.string }))
    .isRequired,
  creneaux: PropTypes.arrayOf(PropTypes.object).isRequired,
  devoirs: PropTypes.arrayOf(PropTypes.object).isRequired,
  marquages: PropTypes.arrayOf(PropTypes.object).isRequired,
  dateAujourdhui: PropTypes.string,
  onChoisirLigne: PropTypes.func.isRequired,
  onOuvrirMarquage: PropTypes.func.isRequired,
};

export default MatriceSemaine;
