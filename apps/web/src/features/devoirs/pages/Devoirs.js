import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapDevoir } from '../../../shared/api/eduramApi';
import { PERMISSIONS, ROLES, roleAPermission } from '../../../shared/rbac';
import DevoirCard from '../components/DevoirCard';
import FormulaireDevoir from '../components/FormulaireDevoir';
import {
  Alert,
  Button,
  EmptyState,
  Modal,
  PageHeader,
  PageSkeleton,
  useToast,
} from '../../../shared/components/ui';
import { IconCoursDevoirs } from '../../../shared/components/icons/Icons';
import { formaterDate } from '../../../shared/utils/dates';
import './Devoirs.css';

function Devoirs() {
  const { utilisateur } = useAuth();
  const [devoirs, setDevoirs] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const peutCreer = roleAPermission(utilisateur.role, PERMISSIONS.DEVOIRS_WRITE);

  useEffect(() => {
    let annule = false;
    eduramApi.devoirs
      .lister()
      .then((rows) => {
        if (!annule) setDevoirs(rows.map(mapDevoir));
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

  const terminerCreation = (devoir) => {
    setFormulaireOuvert(false);
    const { eleves = 0, parents = 0 } = devoir.Notifies || {};
    const prevenus =
      eleves + parents > 0
        ? ` ${eleves} élève${eleves > 1 ? 's' : ''} et ${parents} parent${parents > 1 ? 's' : ''} prévenu${eleves + parents > 1 ? 's' : ''}.`
        : '';
    toast.success(
      `Devoir « ${devoir.Titre} » publié pour ${devoir.ClasseNom || 'la classe'}, ` +
        `à rendre le ${formaterDate(devoir.DateLimite, 'long')}.${prevenus}`
    );
    setVersion((v) => v + 1);
  };

  const titre =
    utilisateur.role === ROLES.ENSEIGNANT
      ? 'Devoirs de mes classes'
      : utilisateur.role === ROLES.ELEVE
        ? 'Mes devoirs'
        : utilisateur.role === ROLES.PARENT
          ? 'Devoirs de mes enfants'
          : 'Devoirs de l’établissement';

  if (chargement) return <PageSkeleton label="Chargement des devoirs…" variant="list" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="devoirs-page app-page">
      <PageHeader
        eyebrow="Pédagogie"
        title={titre}
        subtitle={
          devoirs.length === 0
            ? 'Aucun devoir pour le moment.'
            : `${devoirs.length} devoir${devoirs.length > 1 ? 's' : ''}.`
        }
        actions={
          peutCreer && <Button onClick={() => setFormulaireOuvert(true)}>Nouveau devoir</Button>
        }
      />

      {peutCreer && (
        <Modal
          open={formulaireOuvert}
          onClose={() => setFormulaireOuvert(false)}
          title="Nouveau devoir"
          description="Les élèves de la classe et leurs parents sont prévenus dans l’application."
          size="lg"
        >
          <FormulaireDevoir onAnnuler={() => setFormulaireOuvert(false)} onCree={terminerCreation} />
        </Modal>
      )}

      {devoirs.length === 0 ? (
        <EmptyState
          icon={<IconCoursDevoirs size={24} />}
          title="Aucun devoir"
          description={
            peutCreer
              ? 'Publiez un premier devoir pour l’une de vos classes.'
              : 'Les devoirs donnés par les enseignants apparaîtront ici.'
          }
          action={
            peutCreer && (
              <Button variant="secondary" onClick={() => setFormulaireOuvert(true)}>
                Nouveau devoir
              </Button>
            )
          }
        />
      ) : (
        <div className="devoirs-liste">
          {devoirs.map((devoir) => (
            <DevoirCard key={devoir.id} devoir={devoir} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Devoirs;
