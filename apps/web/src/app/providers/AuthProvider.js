import { createContext, useContext, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../shared/api/eduramApi';
import { enregistrerToken, obtenirToken } from '../../shared/api/client';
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
  const [chargement, setChargement] = useState(Boolean(obtenirToken()));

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
      } catch {
        enregistrerToken(null);
        if (!annule) setUtilisateur(null);
      } finally {
        if (!annule) setChargement(false);
      }
    }
    restaurerSession();
    return () => {
      annule = true;
    };
  }, []);

  const connexion = async (email, motDePasse) => {
    try {
      const { token, utilisateur: profil } = await eduramApi.login(email, motDePasse);
      enregistrerToken(token);
      setUtilisateur(enrichirUtilisateur(profil));
      return { succes: true };
    } catch (err) {
      return { succes: false, erreur: err.message || 'Connexion impossible.' };
    }
  };

  const etablirSession = (token, profil) => {
    enregistrerToken(token);
    setUtilisateur(enrichirUtilisateur(profil));
  };

  const deconnexion = () => {
    enregistrerToken(null);
    setUtilisateur(null);
  };

  return (
    <AuthContext.Provider
      value={{
        utilisateur,
        estConnecte: Boolean(utilisateur),
        chargement,
        connexion,
        etablirSession,
        deconnexion,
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
