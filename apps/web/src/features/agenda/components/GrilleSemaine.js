import PropTypes from 'prop-types';

const formatJour = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

function dateLisible(iso) {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : formatJour.format(date);
}

function capitaliser(texte) {
  return texte ? texte.charAt(0).toUpperCase() + texte.slice(1) : '';
}

/**
 * Grille de la semaine : une colonne par jour sur grand écran, une liste
 * empilée sur mobile (la bascule est faite par la media query d'Agenda.css).
 */
function GrilleSemaine({ jours, creneaux, devoirs, evaluations, dateAujourdhui }) {
  return (
    <div className="agenda-grille">
      {jours.map(({ jour, date }) => {
        const creneauxDuJour = creneaux.filter((c) => c.jour === jour);
        const devoirsDuJour = devoirs.filter((d) => d.jour === jour);
        const evaluationsDuJour = evaluations.filter((e) => e.jour === jour);
        const vide =
          creneauxDuJour.length === 0 &&
          devoirsDuJour.length === 0 &&
          evaluationsDuJour.length === 0;

        return (
          <section
            key={jour}
            className={`agenda-jour${date === dateAujourdhui ? ' agenda-jour-actuel' : ''}`}
          >
            <header className="agenda-jour-entete">
              <span className="agenda-jour-nom">{capitaliser(jour)}</span>
              <span className="agenda-jour-date">{dateLisible(date)}</span>
            </header>

            <div className="agenda-jour-corps">
              {creneauxDuJour.map((creneau) => (
                <article key={creneau.id} className="agenda-creneau">
                  <p className="agenda-creneau-heure">
                    {creneau.heureDebut} – {creneau.heureFin}
                  </p>
                  <p className="agenda-creneau-cours">{creneau.coursNom}</p>
                  <p className="agenda-creneau-detail">
                    {[
                      creneau.salle ? `Salle ${creneau.salle}` : null,
                      creneau.enseignantNom || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </article>
              ))}

              {devoirsDuJour.map((devoir) => (
                <p key={`devoir-${devoir.id}`} className="agenda-pastille agenda-pastille-devoir">
                  <span className="agenda-pastille-etiquette">À remettre</span>
                  {devoir.coursNom ? `${devoir.coursNom} — ` : ''}
                  {devoir.titre}
                </p>
              ))}

              {evaluationsDuJour.map((evaluation) => (
                <p
                  key={`evaluation-${evaluation.id}`}
                  className="agenda-pastille agenda-pastille-evaluation"
                >
                  <span className="agenda-pastille-etiquette">Évaluation</span>
                  {evaluation.coursNom ? `${evaluation.coursNom} — ` : ''}
                  {evaluation.intitule}
                </p>
              ))}

              {vide && <p className="agenda-jour-vide">Rien de prévu.</p>}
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
      salle: PropTypes.string,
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
  dateAujourdhui: PropTypes.string,
};

export default GrilleSemaine;
