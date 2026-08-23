// Fonctions utilitaires pour le module Devoirs & interrogations.

// Il n'y a pas encore de backend, donc pas de véritable "horloge serveur".
// On fixe une date de référence pour la démo (à l'intérieur de la 1ère
// période) afin que les statuts à rendre / en retard restent cohérents
// quelle que soit la date réelle à laquelle la démo est lancée.
export const AUJOURDHUI_DEMO = '2025-10-20';

export const libellesStatutSoumission = {
  a_rendre: 'À rendre',
  rendu: 'Rendu',
  retard: 'Rendu en retard',
  non_rendu: 'Non rendu',
};

// Calcule le statut d'un élève pour un devoir donné : soit à partir d'une
// soumission existante, soit déduit de la date limite (filter() sur les
// soumissions pour retrouver celle de l'élève).
export function statutSoumissionPour(devoir, eleveId, soumissions) {
  const soumission = soumissions.find(
    (s) => s.devoirId === devoir.id && s.eleveId === eleveId
  );

  if (soumission) {
    return {
      statut: soumission.statut,
      noteObtenue: soumission.noteObtenue,
      dateSoumission: soumission.dateSoumission,
    };
  }

  const statut = devoir.dateLimite < AUJOURDHUI_DEMO ? 'non_rendu' : 'a_rendre';
  return { statut, noteObtenue: null, dateSoumission: null };
}

// reduce() : proportion d'élèves d'une classe ayant rendu un devoir donné.
export function tauxDeRendu(devoir, eleveIds, soumissions) {
  if (eleveIds.length === 0) {
    return 0;
  }

  const nombreRendus = eleveIds.reduce((total, eleveId) => {
    const { statut } = statutSoumissionPour(devoir, eleveId, soumissions);
    return statut === 'rendu' || statut === 'retard' ? total + 1 : total;
  }, 0);

  return Math.round((nombreRendus / eleveIds.length) * 100);
}
