import PropTypes from 'prop-types';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../providers/AuthProvider';
import { useModules } from '../providers/ModulesProvider';
import { ACCES_ROUTES, roleAAuMoinsUne } from '../../shared/rbac';

/**
 * Protège une route : authentification, permissions du rôle, puis activation du
 * module par l'établissement.
 */
function RouteProtegee({ children, rolesAutorises = null, permissionsRequises = null }) {
  const { estConnecte, utilisateur, chargement } = useAuth();
  const { routeActive } = useModules();
  const emplacement = useLocation();

  if (chargement) {
    return <p className="app-etat">Chargement de la session…</p>;
  }

  if (!estConnecte) {
    return <Navigate to="/connexion" state={{ depuis: emplacement }} replace />;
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

  if (!routeActive(emplacement.pathname)) {
    return (
      <p className="app-etat app-page-alert">
        Ce module n’est pas activé pour votre établissement.
      </p>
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
