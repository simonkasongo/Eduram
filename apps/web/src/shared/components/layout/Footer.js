import { Link } from 'react-router-dom';
import './Footer.css';

function Footer() {
  const anneeCourante = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="footer-brand-title">Eduram</span>
          <p className="footer-tagline">
            La plateforme numérique de gestion scolaire pour les écoles de la
            République démocratique du Congo.
          </p>
        </div>

        <div className="footer-columns">
          <div className="footer-column">
            <h4>Produit</h4>
            <Link to="/#fonctionnalites">Fonctionnalités</Link>
            <Link to="/#comment-ca-marche">Comment ça marche</Link>
            <Link to="/#pour-qui">Pour qui</Link>
            <Link to="/ecole/inscription">Inscrire mon école</Link>
          </div>
          <div className="footer-column">
            <h4>Compte</h4>
            <Link to="/connexion">Connexion</Link>
            <Link to="/ecole/inscription">Espace établissements</Link>
            <a href="mailto:contact@eduram.cd">contact@eduram.cd</a>
            <span>Kinshasa, RDC</span>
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
