import PropTypes from 'prop-types';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { accessibleSansEnfant, presencesDansAgenda, useEnfant } from '../providers/EnfantProvider';
import { useModules } from '../providers/ModulesProvider';
import { ACCES_ROUTES, roleAAuMoinsUne } from '../../shared/rbac';
import { Button, EmptyState, PageSkeleton } from '../../shared/components/ui';
import { IconModules } from '../../shared/components/icons/Icons';

export const ROUTE_MON_COMPTE = '/mon-compte';

/**
 * Protège une route : authentification, permissions du rôle, puis activation du
 * module par l'établissement.
 */
function RouteProtegee({ children, rolesAutorises = null, permissionsRequises = null }) {
  const { estConnecte, utilisateur, chargement } = useAuth();
  const { routeActive } = useModules();
  const { estParent, enfant, enfants } = useEnfant();
  const emplacement = useLocation();

  if (chargement) {
    return <PageSkeleton label="Chargement de la session…" variant="cards" />;
  }

  if (!estConnecte) {
    return <Navigate to="/connexion" state={{ depuis: emplacement }} replace />;
  }

  // Un mot de passe donné par l'école doit être remplacé avant tout le reste.
  if (utilisateur.doitChangerMotDePasse && emplacement.pathname !== ROUTE_MON_COMPTE) {
    return <Navigate to={ROUTE_MON_COMPTE} state={{ depuis: emplacement }} replace />;
  }

  if (rolesAutorises && !rolesAutorises.includes(utilisateur.role)) {
    return <Navigate to="/tableau-de-bord" replace />;
  }

  const permissionsRoute =
    permissionsRequises || ACCES_ROUTES[emplacement.pathname] || null;

  if (
    permissionsRoute &&
    !roleAAuMoinsUne(utilisateur.role, permissionsRoute)
  ) {
    return <Navigate to="/tableau-de-bord" replace />;
  }

  // Un parent choisit d'abord l'enfant dont il veut consulter les modules.
  if (estParent && !enfant && !accessibleSansEnfant(emplacement.pathname, enfants)) {
    return <Navigate to="/mes-enfants" state={{ depuis: emplacement }} replace />;
  }

  if (
    emplacement.pathname === '/presences' &&
    presencesDansAgenda(utilisateur.role, routeActive)
  ) {
    return <Navigate to="/agenda" replace />;
  }

  if (!routeActive(emplacement.pathname)) {
    return (
      <div className="app-page">
        <EmptyState
          icon={<IconModules size={28} />}
          title="Ce module n’est pas activé pour votre établissement"
          description="La direction de votre école choisit les fonctions ouvertes. Si vous en avez besoin, adressez-vous à l’administration."
          action={<Button to="/tableau-de-bord">Retour au tableau de bord</Button>}
        />
      </div>
    );
  }

  return children;
}

RouteProtegee.propTypes = {
  children: PropTypes.node.isRequired,
  rolesAutorises: PropTypes.arrayOf(PropTypes.string),
  permissionsRequises: PropTypes.arrayOf(PropTypes.string),
};

export default RouteProtegee;
