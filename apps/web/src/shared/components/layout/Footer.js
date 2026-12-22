import { Link } from 'react-router-dom';
import { IconLogo } from '../icons/Icons';
import './Footer.css';

function Footer() {
  const anneeCourante = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="footer-brand-title">
            <span className="footer-logo" aria-hidden="true">
              <IconLogo size={24} />
            </span>
            Eduram
          </span>
          <p className="footer-tagline">
            Logiciel de gestion scolaire conçu pour les établissements maternels, primaires
            et secondaires de la République démocratique du Congo.
          </p>
        </div>

        <div className="footer-columns">
          <div className="footer-column">
            <h2>Solution</h2>
            <Link to="/#fonctionnalites">Modules</Link>
            <Link to="/#comment-ca-marche">Mise en service</Link>
            <Link to="/#pour-qui">Profils</Link>
          </div>
          <div className="footer-column">
            <h2>Accès</h2>
            <Link to="/connexion">Se connecter</Link>
            <Link to="/demande-ouverture">Demander l’ouverture d’un espace</Link>
          </div>
          <div className="footer-column">
            <h2>Contact</h2>
            <a href="mailto:contact@eduram.cd">contact@eduram.cd</a>
            <span>Kinshasa, République démocratique du Congo</span>
          </div>
        </div>
      </div>

      <p className="footer-copy">
        © {anneeCourante} Eduram. Tous droits réservés.
      </p>
    </footer>
  );
}

export default Footer;
