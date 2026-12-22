import { useEffect, useId, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { categoriePrincipale, marquagesDuJour } from '../marquages';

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

const libelleJourCourt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', timeZone: 'UTC' });
const libelleJourMois = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const libelleJourMoisAn = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** « 21 - 27 déc. 2026 », « 29 déc. - 4 janv. 2027 ». */
function libelleSemaine(lundi) {
  const debut = versDate(lundi);
  const fin = new Date(debut.getTime() + 6 * MS_PAR_JOUR);
  const memeMois = debut.getUTCMonth() === fin.getUTCMonth();
  const memeAnnee = debut.getUTCFullYear() === fin.getUTCFullYear();
  const gauche = memeMois
    ? libelleJourCourt.format(debut)
    : (memeAnnee ? libelleJourMois : libelleJourMoisAn).format(debut);
  return `${gauche} - ${libelleJourMoisAn.format(fin)}`;
}

/**
 * Sélecteur de semaine compact : un bouton affiche la semaine en cours
 * d'affichage et déroule un petit calendrier d'un mois, à la manière des
 * sites de réservation. Un clic sur un jour ouvre la semaine qui le contient.
 */
function CalendrierSemaines({ dateReference, aujourdhui, onChoisir, marquages = [] }) {
  const [ouvert, setOuvert] = useState(false);
  const lundiSelection = lundiDe(dateReference);
  const [moisAffiche, setMoisAffiche] = useState(() => premierDuMois(dateReference));
  const racine = useRef(null);
  const declencheur = useRef(null);
  const idPanneau = useId();

  // À chaque ouverture, le calendrier montre le mois de la semaine affichée.
  useEffect(() => {
    if (ouvert) setMoisAffiche(premierDuMois(dateReference));
  }, [ouvert, dateReference]);

  useEffect(() => {
    if (!ouvert) return undefined;
    const clicExterieur = (e) => {
      if (racine.current && !racine.current.contains(e.target)) setOuvert(false);
    };
    const echap = (e) => {
      if (e.key === 'Escape') {
        setOuvert(false);
        declencheur.current?.focus();
      }
    };
    document.addEventListener('mousedown', clicExterieur);
    document.addEventListener('keydown', echap);
    return () => {
      document.removeEventListener('mousedown', clicExterieur);
      document.removeEventListener('keydown', echap);
    };
  }, [ouvert]);

  const semaines = useMemo(() => semainesDuMois(moisAffiche), [moisAffiche]);

  const choisir = (jour) => {
    onChoisir(jour);
    setOuvert(false);
    declencheur.current?.focus();
  };

  return (
    <div className="calendrier-semaines" ref={racine}>
      <button
        type="button"
        ref={declencheur}
        className="calendrier-declencheur"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-controls={idPanneau}
        aria-label={`Choisir une semaine, semaine affichée : ${libelleSemaine(lundiSelection)}`}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <span>{libelleSemaine(lundiSelection)}</span>
        <svg className="calendrier-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {ouvert && (
        <div className="calendrier-panneau" id={idPanneau} role="dialog" aria-label="Choisir une semaine">
          <div className="calendrier-entete">
            <button
              type="button"
              className="calendrier-fleche"
              onClick={() => setMoisAffiche((m) => ajouterMois(m, -1))}
              aria-label="Mois précédent"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="calendrier-mois-titre" aria-live="polite">
              {libelleMois.format(versDate(moisAffiche))}
            </span>
            <button
              type="button"
              className="calendrier-fleche"
              onClick={() => setMoisAffiche((m) => ajouterMois(m, 1))}
              aria-label="Mois suivant"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <table className="calendrier-mois">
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
                    const marque = categoriePrincipale(marquagesDuJour(marquages, jour));
                    const classes = [
                      'calendrier-jour',
                      jour.slice(0, 7) !== moisAffiche.slice(0, 7) && 'calendrier-jour-hors-mois',
                      jour === aujourdhui && 'calendrier-jour-aujourdhui',
                      marque && `calendrier-jour-marque marquage-point-${marque}`,
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <td key={jour}>
                        <button
                          type="button"
                          className={classes}
                          onClick={() => choisir(jour)}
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
        </div>
      )}
    </div>
  );
}

CalendrierSemaines.propTypes = {
  dateReference: PropTypes.string.isRequired,
  aujourdhui: PropTypes.string.isRequired,
  onChoisir: PropTypes.func.isRequired,
  marquages: PropTypes.arrayOf(PropTypes.object),
};

export default CalendrierSemaines;
