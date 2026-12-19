import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useModules } from '../../../app/providers/ModulesProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import {
  LIBELLES_ROLES,
  ACCES_ROUTES,
  MODULES,
  roleAAuMoinsUne,
} from '../../../shared/rbac';
import {
  IconEleves,
  IconEnseignants,
  IconNotes,
  IconCoursDevoirs,
  IconPresence,
  IconPaiement,
  IconAgenda,
  IconRessources,
  IconDiscipline,
  IconBulletin,
  IconAbsence,
  IconReinscription,
  IconModules,
  IconCommunication,
  IconParent,
} from '../../../shared/components/icons/Icons';
import './Dashboard.css';
import { Alert, LoadingState, PageHeader } from '../../../shared/components/ui';

/** Illustration de chaque tuile ; le libellé et la description viennent du catalogue. */
const ICONES_MODULES = {
  [MODULES.AGENDA]: IconAgenda,
  [MODULES.NOTES]: IconNotes,
  [MODULES.BULLETINS]: IconBulletin,
  [MODULES.DEVOIRS]: IconCoursDevoirs,
  [MODULES.RESSOURCES]: IconRessources,
  [MODULES.PRESENCES]: IconPresence,
  [MODULES.ABSENCES]: IconAbsence,
  [MODULES.DISCIPLINE]: IconDiscipline,
  [MODULES.COMMUNICATION]: IconCommunication,
  [MODULES.FINANCES]: IconPaiement,
  [MODULES.REINSCRIPTION]: IconReinscription,
  [MODULES.ENSEIGNANTS]: IconEnseignants,
  [MODULES.COMPTES]: IconEleves,
};

/** Tuiles hors catalogue, propres à un rôle. */
const TUILES_COMPLEMENTAIRES = [
  {
    cle: 'mes-enfants',
    libelle: 'Mes enfants',
    description: 'Rattacher un enfant à votre compte avec son matricule.',
    route: '/mes-enfants',
    Icon: IconParent,
  },
  {
    cle: 'configuration',
    libelle: 'Modules de l’école',
    description: 'Choisir les fonctions ouvertes aux utilisateurs.',
    route: '/administration/modules',
    Icon: IconModules,
  },
];

function Dashboard() {
  const { utilisateur } = useAuth();
  const { configuration } = useModules();
  const [infos, setInfos] = useState(null);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    let annule = false;
    eduramApi
      .etablissementCourant()
      .then((data) => {
        if (!annule) setInfos(data);
      })
      .catch((err) => {
        if (!annule) setErreur(err.message);
      });
    return () => {
      annule = true;
    };
  }, []);

  const etablissement = infos?.etablissement;
  const anneeScolaire = infos?.anneeScolaire;
  const stats = infos?.stats;

  const autorise = (route) => {
    const permissions = ACCES_ROUTES[route];
    return !permissions || roleAAuMoinsUne(utilisateur.role, permissions);
  };

  // Une tuile n'apparaît que si l'école a activé le module et que le rôle y a droit.
  const tuiles = [
    ...configuration
      .filter((mod) => mod.actif && mod.route !== '/tableau-de-bord')
      .map((mod) => ({
        cle: mod.cle,
        libelle: mod.libelle,
        description: mod.description,
        route: mod.route,
        Icon: ICONES_MODULES[mod.cle] || IconNotes,
      })),
    ...TUILES_COMPLEMENTAIRES,
  ].filter((tuile) => autorise(tuile.route));

  return (
    <div className="dashboard app-page">
      <PageHeader
        eyebrow={utilisateur.libelleRole || LIBELLES_ROLES[utilisateur.role]}
        title={`Bienvenue, ${utilisateur.prenom || utilisateur.nom}`}
        subtitle={
          etablissement &&
          `${etablissement.Nom} · ${etablissement.Ville}${
            anneeScolaire ? ` · Année scolaire ${anneeScolaire.Libelle}` : ''
          }`
        }
      />

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {!infos && !erreur ? (
        <div className="dashboard-stats-chargement">
          <LoadingState label="Chargement des chiffres de l’établissement…" variant="stats" />
        </div>
      ) : (
        stats && (
        <div className="dashboard-stats">
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{stats.NbClasses ?? '—'}</span>
            <span className="dashboard-stat-label">Classes</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{stats.NbEleves ?? '—'}</span>
            <span className="dashboard-stat-label">Élèves inscrits</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{stats.NbEnseignants ?? '—'}</span>
            <span className="dashboard-stat-label">Enseignants</span>
          </div>
        </div>
        )
      )}

      <section className="dashboard-modules-section">
        <h2 className="dashboard-section-title">Vos espaces</h2>
        <p className="dashboard-section-subtitle">
          Les tuiles affichées dépendent de votre rôle et des modules activés par
          votre établissement.
        </p>
        <div className="dashboard-modules">
          {tuiles.map(({ cle, Icon, libelle, description, route }) => (
            <Link key={cle} to={route} className="dashboard-module">
              <span className="dashboard-module-icon">
                <Icon size={48} />
              </span>
              <span className="dashboard-module-body">
                <span className="dashboard-module-title">{libelle}</span>
                <span className="dashboard-module-desc">{description}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
