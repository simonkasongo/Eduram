import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import './Login.css';

/**
 * Les comptes de démonstration (et leur mot de passe) ne s'affichent qu'en
 * développement, ou sur un déploiement de démo qui définit
 * REACT_APP_AFFICHER_COMPTES_DEMO=true au moment du build.
 */
const AFFICHER_COMPTES_DEMO =
  process.env.NODE_ENV === 'development' ||
  process.env.REACT_APP_AFFICHER_COMPTES_DEMO === 'true';

function Login() {
  const emplacement = useLocation();
  const emailPrefill = emplacement.state?.emailPrefill || '';
  const [identifiants, setIdentifiants] = useState({
    identifiant: emailPrefill,
    motDePasse: '',
  });
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const { connexion, estConnecte, motifFinSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (estConnecte) {
      navigate('/tableau-de-bord', { replace: true });
    }
  }, [estConnecte, navigate]);

  useEffect(() => {
    if (emailPrefill) {
      setIdentifiants((prev) => ({ ...prev, identifiant: emailPrefill }));
    }
  }, [emailPrefill]);

  const gererChangement = (evenement) => {
    const { name, value } = evenement.target;
    setIdentifiants((valeursPrecedentes) => ({
      ...valeursPrecedentes,
      [name]: value,
    }));
  };

  const gererEnvoi = async (evenement) => {
    evenement.preventDefault();
    setEnCours(true);
    setErreur('');
    const resultat = await connexion(identifiants.identifiant, identifiants.motDePasse);
    setEnCours(false);

    if (!resultat.succes) {
      setErreur(resultat.erreur);
      return;
    }

    const depuis = emplacement.state?.depuis;
    const destination = depuis?.pathname
      ? `${depuis.pathname}${depuis.search || ''}`
      : '/tableau-de-bord';
    navigate(destination, { replace: true });
  };

  return (
    <div className="login">
      <div className="login-card">
        <p className="app-page-eyebrow">Espace sécurisé</p>
        <h1 className="login-title">Connexion à Eduram</h1>
        <p className="login-subtitle">
          Élèves, parents, professeurs et personnel : utilisez les identifiants
          remis par votre école. Les établissements s&apos;inscrivent séparément.
        </p>

        {motifFinSession === 'expiree' && !erreur && (
          <p className="login-message login-message-info" role="status">
            Votre session a expiré. Reconnectez-vous pour reprendre là où vous en étiez.
          </p>
        )}

        {erreur && (
          <p className="login-message login-message-erreur" role="alert">
            {erreur}
          </p>
        )}

        <form className="login-form" onSubmit={gererEnvoi} noValidate>
          <label className="login-label" htmlFor="identifiant">
            Adresse e-mail ou numéro de téléphone
          </label>
          <input
            id="identifiant"
            name="identifiant"
            type="text"
            inputMode="email"
            autoComplete="username"
            className="login-input"
            placeholder="directeur.boboto@eduram.cd ou 0812345678"
            value={identifiants.identifiant}
            onChange={gererChangement}
            required
          />
          <p className="login-aide">
            Les tuteurs sans adresse e-mail se connectent avec le numéro de
            téléphone communiqué à l’école.
          </p>

          <label className="login-label" htmlFor="motDePasse">
            Mot de passe
          </label>
          <input
            id="motDePasse"
            name="motDePasse"
            type="password"
            autoComplete="current-password"
            className="login-input"
            placeholder="••••••••"
            value={identifiants.motDePasse}
            onChange={gererChangement}
            required
          />

          <button type="submit" className="btn btn-primary login-submit" disabled={enCours}>
            {enCours ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        {AFFICHER_COMPTES_DEMO && (
          <div className="login-demo">
            <p className="login-demo-titre">Comptes démo (mot de passe : Demo123!) :</p>
            <ul>
              <li><code>prefet.boboto@eduram.cd</code> - Préfet / Directeur des études</li>
              <li><code>directeur.boboto@eduram.cd</code> - Directeur</li>
              <li><code>discipline.boboto@eduram.cd</code> - Directeur de discipline</li>
              <li><code>prof1.boboto@eduram.cd</code> - Enseignant</li>
              <li><code>parent.boboto@eduram.cd</code> - Parent</li>
              <li><code>eleve.boboto@eduram.cd</code> - Élève</li>
              <li><code>superadmin@eduram.cd</code> - Super admin</li>
            </ul>
            <p>École riche en données : Collège Boboto</p>
          </div>
        )}

        <p className="login-footer-text">
          Pas encore d&apos;identifiants ? Demandez-les à l&apos;administration de
          votre école.
        </p>
        <p className="login-footer-text">
          Vous représentez un établissement ?{' '}
          <Link to="/ecole/inscription">Inscrivez votre école ici</Link>
          {' '}(espace réservé aux écoles).
        </p>
        <Link to="/" className="login-back">
          ← Retour à l’accueil
        </Link>
      </div>
    </div>
  );
}

export default Login;
