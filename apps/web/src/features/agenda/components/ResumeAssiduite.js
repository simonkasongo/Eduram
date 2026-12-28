import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi, mapPresence } from '../../../shared/api/eduramApi';
import {
  calculerTauxPresence,
  compterParStatut,
  libellesStatutPresence,
  tonsStatutPresence,
} from '../../../shared/utils/presences';
import { formaterDate } from '../../../shared/utils/dates';
import { Badge } from '../../../shared/components/ui';

const NOMBRE_AFFICHE = 6;

/** Assiduité d'un enfant sous son emploi du temps : taux, totaux, derniers écarts. */
function ResumeAssiduite({ eleveId, onOuvrirJour }) {
  const [presences, setPresences] = useState(null);

  useEffect(() => {
    let annule = false;
    eduramApi.presences
      .lister()
      .then((lignes) => {
        if (!annule) setPresences(lignes.map(mapPresence).filter((p) => p.eleveId === eleveId));
      })
      // Un complément : son échec ne doit pas gêner la lecture de l'agenda.
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, [eleveId]);

  const ecarts = useMemo(
    () =>
      (presences || [])
        .filter((p) => p.statut !== 'present')
        .sort((a, b) => String(b.datePresence).localeCompare(String(a.datePresence)))
        .slice(0, NOMBRE_AFFICHE),
    [presences]
  );

  if (!presences) return null;
  const n = compterParStatut(presences);

  return (
    <section className="agenda-assiduite" aria-labelledby="agenda-assiduite-titre">
      <h2 id="agenda-assiduite-titre" className="app-section-title">
        Assiduité
      </h2>
      {presences.length === 0 ? (
        <p className="agenda-assiduite-texte">Aucune absence ni aucun retard signalé.</p>
      ) : (
        <p className="agenda-assiduite-texte">
          <strong>{calculerTauxPresence(presences)} % de présence</strong> aux appels enregistrés ·{' '}
          {n.absent || 0} absence{n.absent > 1 ? 's' : ''} non justifiée{n.absent > 1 ? 's' : ''} ·{' '}
          {n.absent_justifie || 0} justifiée{n.absent_justifie > 1 ? 's' : ''} · {n.retard || 0} retard
          {n.retard > 1 ? 's' : ''}
        </p>
      )}
      {ecarts.length > 0 && (
        <ul className="agenda-assiduite-liste">
          {ecarts.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onOuvrirJour(String(p.datePresence).slice(0, 10))}>
                {formaterDate(p.datePresence, 'long')}
                <Badge tone={tonsStatutPresence[p.statut] || 'neutral'}>
                  {libellesStatutPresence[p.statut] || p.statut}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

ResumeAssiduite.propTypes = {
  eleveId: PropTypes.number.isRequired,
  onOuvrirJour: PropTypes.func.isRequired,
};

export default ResumeAssiduite;
