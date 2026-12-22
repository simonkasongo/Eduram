import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { CATEGORIES_EVENEMENT, libelleCategorieEvenement } from '../../../shared/rbac';
import { periodeCourte } from '../marquages';

function Liste({ titre, evenements, selection, onOuvrir }) {
  if (evenements.length === 0) return null;
  return (
    <section className="dates-groupe">
      <h3 className="dates-groupe-titre">{titre}</h3>
      <ul className="dates-liste">
        {evenements.map((e) => (
          <li key={e.id}>
            <button
              type="button"
              className={`dates-item marquage-bord-${e.categorie}${
                selection === e.id ? ' dates-item-actif' : ''
              }`}
              onClick={() => onOuvrir(e)}
            >
              <span className="dates-item-date">{periodeCourte(e)}</span>
              <span className="dates-item-titre">{e.titre}</span>
              <span className="dates-item-categorie">
                {libelleCategorieEvenement(e.categorie)}
                {e.publicCible === 'personnel' ? ' · personnel' : ''}
                {e.publicCible === 'classe' && e.classeNom ? ` · ${e.classeNom}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

Liste.propTypes = {
  titre: PropTypes.string.isRequired,
  evenements: PropTypes.arrayOf(PropTypes.object).isRequired,
  selection: PropTypes.number,
  onOuvrir: PropTypes.func.isRequired,
};

/**
 * Colonne de droite : dates importantes de la semaine affichée et des
 * semaines suivantes. Un clic ouvre la date dans une fenêtre.
 */
function PanneauDatesImportantes({
  evenements,
  debutSemaine,
  finSemaine,
  selection,
  peutAjouter,
  onAjouter,
  onOuvrir,
}) {
  const { semaine, aVenir, passees } = useMemo(() => {
    const dansSemaine = evenements.filter((e) => e.dateFin >= debutSemaine && e.dateDebut <= finSemaine);
    return {
      semaine: dansSemaine,
      aVenir: evenements.filter((e) => e.dateDebut > finSemaine).slice(0, 8),
      passees: evenements
        .filter((e) => e.dateFin < debutSemaine)
        .slice(-3)
        .reverse(),
    };
  }, [evenements, debutSemaine, finSemaine]);

  const categoriesPresentes = CATEGORIES_EVENEMENT.filter((c) =>
    evenements.some((e) => e.categorie === c.value)
  );

  return (
    <aside className="agenda-panneau" aria-label="Dates importantes">
      <div className="agenda-panneau-entete">
        <h2>Dates importantes</h2>
        {peutAjouter && (
          <button type="button" className="agenda-panneau-ajouter" onClick={onAjouter}>
            + Ajouter
          </button>
        )}
      </div>

      {evenements.length === 0 ? (
        <p className="agenda-panneau-vide">
          Aucune date marquée sur cette période.
          {peutAjouter ? ' Ajoutez les congés, examens et réunions de l’établissement.' : ''}
        </p>
      ) : (
        <>
          <Liste titre="Cette semaine" evenements={semaine} selection={selection} onOuvrir={onOuvrir} />
          <Liste titre="À venir" evenements={aVenir} selection={selection} onOuvrir={onOuvrir} />
          <Liste titre="Récemment" evenements={passees} selection={selection} onOuvrir={onOuvrir} />
          {semaine.length === 0 && aVenir.length === 0 && passees.length === 0 && (
            <p className="agenda-panneau-vide">Aucune date autour de cette semaine.</p>
          )}
        </>
      )}

      {categoriesPresentes.length > 0 && (
        <ul className="agenda-legende" aria-label="Légende des couleurs">
          {categoriesPresentes.map((c) => (
            <li key={c.value}>
              <span className={`agenda-legende-pastille marquage-${c.value}`} aria-hidden="true" />
              {c.label}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

PanneauDatesImportantes.propTypes = {
  evenements: PropTypes.arrayOf(PropTypes.object).isRequired,
  debutSemaine: PropTypes.string.isRequired,
  finSemaine: PropTypes.string.isRequired,
  selection: PropTypes.number,
  peutAjouter: PropTypes.bool,
  onAjouter: PropTypes.func,
  onOuvrir: PropTypes.func.isRequired,
};

export default PanneauDatesImportantes;
