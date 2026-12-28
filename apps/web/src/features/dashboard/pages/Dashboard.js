import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { presencesDansAgenda, useEnfant } from '../../../app/providers/EnfantProvider';
import { useModules } from '../../../app/providers/ModulesProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import {
  LIBELLES_ROLES,
  ACCES_ROUTES,
  MODULES,
  ROLES,
  formaterMontant,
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
import { Alert, LoadingState, PageHeader } from '../../../shared/components/ui';
import './Dashboard.css';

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
    description: 'Changer d’enfant, en rattacher un autre ou demander un retrait.',
    route: '/mes-enfants',
    Icon: IconParent,
  },
  {
    cle: 'configuration',
    libelle: 'Paramètres de l’établissement',
    description: 'Modules ouverts aux utilisateurs de l’établissement.',
    route: '/administration/modules',
    Icon: IconModules,
  },
];

function Dashboard() {
  const { utilisateur } = useAuth();
  const { configuration, routeActive } = useModules();
  const { enfant } = useEnfant();
  const enfantId = enfant?.id;
  const [infos, setInfos] = useState(null);
  const [erreur, setErreur] = useState('');
  const [indicateurs, setIndicateurs] = useState(null);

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
    // Les indicateurs sont un plus : leur échec ne doit pas masquer la page.
    eduramApi
      .tableauDeBord({ eleveId: enfantId })
      .then((data) => {
        if (!annule) setIndicateurs(data.indicateurs || []);
      })
      .catch(() => {
        if (!annule) setIndicateurs([]);
      });
    return () => {
      annule = true;
    };
  }, [enfantId]);

  // Les effectifs de l'école n'intéressent que l'équipe de direction et l'administration.
  const voitEffectifs = ![ROLES.ENSEIGNANT, ROLES.PARENT, ROLES.ELEVE].includes(utilisateur.role);

  const etablissement = infos?.etablissement;
  const anneeScolaire = infos?.anneeScolaire;
  const stats = infos?.stats;

  const autorise = (route) => {
    if (route === '/presences' && presencesDansAgenda(utilisateur.role, routeActive)) return false;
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

  const aujourdhui = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="dashboard app-page">
      <PageHeader
        eyebrow={utilisateur.libelleRole || LIBELLES_ROLES[utilisateur.role]}
        title={`Bonjour, ${utilisateur.prenom || utilisateur.nom}`}
        subtitle={
          <>
            <span className="dashboard-date">{aujourdhui}</span>
            {etablissement && (
              <>
                {' · '}
                {etablissement.Nom}, {etablissement.Ville}
                {anneeScolaire ? ` · Année scolaire ${anneeScolaire.Libelle}` : ''}
              </>
            )}
          </>
        }
      />

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {indicateurs === null ? (
        <div className="dashboard-stats-chargement">
          <LoadingState label="Chargement de vos indicateurs…" variant="stats" />
        </div>
      ) : (
        indicateurs.length > 0 && (
          <section className="dashboard-indicateurs-section" aria-labelledby="dashboard-a-faire">
            <h2 id="dashboard-a-faire" className="dashboard-section-title">
              Points d’attention
            </h2>
            <div className="dashboard-indicateurs">
              {indicateurs
                .filter((ind) => autorise(ind.route))
                .map((ind) => (
                  <Link
                    key={ind.cle}
                    to={ind.route}
                    className={`dashboard-indicateur dashboard-indicateur-${ind.ton || 'neutral'}`}
                  >
                    <span className="dashboard-indicateur-libelle">
                      <span className="dashboard-indicateur-pastille" aria-hidden="true" />
                      {ind.libelle}
                    </span>
                    <span className="dashboard-indicateur-valeur">
                      {Array.isArray(ind.valeur)
                        ? ind.valeur.length
                          ? ind.valeur.map((m) => (
                              <span key={m.devise}>{formaterMontant(m.montant, m.devise)}</span>
                            ))
                          : '0'
                        : ind.valeur}
                    </span>
                    {ind.detail && (
                      <span className="dashboard-indicateur-detail">{ind.detail}</span>
                    )}
                  </Link>
                ))}
            </div>
          </section>
        )
      )}

      {!voitEffectifs ? null : !infos && !erreur ? (
        <div className="dashboard-stats-chargement">
          <LoadingState label="Chargement des chiffres de l’établissement…" variant="stats" />
        </div>
      ) : (
        stats && (
        <section className="dashboard-effectifs" aria-labelledby="dashboard-effectifs">
        <h2 id="dashboard-effectifs" className="dashboard-section-title">
          Effectifs
        </h2>
        <div className="dashboard-stats">
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{stats.NbClasses ?? '-'}</span>
            <span className="dashboard-stat-label">Classes</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{stats.NbEleves ?? '-'}</span>
            <span className="dashboard-stat-label">Élèves inscrits</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{stats.NbEnseignants ?? '-'}</span>
            <span className="dashboard-stat-label">Enseignants</span>
          </div>
        </div>
        </section>
        )
      )}

      <section className="dashboard-modules-section" aria-labelledby="dashboard-acces">
        <h2 id="dashboard-acces" className="dashboard-section-title">
          Accès rapide
        </h2>
        <div className="dashboard-modules">
          {tuiles.map(({ cle, Icon, libelle, description, route }) => (
            <Link key={cle} to={route} className="dashboard-module">
              <span className="dashboard-module-icon" aria-hidden="true">
                <Icon size={20} />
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
