import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useModules } from '../../../app/providers/ModulesProvider';
import { ACCES_ROUTES, roleAAuMoinsUne } from '../../rbac';
import { IconLogo } from '../icons/Icons';
import './Navbar.css';

/**
 * Ordre d'apparition des liens. Un lien n'est affiché que si le rôle a la
 * permission et si l'établissement a laissé le module actif.
 */
const LIENS_APP = [
  { to: '/tableau-de-bord', label: 'Tableau de bord' },
  { to: '/agenda', label: 'Agenda' },
  { to: '/notes', label: 'Notes' },
  { to: '/bulletins', label: 'Bulletins' },
  { to: '/devoirs', label: 'Devoirs' },
  { to: '/ressources', label: 'Ressources' },
  { to: '/presences', label: 'Présences' },
  { to: '/absences', label: 'Absences' },
  { to: '/discipline', label: 'Discipline' },
  { to: '/communication', label: 'Communication' },
  { to: '/finances', label: 'État de compte' },
  { to: '/reinscription', label: 'Réinscription' },
  { to: '/mes-enfants', label: 'Mes enfants' },
  { to: '/enseignants', label: 'Enseignants' },
  { to: '/administration/comptes', label: 'Comptes' },
  { to: '/administration/modules', label: 'Modules' },
];

const LIENS_PUBLIC = [
  { to: '/#fonctionnalites', label: 'Fonctionnalités', hash: '#fonctionnalites' },
  { to: '/#comment-ca-marche', label: 'Comment ça marche', hash: '#comment-ca-marche' },
  { to: '/#pour-qui', label: 'Pour qui', hash: '#pour-qui' },
  { to: '/#contact', label: 'Contact', hash: '#contact' },
];

function Navbar() {
  const { estConnecte, utilisateur, deconnexion } = useAuth();
  const { routeActive } = useModules();
  const navigate = useNavigate();
  const location = useLocation();

  const gererDeconnexion = () => {
    deconnexion();
    navigate('/');
  };

  const allerAncre = (hash) => (event) => {
    if (location.pathname === '/') {
      event.preventDefault();
      const el = document.querySelector(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const liensVisibles = estConnecte
    ? LIENS_APP.filter((lien) => {
        const permissions = ACCES_ROUTES[lien.to];
        const autorise = !permissions || roleAAuMoinsUne(utilisateur.role, permissions);
        return autorise && routeActive(lien.to);
      })
    : [];

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="navbar-brand" end>
          <span className="navbar-logo" aria-hidden="true">
            <IconLogo size={30} />
          </span>
          <span className="navbar-brand-text">
            <span className="navbar-brand-mark">Edu</span>ram
          </span>
        </NavLink>

        <nav className="navbar-links" aria-label="Navigation principale">
          {!estConnecte &&
            LIENS_PUBLIC.map((lien) => (
              <Link
                key={lien.hash}
                to={lien.to}
                className="navbar-link"
                onClick={allerAncre(lien.hash)}
              >
                {lien.label}
              </Link>
            ))}

          {liensVisibles.map((lien) => (
            <NavLink
              key={lien.to}
              to={lien.to}
              className={({ isActive }) =>
                isActive ? 'navbar-link navbar-link-active' : 'navbar-link'
              }
            >
              {lien.label}
            </NavLink>
          ))}
        </nav>

        <div className="navbar-actions">
          {estConnecte ? (
            <div className="navbar-user">
              <span className="navbar-user-name">
                Bonjour, {utilisateur.prenom || utilisateur.nom}
              </span>
              <button
                type="button"
                className="navbar-cta navbar-logout"
                onClick={gererDeconnexion}
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <>
              <NavLink to="/connexion" className="navbar-link-login">
                Connexion
              </NavLink>
              <NavLink to="/ecole/inscription" className="navbar-cta">
                Inscrire mon école
              </NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
