import { apiFetch, obtenirToken } from '../api/client';

const CLE_STOCKAGE = 'eduram_file_offline';
const EVENEMENT = 'eduram-file-change';
const MAX_TENTATIVES = 3;

function notifier() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(EVENEMENT));
}

function lireBrut() {
  try {
    const brut = window.localStorage.getItem(CLE_STOCKAGE);
    const parsed = brut ? JSON.parse(brut) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ecrire(operations) {
  window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify(operations));
  notifier();
}

function nouvelleCle(type) {
  return `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`.slice(0, 80);
}

export function lireFile() {
  return lireBrut();
}

export function compterFile() {
  return lireBrut().length;
}

export function viderFile() {
  ecrire([]);
}

export function sAbonnerFile(callback) {
  const ecouter = () => callback(lireBrut());
  window.addEventListener(EVENEMENT, ecouter);
  window.addEventListener('storage', ecouter);
  return () => {
    window.removeEventListener(EVENEMENT, ecouter);
    window.removeEventListener('storage', ecouter);
  };
}

/**
 * Met une opération en file locale. La clé unique empêche le serveur de
 * rejouer deux fois la même saisie après une coupure.
 */
export function enfiler(type, charge) {
  const operation = {
    cleLocale: nouvelleCle(type),
    type,
    charge,
    dateCreation: new Date().toISOString(),
    tentatives: 0,
  };
  ecrire([...lireBrut(), operation]);
  return { horsLigne: true, ...operation };
}

export function estHorsLigne() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function estErreurReseau(err) {
  return !err || err.status === 0 || estHorsLigne();
}

/**
 * Tente l'appel réseau ; en cas de coupure, la saisie est conservée
 * jusqu'au prochain rétablissement.
 */
export async function envoyerOuEnfiler(type, charge, envoyer) {
  if (estHorsLigne()) return enfiler(type, charge);
  try {
    return await envoyer();
  } catch (err) {
    if (estErreurReseau(err)) return enfiler(type, charge);
    throw err;
  }
}

export async function synchroniserFile() {
  if (!obtenirToken() || estHorsLigne()) {
    return { resultats: [], ignore: true };
  }

  const operations = lireBrut();
  if (operations.length === 0) return { resultats: [] };

  const { resultats } = await apiFetch('/sync/operations', {
    method: 'POST',
    body: JSON.stringify({
      operations: operations.map(({ cleLocale, type, charge }) => ({
        cleLocale,
        type,
        charge,
      })),
    }),
  });

  const parCle = new Map((resultats || []).map((r) => [r.cleLocale, r]));
  const restantes = [];

  for (const operation of operations) {
    const resultat = parCle.get(operation.cleLocale);
    if (!resultat || resultat.etat === 'traitee' || resultat.etat === 'deja_traitee') {
      continue;
    }
    const tentatives = (operation.tentatives || 0) + 1;
    if (tentatives >= MAX_TENTATIVES) continue;
    restantes.push({
      ...operation,
      tentatives,
      cleLocale: nouvelleCle(operation.type),
    });
  }

  ecrire(restantes);
  return { resultats: resultats || [] };
}
