import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { LIBELLES_ROLES } from '../../rbac';
import BandeauHorsLigne from '../../offline/BandeauHorsLigne';
import {
  IconLogo,
  IconMenu,
  IconFermer,
  IconDeconnexion,
  IconChevronBas,
  IconMaison,
} from '../icons/Icons';
import { useNavigationAutorisee, libellePourChemin } from './navigation';
import './AppLayout.css';

function initiales(utilisateur) {
  const lettres = [utilisateur.prenom, utilisateur.nom]
    .filter(Boolean)
    .map((mot) => mot.trim().charAt(0).toUpperCase())
    .join('');
  return lettres.slice(0, 2) || '?';
}

function Sidebar({ ouverte, onFermer }) {
  const groupes = useNavigationAutorisee();

  return (
    <>
      <div
        className={`app-sidebar-voile ${ouverte ? 'app-sidebar-voile-visible' : ''}`}
        onClick={onFermer}
        aria-hidden="true"
      />
      <aside
        id="app-sidebar"
        className={`app-sidebar ${ouverte ? 'app-sidebar-ouverte' : ''}`}
        aria-label="Navigation de l’espace"
      >
        <div className="app-sidebar-entete">
          <Link to="/tableau-de-bord" className="app-sidebar-marque">
            <span className="app-sidebar-logo" aria-hidden="true">
              <IconLogo size={28} />
            </span>
            <span>
              <span className="app-sidebar-marque-accent">Edu</span>ram
            </span>
          </Link>
          <button
            type="button"
            className="app-icone-bouton app-sidebar-fermer"
            onClick={onFermer}
            aria-label="Fermer le menu"
          >
            <IconFermer size={20} />
          </button>
        </div>

        <nav className="app-sidebar-nav">
          {groupes.map((groupe) => (
            <div key={groupe.id} className="app-sidebar-groupe">
              {groupe.titre && <p className="app-sidebar-groupe-titre">{groupe.titre}</p>}
              <ul>
                {groupe.liens.map(({ to, label, Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      className={({ isActive }) =>
                        isActive ? 'app-sidebar-lien app-sidebar-lien-actif' : 'app-sidebar-lien'
                      }
                    >
                      <span className="app-sidebar-lien-icone" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      {label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="app-sidebar-pied">
          <Link to="/" className="app-sidebar-lien">
            <span className="app-sidebar-lien-icone" aria-hidden="true">
              <IconMaison size={20} />
            </span>
            Site Eduram
          </Link>
        </div>
      </aside>
    </>
  );
}

Sidebar.propTypes = {
  ouverte: PropTypes.bool.isRequired,
  onFermer: PropTypes.func.isRequired,
};

function MenuUtilisateur() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(false);
  const conteneur = useRef(null);

  useEffect(() => {
    if (!ouvert) return undefined;
    const clicExterieur = (event) => {
      if (conteneur.current && !conteneur.current.contains(event.target)) setOuvert(false);
    };
    const touche = (event) => {
      if (event.key === 'Escape') setOuvert(false);
    };
    document.addEventListener('mousedown', clicExterieur);
    document.addEventListener('keydown', touche);
    return () => {
      document.removeEventListener('mousedown', clicExterieur);
      document.removeEventListener('keydown', touche);
    };
  }, [ouvert]);

  const role = utilisateur.libelleRole || LIBELLES_ROLES[utilisateur.role] || '';
  const nom = utilisateur.nomComplet || utilisateur.nom;

  const gererDeconnexion = () => {
    setOuvert(false);
    deconnexion();
    navigate('/');
  };

  return (
    <div className="app-utilisateur" ref={conteneur}>
      <button
        type="button"
        className="app-utilisateur-bouton"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        onClick={() => setOuvert((v) => !v)}
      >
        <span className="app-avatar" aria-hidden="true">
          {initiales(utilisateur)}
        </span>
        <span className="app-utilisateur-texte">
          <span className="app-utilisateur-nom">{nom}</span>
          <span className="app-utilisateur-role">{role}</span>
        </span>
        <IconChevronBas size={16} />
      </button>

      {ouvert && (
        <div className="app-utilisateur-menu" role="menu">
          <div className="app-utilisateur-menu-entete">
            <strong>{nom}</strong>
            {utilisateur.email && <span>{utilisateur.email}</span>}
          </div>
          <button
            type="button"
            role="menuitem"
            className="app-utilisateur-menu-item app-utilisateur-menu-danger"
            onClick={gererDeconnexion}
          >
            <IconDeconnexion size={18} />
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

function AppLayout({ children }) {
  const [menuOuvert, setMenuOuvert] = useState(false);
  const { pathname } = useLocation();
  const titre = libellePourChemin(pathname);

  // Le tiroir mobile se referme dès qu'on change de page.
  useEffect(() => {
    setMenuOuvert(false);
  }, [pathname]);

  // Échap ferme le tiroir ; le défilement de la page est bloqué tant qu'il est ouvert.
  useEffect(() => {
    if (!menuOuvert) return undefined;
    const touche = (event) => {
      if (event.key === 'Escape') setMenuOuvert(false);
    };
    document.addEventListener('keydown', touche);
    document.body.classList.add('app-defilement-bloque');
    return () => {
      document.removeEventListener('keydown', touche);
      document.body.classList.remove('app-defilement-bloque');
    };
  }, [menuOuvert]);

  return (
    <div className="app-layout">
      <a className="app-lien-evitement" href="#contenu">
        Aller au contenu
      </a>
      <Sidebar ouverte={menuOuvert} onFermer={() => setMenuOuvert(false)} />

      <div className="app-layout-principal">
        <BandeauHorsLigne />
        <header className="app-topbar">
          <button
            type="button"
            className="app-icone-bouton app-topbar-burger"
            onClick={() => setMenuOuvert(true)}
            aria-label="Ouvrir le menu"
            aria-controls="app-sidebar"
            aria-expanded={menuOuvert}
          >
            <IconMenu size={22} />
          </button>
          <p className="app-topbar-titre">{titre}</p>
          <MenuUtilisateur />
        </header>

        <main className="app-content app-content-espace" id="contenu" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}

AppLayout.propTypes = {
  children: PropTypes.node.isRequired,
};

export default AppLayout;
