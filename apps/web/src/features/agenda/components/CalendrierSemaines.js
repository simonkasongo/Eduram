import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';

const MS_PAR_JOUR = 86_400_000;
const JOURS_COURTS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const JOURS_LONGS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

const libelleMois = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const libelleJour = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/* Les dates circulent en ISO (AAAA-MM-JJ) et sont calculées en UTC, pour ne
   jamais glisser d'un jour selon le fuseau du navigateur. */
const versDate = (iso) => new Date(`${iso}T00:00:00Z`);
const versIso = (date) => date.toISOString().slice(0, 10);

/** Lundi de la semaine qui contient `iso`. */
export function lundiDe(iso) {
  const date = versDate(iso);
  const decalage = (date.getUTCDay() + 6) % 7;
  return versIso(new Date(date.getTime() - decalage * MS_PAR_JOUR));
}

function premierDuMois(iso) {
  return `${iso.slice(0, 7)}-01`;
}

function ajouterMois(isoPremier, nombre) {
  const date = versDate(isoPremier);
  return versIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + nombre, 1)));
}

/** Semaines (lundi → dimanche) qui couvrent le mois commençant à `isoPremier`. */
function semainesDuMois(isoPremier) {
  const mois = isoPremier.slice(0, 7);
  const semaines = [];
  // Comparaison de chaînes AAAA-MM : valable aussi au passage d'une année.
  for (let lundi = lundiDe(isoPremier); lundi.slice(0, 7) <= mois; ) {
    const debut = versDate(lundi).getTime();
    const jours = Array.from({ length: 7 }, (_, i) => versIso(new Date(debut + i * MS_PAR_JOUR)));
    semaines.push({ lundi, jours });
    lundi = versIso(new Date(debut + 7 * MS_PAR_JOUR));
  }
  return semaines;
}

function useMoisVisibles() {
  const requete = '(min-width: 760px)';
  const lire = () =>
    typeof window.matchMedia === 'function' && window.matchMedia(requete).matches ? 2 : 1;
  const [nombre, setNombre] = useState(lire);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(requete);
    const changer = () => setNombre(media.matches ? 2 : 1);
    media.addEventListener?.('change', changer);
    return () => media.removeEventListener?.('change', changer);
  }, []);
  return nombre;
}

/**
 * Calendrier de sélection d'une semaine, à la manière des sites de
 * réservation : deux mois côte à côte (un seul sur téléphone), la semaine
 * affichée surlignée ; un clic sur un jour ouvre la semaine qui le contient.
 */
function CalendrierSemaines({ dateReference, aujourdhui, onChoisir }) {
  const nbMois = useMoisVisibles();
  const lundiSelection = lundiDe(dateReference);
  const [premierMois, setPremierMois] = useState(() => premierDuMois(dateReference));

  // La semaine choisie par les boutons reste visible dans le calendrier.
  useEffect(() => {
    const mois = premierDuMois(dateReference);
    const dernierVisible = ajouterMois(premierMois, nbMois - 1);
    if (mois < premierMois || mois > dernierVisible) setPremierMois(mois);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateReference, nbMois]);

  const mois = useMemo(
    () =>
      Array.from({ length: nbMois }, (_, i) => {
        const debut = ajouterMois(premierMois, i);
        return { debut, semaines: semainesDuMois(debut) };
      }),
    [premierMois, nbMois]
  );

  return (
    <div className="calendrier-semaines">
      <button
        type="button"
        className="calendrier-fleche calendrier-fleche-precedent"
        onClick={() => setPremierMois((m) => ajouterMois(m, -1))}
        aria-label="Mois précédent"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div className="calendrier-mois-liste">
        {mois.map(({ debut, semaines }) => (
          <table key={debut} className="calendrier-mois">
            <caption className="calendrier-mois-titre">{libelleMois.format(versDate(debut))}</caption>
            <thead>
              <tr>
                {JOURS_COURTS.map((j, i) => (
                  <th key={JOURS_LONGS[i]} scope="col" abbr={JOURS_LONGS[i]}>
                    {j}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {semaines.map(({ lundi, jours }) => (
                <tr
                  key={lundi}
                  className={lundi === lundiSelection ? 'calendrier-semaine-choisie' : undefined}
                >
                  {jours.map((jour) => {
                    const horsMois = jour.slice(0, 7) !== debut.slice(0, 7);
                    const classes = [
                      'calendrier-jour',
                      horsMois && 'calendrier-jour-hors-mois',
                      jour === aujourdhui && 'calendrier-jour-aujourdhui',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <td key={jour}>
                        <button
                          type="button"
                          className={classes}
                          onClick={() => onChoisir(jour)}
                          aria-label={`Semaine du ${libelleJour.format(versDate(jour))}`}
                          aria-pressed={lundi === lundiSelection}
                        >
                          {Number(jour.slice(8, 10))}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>

      <button
        type="button"
        className="calendrier-fleche calendrier-fleche-suivant"
        onClick={() => setPremierMois((m) => ajouterMois(m, 1))}
        aria-label="Mois suivant"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

CalendrierSemaines.propTypes = {
  dateReference: PropTypes.string.isRequired,
  aujourdhui: PropTypes.string.isRequired,
  onChoisir: PropTypes.func.isRequired,
};

export default CalendrierSemaines;
