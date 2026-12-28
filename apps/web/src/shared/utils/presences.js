// Fonctions utilitaires pour le module Présences.
import { dateDuJourIso } from './dates';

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

/**
 * Assiduité à afficher sur un cours de l'agenda : ce que l'école a relevé pour
 * ce cours, sinon pour la journée, sinon « présent » dès que le cours a commencé.
 * `null` : rien à dire (cours à venir ou jour sans classe).
 */
export function statutPourCreneau({ creneau, date, presences, sansClasse, maintenant = new Date() }) {
  const duJour = presences.filter((p) => String(p.DatePresence).slice(0, 10) === date);
  const releve =
    duJour.find((p) => p.AttributionCoursId && p.AttributionCoursId === creneau.attributionCoursId) ||
    duJour.find((p) => !p.AttributionCoursId);

  const aujourdhui = dateDuJourIso(maintenant);
  const heure = `${String(maintenant.getHours()).padStart(2, '0')}:${String(maintenant.getMinutes()).padStart(2, '0')}`;
  const commence = date < aujourdhui || (date === aujourdhui && creneau.heureDebut <= heure);
  if (releve) return date <= aujourdhui ? releve.Statut : null;
  return commence && !sansClasse ? 'present' : null;
}
