import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapPresence } from '../../../shared/api/eduramApi';
import { PERMISSIONS, ROLES, roleAPermission } from '../../../shared/rbac';
import { calculerTauxPresence, compterParStatut } from '../../../shared/utils/presences';
import { formaterDate } from '../../../shared/utils/dates';
import TableauPresences from '../components/TableauPresences';
import FeuilleAppel from '../components/FeuilleAppel';
import {
  Alert,
  Button,
  Modal,
  PageHeader,
  PageSkeleton,
  useToast,
} from '../../../shared/components/ui';
import './Presences.css';

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

function Presences() {
  const { utilisateur } = useAuth();
  const [presences, setPresences] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [appelOuvert, setAppelOuvert] = useState(false);
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const peutFaireAppel = roleAPermission(utilisateur.role, PERMISSIONS.PRESENCES_WRITE);

  useEffect(() => {
    let annule = false;
    eduramApi.presences
      .lister()
      .then((rows) => {
        if (!annule) setPresences(rows.map(mapPresence));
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
  }, [version]);

  const taux = useMemo(() => calculerTauxPresence(presences), [presences]);
  const compteurs = useMemo(() => compterParStatut(presences), [presences]);

  const terminerAppel = (resultat) => {
    setAppelOuvert(false);
    const jour = formaterDate(resultat.date, 'long');
    if (resultat.horsLigne) {
      toast.info(`Hors ligne : l’appel de ${resultat.classeNom} du ${jour} sera envoyé à la reconnexion.`);
      return;
    }
    const { present = 0, retard = 0, absent = 0 } = resultat.compteurs;
    toast.success(
      `Appel de ${resultat.classeNom} du ${jour} enregistré : ${pluriel(present, 'présent')}, ` +
        `${retard} en retard, ${pluriel(absent, 'absent')}.`
    );
    if (resultat.justifiesConserves > 0) {
      toast.info(
        `${pluriel(resultat.justifiesConserves, 'absence justifiée')} par le secrétariat ` +
          `${resultat.justifiesConserves > 1 ? 'ont été conservées' : 'a été conservée'}.`
      );
    }
    setVersion((v) => v + 1);
  };

  if (chargement) return <PageSkeleton label="Chargement des présences…" variant="table" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  const titre =
    utilisateur.role === ROLES.ELEVE
      ? 'Mes présences'
      : utilisateur.role === ROLES.PARENT
        ? 'Présences de mes enfants'
        : 'Suivi d’assiduité';

  return (
    <div className="presences-page app-page">
      <PageHeader
        eyebrow="Vie scolaire"
        title={titre}
        subtitle={
          presences.length === 0
            ? 'Aucune présence enregistrée pour l’instant.'
            : `Taux de présence ${taux} % - ${pluriel(compteurs.present || 0, 'présence')}, ` +
              `${compteurs.retard || 0} retard${(compteurs.retard || 0) > 1 ? 's' : ''}, ` +
              `${pluriel(compteurs.absent || 0, 'absence')}.`
        }
        actions={
          peutFaireAppel && <Button onClick={() => setAppelOuvert(true)}>Faire l’appel</Button>
        }
      />

      {peutFaireAppel && (
        <Modal
          open={appelOuvert}
          onClose={() => setAppelOuvert(false)}
          title="Faire l’appel"
          description="Tous les élèves sont présents par défaut : marquez seulement les retards et les absences."
          size="lg"
        >
          <FeuilleAppel onAnnuler={() => setAppelOuvert(false)} onEnregistre={terminerAppel} />
        </Modal>
      )}

      <TableauPresences lignes={presences} />
    </div>
  );
}

export default Presences;
