import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import { LIBELLES_ROLES, PERMISSIONS, roleAPermission } from '../../rbac';
import { eduramApi } from '../../api/eduramApi';
import { EVENEMENT_NON_LUS } from '../../utils/communication';
import BandeauHorsLigne from '../../offline/BandeauHorsLigne';
import {
  IconLogo,
  IconMenu,
  IconFermer,
  IconDeconnexion,
  IconChevronBas,
  IconMaison,
  IconSecurite,
} from '../icons/Icons';
import { useNavigationAutorisee, reperePourChemin } from './navigation';
import './AppLayout.css';

function initiales(utilisateur) {
  const lettres = [utilisateur.prenom, utilisateur.nom]
    .filter(Boolean)
    .map((mot) => mot.trim().charAt(0).toUpperCase())
    .join('');
  return lettres.slice(0, 2) || '?';
}

const INTERVALLE_NON_LUS = 60 * 1000;

/** Établissement et année en cours, chargés une fois par session. */
let etablissementEnCache = null;

function useEtablissement(utilisateurId) {
  const [infos, setInfos] = useState(
    etablissementEnCache?.utilisateurId === utilisateurId ? etablissementEnCache.infos : null
  );

  useEffect(() => {
    if (etablissementEnCache?.utilisateurId === utilisateurId) return undefined;
    let annule = false;
    eduramApi
      .etablissementCourant()
      .then((data) => {
        etablissementEnCache = { utilisateurId, infos: data };
        if (!annule) setInfos(data);
      })
      .catch(() => {});
    return () => {
      annule = true;
    };
  }, [utilisateurId]);

  return infos;
}

/**
 * Nombre de notifications et messages non lus, recompté au changement de
 * page, toutes les minutes tant que l'onglet est visible, et dès que la
 * messagerie signale une lecture.
 */
function useNonLus(actif, pathname) {
  const [total, setTotal] = useState(0);

  const compter = useCallback(() => {
    if (!actif || document.visibilityState === 'hidden') return;
    eduramApi.communication
      .nonLus()
      .then((r) => setTotal(Number(r.notifications || 0) + Number(r.messages || 0)))
      .catch(() => {});
  }, [actif]);

  useEffect(() => {
    compter();
  }, [compter, pathname]);

  useEffect(() => {
    if (!actif) return undefined;
    const minuterie = window.setInterval(compter, INTERVALLE_NON_LUS);
    window.addEventListener(EVENEMENT_NON_LUS, compter);
    document.addEventListener('visibilitychange', compter);
    return () => {
      window.clearInterval(minuterie);
      window.removeEventListener(EVENEMENT_NON_LUS, compter);
      document.removeEventListener('visibilitychange', compter);
    };
  }, [actif, compter]);

  return actif ? total : 0;
}

function Pastille({ nombre }) {
  if (!nombre) return null;
  return (
    <span className="app-pastille">
      {nombre > 99 ? '99+' : nombre}
      <span className="ui-visuellement-cache"> non lu{nombre > 1 ? 's' : ''}</span>
    </span>
  );
}

Pastille.propTypes = { nombre: PropTypes.number.isRequired };

function Sidebar({ ouverte, onFermer, badges, etablissement }) {
  const groupes = useNavigationAutorisee();
  const ecole = etablissement?.etablissement;
  const annee = etablissement?.anneeScolaire;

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
              <IconLogo size={26} />
            </span>
            <span>Eduram</span>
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

        {ecole && (
          <div className="app-sidebar-ecole">
            <span className="app-sidebar-ecole-initiale" aria-hidden="true">
              {ecole.Nom.replace(/^(Collège|Complexe scolaire|Institut|École|Lycée)\s+/i, '').charAt(0)}
            </span>
            <span className="app-sidebar-ecole-texte">
              <span className="app-sidebar-ecole-nom">{ecole.Nom}</span>
              <span className="app-sidebar-ecole-annee">
                {annee ? `Année scolaire ${annee.Libelle}` : ecole.Ville}
              </span>
            </span>
          </div>
        )}

        <nav className="app-sidebar-nav" aria-label="Menu principal">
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
                      <Pastille nombre={badges[to] || 0} />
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
            Site public
          </Link>
        </div>
      </aside>
    </>
  );
}

Sidebar.propTypes = {
  ouverte: PropTypes.bool.isRequired,
  onFermer: PropTypes.func.isRequired,
  badges: PropTypes.objectOf(PropTypes.number).isRequired,
  etablissement: PropTypes.shape({
    etablissement: PropTypes.shape({ Nom: PropTypes.string, Ville: PropTypes.string }),
    anneeScolaire: PropTypes.shape({ Libelle: PropTypes.string }),
  }),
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
          <Link
            to="/mon-compte"
            role="menuitem"
            className="app-utilisateur-menu-item"
            onClick={() => setOuvert(false)}
          >
            <IconSecurite size={18} />
            Mon compte
          </Link>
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

/** Pages d'un parent qui ne concernent pas l'enfant choisi. */
const PAGES_SANS_ENFANT = ['/mes-enfants', '/mon-compte', '/communication'];

function BandeauEnfant({ pathname }) {
  const { enfant } = useEnfant();
  if (!enfant || PAGES_SANS_ENFANT.includes(pathname)) return null;
  return (
    <div className="app-bandeau-enfant">
      <p>
        Vous consultez l’espace de <strong>{enfant.nom}</strong>
        {enfant.classeNom ? ` · ${enfant.classeNom}` : ''}
      </p>
      <Link to="/mes-enfants">Changer d’enfant</Link>
    </div>
  );
}

BandeauEnfant.propTypes = { pathname: PropTypes.string.isRequired };

function AppLayout({ children }) {
  const [menuOuvert, setMenuOuvert] = useState(false);
  const { pathname } = useLocation();
  const { utilisateur } = useAuth();
  const { rubrique, libelle: titre } = reperePourChemin(pathname);
  const etablissement = useEtablissement(utilisateur.id);
  const nonLus = useNonLus(
    roleAPermission(utilisateur.role, PERMISSIONS.COMMUNICATION_READ) &&
      !utilisateur.doitChangerMotDePasse,
    pathname
  );

  // Titre de l'onglet : page courante, puis l'application.
  useEffect(() => {
    document.title = titre ? `${titre} · Eduram` : 'Eduram';
  }, [titre]);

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
      <Sidebar
        ouverte={menuOuvert}
        onFermer={() => setMenuOuvert(false)}
        badges={{ '/communication': nonLus }}
        etablissement={etablissement}
      />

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
            {nonLus > 0 && <span className="app-topbar-burger-point" aria-hidden="true" />}
          </button>
          <nav className="app-topbar-ariane" aria-label="Fil d’Ariane">
            {rubrique && (
              <>
                <span className="app-topbar-rubrique">{rubrique}</span>
                <span className="app-topbar-separateur" aria-hidden="true">
                  /
                </span>
              </>
            )}
            <span className="app-topbar-titre" aria-current="page">
              {titre}
            </span>
          </nav>
          <MenuUtilisateur />
        </header>
        <BandeauEnfant pathname={pathname} />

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
