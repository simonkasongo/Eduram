import { Link } from 'react-router-dom';
import './NotFound.css';

function NotFound() {
  return (
    <div className="not-found app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Erreur 404</p>
        <p className="not-found-code">404</p>
        <h1 className="not-found-title">Page introuvable</h1>
        <p className="not-found-text">
          La page que vous recherchez n&apos;existe pas ou a été déplacée.
        </p>
      </header>
      <Link to="/" className="btn btn-primary">
        Retour à l&apos;accueil
      </Link>
    </div>
  );
}

export default NotFound;
