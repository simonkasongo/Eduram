import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import {
  eduramApi,
  mapCreneauAgenda,
  mapDevoir,
  mapEvaluation,
} from '../../../shared/api/eduramApi';
import { ROLES } from '../../../shared/rbac';
import GrilleSemaine from '../components/GrilleSemaine';
import './Agenda.css';
import { Alert, LoadingState } from '../../../shared/components/ui';

const MS_PAR_JOUR = 86_400_000;

const formatLong = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function aujourdhuiIso() {
  const maintenant = new Date();
  const local = new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate()
  );
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(
    local.getDate()
  ).padStart(2, '0')}`;
}

function decaler(iso, nombreDeJours) {
  const base = Date.parse(`${iso}T00:00:00Z`);
  return new Date(base + nombreDeJours * MS_PAR_JOUR).toISOString().slice(0, 10);
}

function dateLongue(iso) {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : formatLong.format(date);
}

function nomEleve(ligne) {
  return [ligne.Prenom, ligne.Postnom, ligne.Nom].filter(Boolean).join(' ');
}

function Agenda() {
  const { utilisateur } = useAuth();
  const [dateReference, setDateReference] = useState(aujourdhuiIso);
  const [eleves, setEleves] = useState([]);
  const [eleveId, setEleveId] = useState('');
  const [semaine, setSemaine] = useState(null);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let annule = false;
    eduramApi.agenda
      .elevesAccessibles()
      .then((lignes) => {
        if (annule) return;
        setEleves(lignes);
        if (utilisateur.role === ROLES.ELEVE) setEleveId(String(utilisateur.id));
        else if (lignes[0]) setEleveId(String(lignes[0].Id));
      })
      .catch((err) => {
        if (!annule) setErreur(err.message);
      });
    return () => {
      annule = true;
    };
  }, [utilisateur.id, utilisateur.role]);

  useEffect(() => {
    let annule = false;
    setChargement(true);
    eduramApi.agenda
      .semaine({ date: dateReference, eleveId })
      .then((donnees) => {
        if (!annule) {
          setSemaine(donnees);
          setErreur('');
        }
      })
      .catch((err) => {
        if (!annule) setErreur(err.message);
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, [dateReference, eleveId]);

  const creneaux = useMemo(
    () => (semaine?.creneaux || []).map(mapCreneauAgenda),
    [semaine]
  );
  const devoirs = useMemo(
    () =>
      (semaine?.devoirs || []).map((ligne) => ({
        ...mapDevoir(ligne),
        jour: ligne.JourSemaine,
      })),
    [semaine]
  );
  const evaluations = useMemo(
    () =>
      (semaine?.evaluations || []).map((ligne) => ({
        ...mapEvaluation(ligne),
        jour: ligne.JourSemaine,
      })),
    [semaine]
  );

  /* Le serveur renvoie les sept jours ; le dimanche n'est affiché que s'il
     porte réellement quelque chose, pour ne rien masquer. */
  const joursAffiches = useMemo(() => {
    const jours = semaine?.jours || [];
    return jours.filter((entree, index) => {
      if (index < 6) return true;
      return (
        creneaux.some((c) => c.jour === entree.jour) ||
        devoirs.some((d) => d.jour === entree.jour) ||
        evaluations.some((e) => e.jour === entree.jour)
      );
    });
  }, [semaine, creneaux, devoirs, evaluations]);

  const aujourdhui = aujourdhuiIso();
  const plusieursEleves = eleves.length > 1;

  return (
    <div className="agenda-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Agenda</p>
        <h1 className="app-page-title">Ma semaine</h1>
        <p className="app-page-subtitle">
          Horaire de la classe, devoirs à remettre et évaluations publiées, positionnés
          sur le bon jour.
        </p>
      </header>

      <div className="agenda-barre">
        <div className="agenda-navigation">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setDateReference((iso) => decaler(iso, -7))}
          >
            ← Semaine précédente
          </button>
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => setDateReference(aujourdhuiIso())}
          >
            Aujourd’hui
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setDateReference((iso) => decaler(iso, 7))}
          >
            Semaine suivante →
          </button>
        </div>

        {plusieursEleves && (
          <label className="agenda-select-eleve">
            Élève
            <select value={eleveId} onChange={(evenement) => setEleveId(evenement.target.value)}>
              {eleves.map((eleve) => (
                <option key={eleve.Id} value={eleve.Id}>
                  {nomEleve(eleve)}
                  {eleve.ClasseNom ? ` — ${eleve.ClasseNom}` : ''}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {semaine && (
        <p className="agenda-periode">
          Semaine du {dateLongue(semaine.debutSemaine)} au {dateLongue(semaine.finSemaine)}
          {semaine.classeNom ? ` · ${semaine.classeNom}` : ''}
        </p>
      )}

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {chargement && <LoadingState label="Chargement de l’agenda…" variant="table" rows={6} columns={5} />}

      {!chargement && !erreur && joursAffiches.length === 0 && (
        <p className="app-empty">
          Aucun horaire disponible : l’élève n’est rattaché à aucune classe.
        </p>
      )}

      {!chargement && joursAffiches.length > 0 && (
        <GrilleSemaine
          jours={joursAffiches}
          creneaux={creneaux}
          devoirs={devoirs}
          evaluations={evaluations}
          dateAujourdhui={aujourdhui}
        />
      )}
    </div>
  );
}

export default Agenda;
