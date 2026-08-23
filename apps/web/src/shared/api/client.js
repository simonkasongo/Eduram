// En local, CRA proxy (`package.json`) envoie `/api` vers le port 4000.
// En production Vercel, `vercel.json` envoie `/api` vers eduram-api.
const API_BASE = process.env.REACT_APP_API_URL || '/api';
const CLE_TOKEN = 'eduram_token';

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

export async function apiFetch(chemin, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = obtenirToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let reponse;
  try {
    reponse = await fetch(`${API_BASE}${chemin}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'API inaccessible. Lancez le backend : npm run dev:api (port 4000).',
      0
    );
  }

  const texte = await reponse.text();
  const corps = (texte || '').replace(/^\uFEFF/, '').trim();

  let donnees = null;
  if (corps) {
    try {
      donnees = JSON.parse(corps);
    } catch {
      const estHtml = /^<!DOCTYPE|<html/i.test(corps);
      const proxyError = /proxy|ECONNREFUSED|ENOTFOUND/i.test(corps);
      throw new ApiError(
        estHtml || proxyError
          ? 'API inaccessible ou erreur proxy. Vérifiez que le backend tourne (npm run dev:api, port 4000).'
          : `Réponse API invalide (${reponse.status}).`,
        reponse.status,
        { brut: corps.slice(0, 240) }
      );
    }
  }

  if (!reponse.ok) {
    throw new ApiError(
      donnees?.message || `Erreur API (${reponse.status})`,
      reponse.status,
      donnees
    );
  }

  return donnees;
}

/**
 * Variante pour les réponses non JSON (document imprimable du bulletin).
 * Retourne le texte brut plutôt que de tenter un `JSON.parse`.
 */
export async function apiFetchTexte(chemin, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = obtenirToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let reponse;
  try {
    reponse = await fetch(`${API_BASE}${chemin}`, { ...options, headers });
  } catch {
    throw new ApiError('API inaccessible. Lancez le backend : npm run dev:api.', 0);
  }

  const texte = await reponse.text();
  if (!reponse.ok) {
    let message = `Erreur API (${reponse.status})`;
    try {
      message = JSON.parse(texte)?.message || message;
    } catch {
      /* la réponse d'erreur n'était pas du JSON */
    }
    throw new ApiError(message, reponse.status);
  }
  return texte;
}
