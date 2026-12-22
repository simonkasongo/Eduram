import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapPresence } from '../../../shared/api/eduramApi';
import { PERMISSIONS, ROLES, roleAPermission } from '../../../shared/rbac';
import {
  calculerTauxPresence,
  compterParStatut,
  libellesStatutPresence,
} from '../../../shared/utils/presences';
import { correspond } from '../../../shared/utils/recherche';
import { formaterDate } from '../../../shared/utils/dates';
import TableauPresences from '../components/TableauPresences';
import FeuilleAppel from '../components/FeuilleAppel';
import {
  Alert,
  Button,
  Field,
  FilterPanel,
  Input,
  Modal,
  PageHeader,
  PageSkeleton,
  Select,
  StatStrip,
  useToast,
} from '../../../shared/components/ui';
import './Presences.css';

const FILTRES_VIDES = { recherche: '', statut: '', date: '' };

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

function Presences() {
  const { utilisateur } = useAuth();
  const [presences, setPresences] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [appelOuvert, setAppelOuvert] = useState(false);
  const [version, setVersion] = useState(0);
  const [filtres, setFiltres] = useState(FILTRES_VIDES);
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

  const lignes = useMemo(
    () =>
      presences.filter(
        (p) =>
          (!filtres.statut || p.statut === filtres.statut) &&
          (!filtres.date || String(p.datePresence).slice(0, 10) === filtres.date) &&
          correspond(filtres.recherche, [p.eleveNom])
      ),
    [presences, filtres]
  );
  const filtrer = (champ) => (e) => setFiltres((f) => ({ ...f, [champ]: e.target.value }));

  const terminerAppel = (resultat) => {
    setAppelOuvert(false);
    const jour = formaterDate(resultat.date, 'long');
    if (resultat.horsLigne) {
      toast.info(
        `Hors ligne : l’appel de ${resultat.classeNom} du ${jour} sera envoyé à la reconnexion.`
      );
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
            : `${pluriel(presences.length, 'relevé')} d’appel.`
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

      {presences.length > 0 && (
        <>
          <StatStrip
            label="Assiduité"
            items={[
              { key: 'taux', label: 'Taux de présence', value: `${taux} %` },
              { key: 'presents', label: 'Présences', value: compteurs.present || 0 },
              {
                key: 'retards',
                label: 'Retards',
                value: compteurs.retard || 0,
                tone: compteurs.retard ? 'warning' : 'neutral',
              },
              {
                key: 'absences',
                label: 'Absences',
                value: compteurs.absent || 0,
                tone: compteurs.absent ? 'danger' : 'neutral',
              },
              {
                key: 'justifiees',
                label: 'Absences justifiées',
                value: compteurs.absent_justifie || 0,
              },
            ]}
          />
          <FilterPanel
            actifs={Object.values(filtres).filter((v) => v.trim()).length}
            resultats={lignes.length}
            total={presences.length}
            onReset={() => setFiltres(FILTRES_VIDES)}
          >
            {utilisateur.role !== ROLES.ELEVE && (
              <Field label="Élève">
                <Input
                  type="search"
                  placeholder="Nom de l’élève"
                  value={filtres.recherche}
                  onChange={filtrer('recherche')}
                />
              </Field>
            )}
            <Field label="Statut">
              <Select value={filtres.statut} onChange={filtrer('statut')}>
                <option value="">Tous</option>
                {Object.entries(libellesStatutPresence).map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date">
              <Input type="date" value={filtres.date} onChange={filtrer('date')} />
            </Field>
          </FilterPanel>
        </>
      )}

      <TableauPresences lignes={lignes} filtre={presences.length > 0} />
    </div>
  );
}

export default Presences;
