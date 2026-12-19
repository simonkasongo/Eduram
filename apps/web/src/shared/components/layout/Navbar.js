import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { IconLogo, IconMenu, IconFermer } from '../icons/Icons';
import './Navbar.css';

/**
 * Barre du site public (accueil, connexion, inscription d'une école).
 * L'espace connecté utilise sa propre mise en page (voir AppLayout).
 */
const LIENS_PUBLIC = [
  { label: 'Fonctionnalités', hash: '#fonctionnalites' },
  { label: 'Comment ça marche', hash: '#comment-ca-marche' },
  { label: 'Pour qui', hash: '#pour-qui' },
  { label: 'Contact', hash: '#contact' },
];

function Navbar() {
  const { estConnecte, deconnexion } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOuvert, setMenuOuvert] = useState(false);

  useEffect(() => {
    setMenuOuvert(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!menuOuvert) return undefined;
    const touche = (event) => {
      if (event.key === 'Escape') setMenuOuvert(false);
    };
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [menuOuvert]);

  const gererDeconnexion = () => {
    setMenuOuvert(false);
    deconnexion();
    navigate('/');
  };

  const allerAncre = (hash) => (event) => {
    setMenuOuvert(false);
    if (location.pathname === '/') {
      event.preventDefault();
      const el = document.querySelector(hash);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const actions = estConnecte ? (
    <>
      <button type="button" className="navbar-link-login" onClick={gererDeconnexion}>
        Déconnexion
      </button>
      <Link to="/tableau-de-bord" className="navbar-cta">
        Mon espace
      </Link>
    </>
  ) : (
    <>
      <NavLink to="/connexion" className="navbar-link-login">
        Connexion
      </NavLink>
      <NavLink to="/ecole/inscription" className="navbar-cta">
        Inscrire mon école
      </NavLink>
    </>
  );

  return (
    <header className={`navbar ${menuOuvert ? 'navbar-menu-ouvert' : ''}`}>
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
          {LIENS_PUBLIC.map((lien) => (
            <Link
              key={lien.hash}
              to={`/${lien.hash}`}
              className="navbar-link"
              onClick={allerAncre(lien.hash)}
            >
              {lien.label}
            </Link>
          ))}
        </nav>

        <div className="navbar-actions">{actions}</div>

        <button
          type="button"
          className="navbar-burger"
          onClick={() => setMenuOuvert((v) => !v)}
          aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={menuOuvert}
          aria-controls="navbar-mobile"
        >
          {menuOuvert ? <IconFermer size={22} /> : <IconMenu size={22} />}
        </button>
      </div>

      {menuOuvert && (
        <div id="navbar-mobile" className="navbar-mobile">
          <nav aria-label="Navigation principale (mobile)">
            {LIENS_PUBLIC.map((lien) => (
              <Link
                key={lien.hash}
                to={`/${lien.hash}`}
                className="navbar-mobile-link"
                onClick={allerAncre(lien.hash)}
              >
                {lien.label}
              </Link>
            ))}
          </nav>
          <div className="navbar-mobile-actions">{actions}</div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
