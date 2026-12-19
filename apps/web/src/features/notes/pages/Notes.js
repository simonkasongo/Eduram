import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapEvaluation } from '../../../shared/api/eduramApi';
import { ROLES } from '../../../shared/rbac';
import { calculerTotaux, calculerPourcentage } from '../../../shared/utils/notes';
import TableauNotes from '../components/TableauNotes';
import CarteBulletin from '../components/CarteBulletin';
import './Notes.css';
import { Alert, Field, PageHeader, PageSkeleton, Select } from '../../../shared/components/ui';

function nomComplet(e) {
  return [e.Prenom, e.Postnom, e.Nom].filter(Boolean).join(' ');
}

function Notes() {
  const { utilisateur } = useAuth();
  const [evaluations, setEvaluations] = useState([]);
  const [eleves, setEleves] = useState([]);
  const [eleveId, setEleveId] = useState('');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let annule = false;
    Promise.all([eduramApi.notes.lister(), eduramApi.notes.eleves().catch(() => [])])
      .then(([rows, elevesRows]) => {
        if (annule) return;
        setEvaluations(rows.map(mapEvaluation));
        setEleves(elevesRows);
        if (utilisateur.role === ROLES.ELEVE) {
          setEleveId(String(utilisateur.id));
        } else if (elevesRows[0]) {
          setEleveId(String(elevesRows[0].Id));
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
  }, [utilisateur.id, utilisateur.role]);

  const notesFiltrees = useMemo(() => {
    if (!eleveId) return evaluations;
    return evaluations.filter((n) => String(n.eleveId) === String(eleveId));
  }, [evaluations, eleveId]);

  const eleveCourant = eleves.find((e) => String(e.Id) === String(eleveId));
  const { pointsObtenus, pointsMax } = useMemo(
    () => calculerTotaux(notesFiltrees),
    [notesFiltrees]
  );
  const pourcentage = useMemo(
    () => calculerPourcentage(notesFiltrees),
    [notesFiltrees]
  );

  if (chargement) return <PageSkeleton label="Chargement des notes…" variant="table" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="notes-page app-page">
      <PageHeader
        eyebrow="Pédagogie"
        title="Notes"
        subtitle={
          utilisateur.role === ROLES.ELEVE
            ? 'Vos évaluations et votre moyenne générale.'
            : 'Sélectionnez un élève pour afficher ses évaluations et sa moyenne.'
        }
      />

      {utilisateur.role !== ROLES.ELEVE && eleves.length > 0 && (
        <Field label="Élève" className="notes-select-eleve">
          <Select value={eleveId} onChange={(e) => setEleveId(e.target.value)}>
            {eleves.map((e) => (
              <option key={e.Id} value={e.Id}>
                {nomComplet(e)}
                {e.ClasseNom ? ` — ${e.ClasseNom}` : ''}
                {e.OptionScolaire ? ` (${e.OptionScolaire})` : ''}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {eleveCourant && (
        <CarteBulletin
          eleveNom={nomComplet(eleveCourant)}
          pointsObtenus={pointsObtenus}
          pointsMax={pointsMax}
          pourcentage={pourcentage}
          rang={null}
          effectif={eleves.length || null}
        />
      )}

      <TableauNotes
        lignes={notesFiltrees}
        colonneEleve={utilisateur.role === ROLES.PARENT && eleves.length > 1}
      />
    </div>
  );
}

export default Notes;
