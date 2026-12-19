import { useAuth } from '../../../app/providers/AuthProvider';
import { Button } from '../../../shared/components/ui';
import './NotFound.css';

function NotFound() {
  const { estConnecte } = useAuth();

  return (
    <div className="not-found app-page">
      <p className="app-page-eyebrow">Erreur 404</p>
      <p className="not-found-code" aria-hidden="true">
        404
      </p>
      <h1 className="not-found-title">Page introuvable</h1>
      <p className="not-found-text">
        La page que vous recherchez n&apos;existe pas ou a été déplacée. Vérifiez
        l&apos;adresse, ou repartez d&apos;un endroit connu.
      </p>
      <div className="not-found-actions">
        {estConnecte ? (
          <>
            <Button to="/tableau-de-bord">Retour au tableau de bord</Button>
            <Button to="/" variant="secondary">
              Site Eduram
            </Button>
          </>
        ) : (
          <>
            <Button to="/">Retour à l&apos;accueil</Button>
            <Button to="/connexion" variant="secondary">
              Se connecter
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export default NotFound;
