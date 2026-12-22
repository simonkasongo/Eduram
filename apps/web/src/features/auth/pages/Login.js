import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { CarteRdc } from '../../../shared/components/icons/CarteRdc';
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
  const [mdpVisible, setMdpVisible] = useState(false);
  const [majuscules, setMajuscules] = useState(false);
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

  const detecterMajuscules = (evenement) => {
    if (typeof evenement.getModifierState === 'function') {
      setMajuscules(evenement.getModifierState('CapsLock'));
    }
  };

  const gererEnvoi = async (evenement) => {
    evenement.preventDefault();
    setEnCours(true);
    setErreur('');
    const resultat = await connexion(identifiants.identifiant.trim(), identifiants.motDePasse);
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
      <div className="login-panneau">
      <aside className="login-marque" aria-hidden="true">
        <CarteRdc className="login-marque-carte" />
        <div className="login-marque-texte">
          <p className="login-marque-titre">L’espace numérique de votre établissement</p>
          <ul>
            <li>Cotes, bulletins et présences</li>
            <li>Frais scolaires et reçus</li>
            <li>Messages de l’école aux familles</li>
          </ul>
        </div>
      </aside>
      <div className="login-card">
        <h1 className="login-title">Se connecter</h1>
        <p className="login-subtitle">
          Utilisez les identifiants remis par le secrétariat de votre établissement.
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
            Identifiant
          </label>
          <input
            id="identifiant"
            name="identifiant"
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="login-input"
            placeholder="nom@ecole.cd ou 0812345678"
            value={identifiants.identifiant}
            onChange={gererChangement}
            required
          />
          <p className="login-aide">
            Adresse e-mail ou numéro de téléphone enregistré par l’école.
          </p>

          <label className="login-label" htmlFor="motDePasse">
            Mot de passe
          </label>
          <div className="login-mdp">
            <input
              id="motDePasse"
              name="motDePasse"
              type={mdpVisible ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="login-input"
              placeholder="••••••••"
              value={identifiants.motDePasse}
              onChange={gererChangement}
              onKeyUp={detecterMajuscules}
              onKeyDown={detecterMajuscules}
              aria-describedby={majuscules ? 'login-majuscules' : undefined}
              required
            />
            <button
              type="button"
              className="login-mdp-bascule"
              onClick={() => setMdpVisible((v) => !v)}
              aria-pressed={mdpVisible}
              aria-controls="motDePasse"
            >
              {mdpVisible ? 'Masquer' : 'Afficher'}
            </button>
          </div>
          {majuscules && (
            <p id="login-majuscules" className="login-aide login-aide-alerte" role="status">
              Verrouillage des majuscules activé.
            </p>
          )}

          <button type="submit" className="btn btn-primary login-submit" disabled={enCours}>
            {enCours ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        {AFFICHER_COMPTES_DEMO && (
          <div className="login-demo">
            <p className="login-demo-titre">
              Comptes de démonstration · mot de passe <code>Demo123!</code>
            </p>
            <ul>
              <li><code>prefet.boboto@eduram.cd</code> - Préfet / Directeur des études</li>
              <li><code>directeur.boboto@eduram.cd</code> - Directeur</li>
              <li><code>discipline.boboto@eduram.cd</code> - Directeur de discipline</li>
              <li><code>prof1.boboto@eduram.cd</code> - Enseignant</li>
              <li><code>parent.boboto@eduram.cd</code> - Parent</li>
              <li><code>eleve.boboto@eduram.cd</code> - Élève</li>
              <li><code>superadmin@eduram.cd</code> - Super admin</li>
            </ul>
            <p>Données d’exemple les plus complètes : Collège Boboto.</p>
          </div>
        )}

        <div className="login-pied">
          <p className="login-footer-text">
            Identifiants perdus ou pas encore reçus ? Adressez-vous au secrétariat de
            votre établissement.
          </p>
          <p className="login-footer-text">
            Nouvel établissement ?{' '}
            <Link to="/demande-ouverture">Demander l’ouverture d’un espace</Link>
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}

export default Login;
