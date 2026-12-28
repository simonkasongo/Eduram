import PropTypes from 'prop-types';
import { formaterDate } from '../../../shared/utils/dates';
import { Badge } from '../../../shared/components/ui';
import { libellesStatutPresence, tonsStatutPresence } from '../../../shared/utils/presences';
import { categoriePrincipale, marquagesDuJour } from '../marquages';

const dateLisible = (iso) => formaterDate(iso, 'jourMois', iso);

function capitaliser(texte) {
  return texte ? texte.charAt(0).toUpperCase() + texte.slice(1) : '';
}

/**
 * Grille de la semaine : une colonne par jour sur grand écran, une liste
 * empilée sur mobile (la bascule est faite par la media query d'Agenda.css).
 */
function GrilleSemaine({
  jours,
  creneaux,
  devoirs,
  evaluations,
  marquages = [],
  detailCreneau = 'enseignant',
  dateAujourdhui,
  onOuvrirMarquage,
  presencePour,
}) {
  return (
    <div className="agenda-grille">
      {jours.map(({ jour, date }) => {
        const creneauxDuJour = creneaux.filter((c) => c.jour === jour);
        const devoirsDuJour = devoirs.filter((d) => d.jour === jour);
        const evaluationsDuJour = evaluations.filter((e) => e.jour === jour);
        const marquagesJour = marquagesDuJour(marquages, date);
        const categorie = categoriePrincipale(marquagesJour);
        const vide =
          creneauxDuJour.length === 0 &&
          devoirsDuJour.length === 0 &&
          evaluationsDuJour.length === 0;
        const classes = [
          'agenda-jour',
          date === dateAujourdhui && 'agenda-jour-actuel',
          categorie && `agenda-jour-marque marquage-${categorie}`,
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <section key={jour} className={classes}>
            <header className="agenda-jour-entete">
              <span className="agenda-jour-nom">{capitaliser(jour)}</span>
              <span className="agenda-jour-date">{dateLisible(date)}</span>
            </header>

            {marquagesJour.length > 0 && (
              <div className="agenda-jour-marquages">
                {marquagesJour.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`marquage-puce marquage-${m.categorie}`}
                    onClick={() => onOuvrirMarquage?.(m)}
                    title="Voir le détail"
                  >
                    {m.titre}
                  </button>
                ))}
              </div>
            )}

            <div className="agenda-jour-corps">
              {creneauxDuJour.map((creneau) => {
                const statut = presencePour?.(creneau, date);
                return (
                  <article key={creneau.id} className="agenda-creneau">
                    <p className="agenda-creneau-heure">
                      {creneau.heureDebut} - {creneau.heureFin}
                    </p>
                    <p className="agenda-creneau-cours">{creneau.coursNom}</p>
                    {detailCreneau !== 'classe' && creneau.enseignantNom && (
                      <p className="agenda-creneau-detail">{creneau.enseignantNom}</p>
                    )}
                    {detailCreneau !== 'enseignant' && creneau.classeNom && (
                      <p className="agenda-creneau-detail">{creneau.classeNom}</p>
                    )}
                    {statut && (
                      <Badge tone={tonsStatutPresence[statut] || 'neutral'}>
                        {libellesStatutPresence[statut] || statut}
                      </Badge>
                    )}
                  </article>
                );
              })}

              {devoirsDuJour.map((devoir) => (
                <p key={`devoir-${devoir.id}`} className="agenda-pastille agenda-pastille-devoir">
                  <span className="agenda-pastille-etiquette">À remettre</span>
                  {devoir.coursNom ? `${devoir.coursNom} - ` : ''}
                  {devoir.titre}
                  {detailCreneau !== 'enseignant' && devoir.classeNom ? ` (${devoir.classeNom})` : ''}
                </p>
              ))}

              {evaluationsDuJour.map((evaluation) => (
                <p
                  key={`evaluation-${evaluation.id}`}
                  className="agenda-pastille agenda-pastille-evaluation"
                >
                  <span className="agenda-pastille-etiquette">Évaluation</span>
                  {evaluation.coursNom ? `${evaluation.coursNom} - ` : ''}
                  {evaluation.intitule}
                </p>
              ))}

              {vide && marquagesJour.length === 0 && (
                <p className="agenda-jour-vide">Rien de prévu.</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

GrilleSemaine.propTypes = {
  jours: PropTypes.arrayOf(
    PropTypes.shape({
      jour: PropTypes.string.isRequired,
      date: PropTypes.string.isRequired,
    })
  ).isRequired,
  creneaux: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      jour: PropTypes.string,
      heureDebut: PropTypes.string,
      heureFin: PropTypes.string,
      coursNom: PropTypes.string,
      enseignantNom: PropTypes.string,
    })
  ).isRequired,
  devoirs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      jour: PropTypes.string,
      titre: PropTypes.string,
      coursNom: PropTypes.string,
    })
  ).isRequired,
  evaluations: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      jour: PropTypes.string,
      intitule: PropTypes.string,
      coursNom: PropTypes.string,
    })
  ).isRequired,
  marquages: PropTypes.arrayOf(PropTypes.object),
  detailCreneau: PropTypes.oneOf(['enseignant', 'classe', 'tout']),
  dateAujourdhui: PropTypes.string,
  onOuvrirMarquage: PropTypes.func,
  /** (créneau, date) → statut de présence à afficher dans la case, ou `null`. */
  presencePour: PropTypes.func,
};

export default GrilleSemaine;
