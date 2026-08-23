import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../shared/api/eduramApi';
import { fusionnerConfiguration, routeModuleActive } from '../../shared/rbac';
import { useAuth } from './AuthProvider';

/**
 * Modules activés par l'établissement de l'utilisateur connecté.
 *
 * Reprend le principe des tuiles de Mozaïk-Portail : deux écoles n'exposent pas
 * forcément les mêmes fonctions. Tant que la configuration n'est pas revenue du
 * serveur, on applique les valeurs par défaut du catalogue afin que la
 * navigation ne clignote pas.
 */
const ModulesContext = createContext(null);

const CLE_CACHE = 'eduram_modules';

function lireCache() {
  try {
    const brut = window.localStorage.getItem(CLE_CACHE);
    return brut ? JSON.parse(brut) : null;
  } catch {
    return null;
  }
}

export function ModulesProvider({ children }) {
  const { estConnecte, utilisateur } = useAuth();
  const [lignes, setLignes] = useState(() => lireCache());
  const [chargement, setChargement] = useState(false);

  const recharger = useCallback(async () => {
    if (!estConnecte) return;
    setChargement(true);
    try {
      const reponse = await eduramApi.modules.lister();
      const brut = (reponse?.modules || []).map((m) => ({
        cleModule: m.cle,
        actif: m.actif,
        ordre: m.ordre,
      }));
      setLignes(brut);
      window.localStorage.setItem(CLE_CACHE, JSON.stringify(brut));
    } catch {
      // Hors ligne ou module indisponible : on reste sur le catalogue par défaut.
    } finally {
      setChargement(false);
    }
  }, [estConnecte]);

  useEffect(() => {
    if (!estConnecte) {
      setLignes(null);
      window.localStorage.removeItem(CLE_CACHE);
      return;
    }
    recharger();
  }, [estConnecte, utilisateur?.etablissementId, recharger]);

  const configuration = useMemo(() => fusionnerConfiguration(lignes || []), [lignes]);

  const valeur = useMemo(
    () => ({
      configuration,
      chargement,
      recharger,
      moduleActif: (cle) => Boolean(configuration.find((m) => m.cle === cle)?.actif),
      routeActive: (route) => routeModuleActive(route, configuration),
    }),
    [configuration, chargement, recharger]
  );

  return <ModulesContext.Provider value={valeur}>{children}</ModulesContext.Provider>;
}

ModulesProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export function useModules() {
  const contexte = useContext(ModulesContext);
  if (!contexte) {
    throw new Error('useModules() doit être utilisé à l’intérieur d’un <ModulesProvider>.');
  }
  return contexte;
}
