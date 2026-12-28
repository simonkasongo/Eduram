// En local, CRA proxy (`package.json`) envoie `/api` vers le port 4000.
// En production Vercel, `vercel.json` envoie `/api` vers eduram-api.
const API_BASE = process.env.REACT_APP_API_URL || '/api';
const CLE_TOKEN = 'eduram_token';
const EN_DEVELOPPEMENT = process.env.NODE_ENV === 'development';

/** Événement émis quand le serveur refuse le jeton (expiré ou invalide). */
export const EVENEMENT_SESSION_EXPIREE = 'eduram:session-expiree';

/** Routes où un 401 signifie « identifiants incorrects », pas « session expirée ». */
const ROUTES_SANS_SESSION = ['/auth/login'];

export const MESSAGES_ERREUR = Object.freeze({
  horsLigne: 'Vous êtes hors ligne. Vérifiez votre connexion internet puis réessayez.',
  serveurInjoignable:
    'Le serveur Eduram est momentanément injoignable. Réessayez dans quelques instants.',
  sessionExpiree: 'Votre session a expiré. Veuillez vous reconnecter.',
  accesRefuse: 'Vous n’avez pas les droits nécessaires pour cette action.',
  introuvable: 'L’élément demandé est introuvable ou a été supprimé.',
  tropDeRequetes: 'Trop de tentatives. Patientez une minute avant de réessayer.',
  fichierTropLourd: 'Le fichier envoyé est trop volumineux.',
  erreurServeur:
    'Une erreur inattendue est survenue sur le serveur. Réessayez ; si le problème persiste, contactez l’administration de votre école.',
  reponseInvalide: 'Le serveur a renvoyé une réponse inattendue. Réessayez dans quelques instants.',
});

/** Indication technique ajoutée seulement en développement. */
const AIDE_DEV_BACKEND = ' [dev] Backend lancé ? npm run dev:api (port 4000).';

export function obtenirToken() {
  return window.localStorage.getItem(CLE_TOKEN);
}

export function enregistrerToken(token) {
  if (token) window.localStorage.setItem(CLE_TOKEN, token);
  else window.localStorage.removeItem(CLE_TOKEN);
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function avecAideDev(message, detail = AIDE_DEV_BACKEND) {
  return EN_DEVELOPPEMENT ? `${message}${detail}` : message;
}

function messageReseau() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return MESSAGES_ERREUR.horsLigne;
  }
  return avecAideDev(MESSAGES_ERREUR.serveurInjoignable);
}

/**
 * Message affichable pour une réponse en erreur. Les erreurs 4xx du serveur
 * sont rédigées pour l'utilisateur et sont conservées ; les 5xx peuvent
 * contenir du détail technique (SQL, pile…) et sont remplacées en production.
 */
function messagePourStatut(status, messageServeur) {
  if (status === 401) return messageServeur || MESSAGES_ERREUR.sessionExpiree;
  if (status >= 500) {
    if (status === 502 || status === 503 || status === 504) {
      return avecAideDev(MESSAGES_ERREUR.serveurInjoignable);
    }
    return avecAideDev(
      MESSAGES_ERREUR.erreurServeur,
      messageServeur ? ` [dev] ${messageServeur}` : ''
    );
  }
  if (messageServeur) return messageServeur;
  if (status === 403) return MESSAGES_ERREUR.accesRefuse;
  if (status === 404) return MESSAGES_ERREUR.introuvable;
  if (status === 413) return MESSAGES_ERREUR.fichierTropLourd;
  if (status === 429) return MESSAGES_ERREUR.tropDeRequetes;
  return `La requête n’a pas pu aboutir (erreur ${status}).`;
}

/** Prévient l'application que le jeton n'est plus accepté. */
function signalerSessionExpiree(chemin, tokenEnvoye) {
  if (!tokenEnvoye || ROUTES_SANS_SESSION.includes(chemin)) return false;
  // Un autre onglet a pu se reconnecter entre-temps : on ne jette que le jeton refusé.
  if (obtenirToken() === tokenEnvoye) enregistrerToken(null);
  window.dispatchEvent(new CustomEvent(EVENEMENT_SESSION_EXPIREE));
  return true;
}

/** Exécute la requête et renvoie la réponse brute et son texte. */
async function executer(chemin, options, enTetesParDefaut, binaire = false) {
  const headers = { ...enTetesParDefaut, ...(options.headers || {}) };
  const token = obtenirToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let reponse;
  try {
    reponse = await fetch(`${API_BASE}${chemin}`, { ...options, headers });
  } catch {
    throw new ApiError(messageReseau(), 0);
  }

  // Un fichier est lu tel quel ; une erreur reste un message JSON.
  const texte = binaire && reponse.ok ? await reponse.blob() : await reponse.text();

  if (reponse.status === 401 && signalerSessionExpiree(chemin, token)) {
    throw new ApiError(MESSAGES_ERREUR.sessionExpiree, 401, { sessionExpiree: true });
  }

  return { reponse, texte };
}

function lireMessageJson(texte) {
  try {
    return JSON.parse(texte)?.message || '';
  } catch {
    return '';
  }
}

export async function apiFetch(chemin, options = {}) {
  const { reponse, texte } = await executer(chemin, options, {
    'Content-Type': 'application/json',
  });
  const corps = (texte || '').replace(/^\uFEFF/, '').trim();

  let donnees = null;
  if (corps) {
    try {
      donnees = JSON.parse(corps);
    } catch {
      // Page HTML ou texte d'un proxy : le backend n'a pas répondu lui-même.
      const estHtml = /^<!DOCTYPE|<html/i.test(corps);
      const erreurProxy = /proxy|ECONNREFUSED|ENOTFOUND/i.test(corps);
      throw new ApiError(
        estHtml || erreurProxy
          ? avecAideDev(MESSAGES_ERREUR.serveurInjoignable)
          : avecAideDev(MESSAGES_ERREUR.reponseInvalide, ` [dev] statut ${reponse.status}`),
        reponse.status,
        { brut: corps.slice(0, 240) }
      );
    }
  }

  if (!reponse.ok) {
    throw new ApiError(
      messagePourStatut(reponse.status, donnees?.message),
      reponse.status,
      donnees
    );
  }

  return donnees;
}

/**
 * Variante pour les réponses non JSON (document imprimable du bulletin, reçu).
 * Retourne le texte brut plutôt que de tenter un `JSON.parse`.
 */
export async function apiFetchTexte(chemin, options = {}) {
  const { reponse, texte } = await executer(chemin, options, {});
  if (!reponse.ok) {
    throw new ApiError(messagePourStatut(reponse.status, lireMessageJson(texte)), reponse.status);
  }
  return texte;
}

/** Variante pour un fichier (pièce jointe) : renvoie un `Blob`. */
export async function apiFetchFichier(chemin) {
  const { reponse, texte } = await executer(chemin, {}, {}, true);
  if (!reponse.ok) {
    throw new ApiError(messagePourStatut(reponse.status, lireMessageJson(texte)), reponse.status);
  }
  return texte;
}
