// Fonctions utilitaires pour le module Présences.

export const libellesStatutPresence = {
  present: 'Présent',
  absent: 'Absent',
  retard: 'Retard',
  absent_justifie: 'Absence justifiée',
};

// Couleur du badge (composant Badge) associée à chaque statut.
export const tonsStatutPresence = {
  present: 'success',
  absent: 'danger',
  retard: 'warning',
  absent_justifie: 'info',
};

// reduce() : nombre d'occurrences de chaque statut sur une liste de
// présences (utile pour un futur tableau de bord de direction).
export function compterParStatut(presences) {
  return presences.reduce((compteur, presence) => {
    compteur[presence.statut] = (compteur[presence.statut] ?? 0) + 1;
    return compteur;
  }, {});
}

// filter() : un retard reste une présence effective, seule une absence
// (justifiée ou non) compte contre le taux de présence.
export function calculerTauxPresence(presences) {
  if (presences.length === 0) {
    return 100;
  }

  const nombrePresent = presences.filter(
    (presence) => presence.statut === 'present' || presence.statut === 'retard'
  ).length;

  return Math.round((nombrePresent / presences.length) * 100);
}
