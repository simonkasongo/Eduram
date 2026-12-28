import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import { eduramApi, mapRessource } from '../../../shared/api/eduramApi';
import { PERMISSIONS, roleAPermission } from '../../../shared/rbac';
import CarteRessource from '../components/CarteRessource';
import FormulaireRessource from '../components/FormulaireRessource';
import { Alert, ConfirmDialog, PageSkeleton, useToast } from '../../../shared/components/ui';
import './Ressources.css';

const SANS_COURS = 'Ressources générales';

/* `ClassesPartagees` est renvoyée par l'API en liste d'identifiants séparés par
   des virgules : elle alimente les cases du panneau de partage. */
function versRessource(ligne) {
  return {
    ...mapRessource(ligne),
    classeIds: String(ligne.ClassesPartagees || '')
      .split(',')
      .filter(Boolean)
      .map(Number)
      .filter(Number.isInteger),
  };
}

function Ressources() {
  const { utilisateur } = useAuth();
  const { enfant } = useEnfant();
  const enfantId = enfant?.id;
  const peutEcrire = roleAPermission(utilisateur.role, PERMISSIONS.RESSOURCES_WRITE);

  const [ressources, setRessources] = useState([]);
  const [dossiers, setDossiers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [aSupprimer, setASupprimer] = useState(null);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);
  const [cours, setCours] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const toast = useToast();

  const rechargerRessources = useCallback(async () => {
    const lignes = await eduramApi.ressources.lister();
    setRessources(lignes.map(versRessource));
  }, []);

  useEffect(() => {
    let annule = false;
    Promise.all([
      eduramApi.ressources.lister({ eleveId: enfantId }),
      eduramApi.ressources.dossiers().catch(() => []),
      peutEcrire ? eduramApi.classes().catch(() => []) : Promise.resolve([]),
      peutEcrire ? eduramApi.enseignants.cours().catch(() => []) : Promise.resolve([]),
    ])
      .then(([lignes, lignesDossiers, lignesClasses, lignesCours]) => {
        if (annule) return;
        setRessources(lignes.map(versRessource));
        setDossiers(lignesDossiers);
        setClasses(lignesClasses);
        setCours(lignesCours);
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
  }, [peutEcrire, enfantId]);

  const ajouter = async (payload) => {
    try {
      await eduramApi.ressources.creer(payload);
      await rechargerRessources();
      setErreur('');
      toast.success('Ressource ajoutée.');
    } catch (err) {
      setErreur(err.message);
    }
  };

  const partager = async (id, payload) => {
    try {
      await eduramApi.ressources.partager(id, payload);
      await rechargerRessources();
      setErreur('');
      toast.success('Partage mis à jour.');
    } catch (err) {
      setErreur(err.message);
    }
  };

  const supprimer = async () => {
    const ressource = aSupprimer;
    setSuppressionEnCours(true);
    try {
      await eduramApi.ressources.supprimer(ressource.id);
      await rechargerRessources();
      toast.success(`« ${ressource.titre} » a été supprimée.`);
    } catch (err) {
      toast.error(err.message, { title: 'Suppression impossible' });
    } finally {
      setSuppressionEnCours(false);
      setASupprimer(null);
    }
  };

  const groupes = useMemo(() => {
    const parCours = new Map();
    ressources.forEach((ressource) => {
      const cle = ressource.coursNom || SANS_COURS;
      if (!parCours.has(cle)) parCours.set(cle, []);
      parCours.get(cle).push(ressource);
    });
    return [...parCours.entries()].sort(([a], [b]) => a.localeCompare(b, 'fr'));
  }, [ressources]);

  if (chargement) return <PageSkeleton label="Chargement des ressources…" variant="cards" />;

  return (
    <div className="ressources-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Pédagogie</p>
        <h1 className="app-page-title">Ressources pédagogiques</h1>
        <p className="app-page-subtitle">
          Supports de cours et documents mis à disposition par l’établissement, classés par cours.
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {peutEcrire && (
        <section className="app-section">
          <h2 className="app-section-title">Ajouter une ressource</h2>
          <FormulaireRessource
            cours={cours}
            classes={classes}
            dossiers={dossiers}
            onAjouter={ajouter}
          />
        </section>
      )}

      {groupes.length === 0 ? (
        <p className="app-empty">Aucune ressource partagée pour le moment.</p>
      ) : (
        groupes.map(([nomCours, liste]) => (
          <section key={nomCours} className="app-section">
            <h2 className="app-section-title">{nomCours}</h2>
            <div className="ressources-liste">
              {liste.map((ressource) => (
                <CarteRessource
                  key={ressource.id}
                  ressource={ressource}
                  classes={classes}
                  peutGerer={peutEcrire}
                  onPartager={partager}
                  onSupprimer={setASupprimer}
                />
              ))}
            </div>
          </section>
        ))
      )}

      <ConfirmDialog
        open={Boolean(aSupprimer)}
        tone="danger"
        title={aSupprimer ? `Supprimer « ${aSupprimer.titre} » ?` : ''}
        description="La ressource disparaîtra pour toutes les classes avec lesquelles elle est partagée. Cette action est définitive."
        confirmLabel="Supprimer"
        loading={suppressionEnCours}
        onConfirm={supprimer}
        onCancel={() => setASupprimer(null)}
      />
    </div>
  );
}

export default Ressources;
