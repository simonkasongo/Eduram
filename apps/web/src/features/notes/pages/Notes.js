import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapEvaluation } from '../../../shared/api/eduramApi';
import { PERMISSIONS, ROLES, ROLES_SAISIE_NOTES, roleAPermission } from '../../../shared/rbac';
import { calculerTotaux, calculerPourcentage } from '../../../shared/utils/notes';
import TableauNotes from '../components/TableauNotes';
import CarteBulletin from '../components/CarteBulletin';
import SaisieNotes from '../components/SaisieNotes';
import {
  Alert,
  Button,
  Field,
  Modal,
  PageHeader,
  PageSkeleton,
  Select,
  useToast,
} from '../../../shared/components/ui';
import './Notes.css';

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
  const [saisieOuverte, setSaisieOuverte] = useState(false);
  // Incrémenté après une saisie pour recharger les évaluations.
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const peutSaisir =
    ROLES_SAISIE_NOTES.includes(utilisateur.role) &&
    roleAPermission(utilisateur.role, PERMISSIONS.NOTES_WRITE);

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
          // Après une saisie, on reste sur l'élève consulté.
          setEleveId((precedent) => precedent || String(elevesRows[0].Id));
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
  }, [utilisateur.id, utilisateur.role, version]);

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

  const terminerSaisie = ({ creees, enAttente, intitule, cours, eleveIds }) => {
    setSaisieOuverte(false);
    // Afficher un élève qui vient d'être coté plutôt que l'élève consulté avant.
    if (eleveIds?.length) setEleveId(String(eleveIds[0]));
    if (enAttente > 0) {
      toast.info(
        `Hors ligne : ${enAttente} cote${enAttente > 1 ? 's' : ''} « ${intitule} » seront envoyées à la reconnexion.`
      );
      return;
    }
    toast.success(
      `${creees} cote${creees > 1 ? 's' : ''} enregistrée${creees > 1 ? 's' : ''} : « ${intitule} », ${cours}.`
    );
    setVersion((v) => v + 1);
  };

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
        actions={
          peutSaisir && <Button onClick={() => setSaisieOuverte(true)}>Saisir des notes</Button>
        }
      />

      {peutSaisir && (
        <Modal
          open={saisieOuverte}
          onClose={() => setSaisieOuverte(false)}
          title="Saisir des notes"
          description="Une évaluation pour toute la classe : chaque élève reçoit sa cote."
          size="lg"
        >
          <SaisieNotes onAnnuler={() => setSaisieOuverte(false)} onEnregistre={terminerSaisie} />
        </Modal>
      )}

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
