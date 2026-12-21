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
        L&apos;adresse demandée ne correspond à aucune page. Elle a pu être déplacée ou
        mal saisie.
      </p>
      <div className="not-found-actions">
        {estConnecte ? (
          <>
            <Button to="/tableau-de-bord">Retour au tableau de bord</Button>
            <Button to="/" variant="secondary">
              Site public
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
