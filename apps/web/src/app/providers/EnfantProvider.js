import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi, mapEnfant } from '../../shared/api/eduramApi';
import { ROLES } from '../../shared/rbac';
import { useAuth } from './AuthProvider';

/**
 * Enfant consulté par un parent. Après la connexion, le parent choisit un de
 * ses enfants ; les modules n'affichent ensuite que cet enfant. Le choix dure
 * le temps de l'onglet et disparaît à la déconnexion.
 */
const CLE_ENFANT = 'eduram_enfant';

const EnfantContext = createContext({
  estParent: false,
  enfant: null,
  enfants: null,
  erreur: '',
  choisir: () => {},
  recharger: () => Promise.resolve(),
});

function lireChoix() {
  try {
    return JSON.parse(window.sessionStorage.getItem(CLE_ENFANT)) || null;
  } catch {
    return null;
  }
}

function ecrireChoix(choix) {
  try {
    if (choix) window.sessionStorage.setItem(CLE_ENFANT, JSON.stringify(choix));
    else window.sessionStorage.removeItem(CLE_ENFANT);
  } catch {
    // Stockage indisponible (navigation privée) : le choix reste en mémoire.
  }
}

export function EnfantProvider({ children }) {
  const { utilisateur, chargement: sessionEnCours } = useAuth();
  const estParent = utilisateur?.role === ROLES.PARENT;
  const parentId = estParent ? utilisateur.id : null;
  const pret = estParent && !utilisateur.doitChangerMotDePasse;

  const [choix, setChoix] = useState(lireChoix);
  const [liste, setListe] = useState(null);
  const [erreur, setErreur] = useState('');
  const requete = useRef(null);

  const recharger = useCallback(() => {
    // Deux demandes simultanées (session et page) partagent la même réponse.
    if (requete.current?.parentId === parentId) return requete.current.promesse;
    const promesse = eduramApi.parents
      .mesEnfants()
      .then((lignes) => {
        setListe({ parentId, enfants: lignes.map(mapEnfant) });
        setErreur('');
      })
      .catch((err) => setErreur(err.message))
      .finally(() => {
        requete.current = null;
      });
    requete.current = { parentId, promesse };
    return promesse;
  }, [parentId]);

  useEffect(() => {
    if (pret) recharger();
  }, [pret, recharger]);

  // Fin de session : le parent suivant repart de la liste de ses enfants.
  useEffect(() => {
    if (utilisateur || sessionEnCours) return;
    ecrireChoix(null);
    setChoix(null);
    setListe(null);
    setErreur('');
  }, [utilisateur, sessionEnCours]);

  const choisir = useCallback(
    (enfant) => {
      const suivant = enfant ? { parentId, enfant } : null;
      ecrireChoix(suivant);
      setChoix(suivant);
    },
    [parentId]
  );

  const valeur = useMemo(() => {
    const enfants = estParent && liste?.parentId === parentId ? liste.enfants : null;
    const retenu = estParent && choix?.parentId === parentId ? choix.enfant : null;
    // Un enfant retiré du compte n'est plus consultable ; hors ligne, on garde le choix.
    const enfant = retenu && enfants ? enfants.find((e) => e.id === retenu.id) || null : retenu;
    return { estParent, enfant, enfants, erreur, choisir, recharger };
  }, [estParent, parentId, liste, choix, erreur, choisir, recharger]);

  return <EnfantContext.Provider value={valeur}>{children}</EnfantContext.Provider>;
}

EnfantProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export function useEnfant() {
  return useContext(EnfantContext);
}

/** Pages d'un parent qui ne dépendent pas d'un enfant. */
export function accessibleSansEnfant(route, enfants) {
  if (route === '/mes-enfants' || route === '/mon-compte') return true;
  // Sans enfant rattaché, le parent doit pouvoir lire les messages de l'école.
  return route === '/communication' && enfants?.length === 0;
}

/** Pour un parent, l'assiduité se lit dans l'agenda : pas de page Présences séparée. */
export function presencesDansAgenda(role, routeActive) {
  return role === ROLES.PARENT && routeActive('/agenda');
}
