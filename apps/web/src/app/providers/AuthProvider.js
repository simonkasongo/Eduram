import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../shared/api/eduramApi';
import {
  EVENEMENT_SESSION_EXPIREE,
  enregistrerToken,
  obtenirToken,
} from '../../shared/api/client';
import { permissionsDuRole } from '../../shared/rbac';

const CLE_UTILISATEUR = 'eduram_utilisateur';

const AuthContext = createContext(null);

function enrichirUtilisateur(utilisateur) {
  if (!utilisateur) return null;
  return {
    ...utilisateur,
    permissions: utilisateur.permissions || permissionsDuRole(utilisateur.role),
    nomComplet: [utilisateur.prenom, utilisateur.nom].filter(Boolean).join(' '),
  };
}

export function AuthProvider({ children }) {
  const [utilisateur, setUtilisateur] = useState(() => {
    try {
      const enregistre = window.localStorage.getItem(CLE_UTILISATEUR);
      return enregistre ? enrichirUtilisateur(JSON.parse(enregistre)) : null;
    } catch {
      return null;
    }
  });
  // Avec un profil en cache, l'application s'affiche tout de suite et la
  // session est vérifiée en arrière-plan (un 401 la fermera). Sans cache, on
  // attend la réponse du serveur avant d'afficher les pages protégées.
  const [chargement, setChargement] = useState(
    () => Boolean(obtenirToken()) && !window.localStorage.getItem(CLE_UTILISATEUR)
  );
  // Raison de la dernière fin de session imposée ('expiree'), affichée à la connexion.
  const [motifFinSession, setMotifFinSession] = useState(null);

  const terminerSession = useCallback((motif = null) => {
    enregistrerToken(null);
    setUtilisateur(null);
    setMotifFinSession(motif);
  }, []);

  // Le client API signale un jeton refusé (401) : on ferme la session ; la
  // route protégée renvoie alors vers /connexion en mémorisant la page.
  useEffect(() => {
    const surExpiration = () => terminerSession('expiree');
    window.addEventListener(EVENEMENT_SESSION_EXPIREE, surExpiration);
    return () => window.removeEventListener(EVENEMENT_SESSION_EXPIREE, surExpiration);
  }, [terminerSession]);

  // Déconnexion ou reconnexion faite dans un autre onglet.
  useEffect(() => {
    const surStockage = (event) => {
      if (event.key === 'eduram_token' && !event.newValue) setUtilisateur(null);
    };
    window.addEventListener('storage', surStockage);
    return () => window.removeEventListener('storage', surStockage);
  }, []);

  useEffect(() => {
    if (utilisateur) {
      window.localStorage.setItem(CLE_UTILISATEUR, JSON.stringify(utilisateur));
    } else {
      window.localStorage.removeItem(CLE_UTILISATEUR);
    }
  }, [utilisateur]);

  useEffect(() => {
    let annule = false;
    async function restaurerSession() {
      const token = obtenirToken();
      if (!token) {
        setChargement(false);
        return;
      }
      try {
        const profil = await eduramApi.moi();
        if (!annule) setUtilisateur(enrichirUtilisateur(profil));
      } catch (err) {
        // Seul un refus explicite du jeton ferme la session. Hors ligne ou
        // serveur injoignable, on garde le profil en cache pour continuer à
        // travailler (saisies conservées puis synchronisées).
        if (err?.status === 401 && !annule) terminerSession('expiree');
      } finally {
        if (!annule) setChargement(false);
      }
    }
    restaurerSession();
    return () => {
      annule = true;
    };
  }, [terminerSession]);

  const connexion = async (email, motDePasse) => {
    try {
      const { token, utilisateur: profil } = await eduramApi.login(email, motDePasse);
      enregistrerToken(token);
      setUtilisateur(enrichirUtilisateur(profil));
      setMotifFinSession(null);
      return { succes: true };
    } catch (err) {
      return { succes: false, erreur: err.message || 'Connexion impossible.' };
    }
  };

  const etablirSession = (token, profil) => {
    enregistrerToken(token);
    setUtilisateur(enrichirUtilisateur(profil));
    setMotifFinSession(null);
  };

  const deconnexion = () => terminerSession(null);

  /** Applique une modification au profil en cache (ex. mot de passe changé). */
  const mettreAJourUtilisateur = useCallback((modifications) => {
    setUtilisateur((actuel) => {
      if (!actuel) return actuel;
      const suivant = enrichirUtilisateur({ ...actuel, ...modifications });
      // Écrit tout de suite : un rechargement immédiat doit voir le nouvel état.
      window.localStorage.setItem(CLE_UTILISATEUR, JSON.stringify(suivant));
      return suivant;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        utilisateur,
        estConnecte: Boolean(utilisateur),
        chargement,
        motifFinSession,
        connexion,
        etablirSession,
        deconnexion,
        mettreAJourUtilisateur,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export function useAuth() {
  const contexte = useContext(AuthContext);
  if (!contexte) {
    throw new Error('useAuth() doit être utilisé à l’intérieur d’un <AuthProvider>.');
  }
  return contexte;
}
