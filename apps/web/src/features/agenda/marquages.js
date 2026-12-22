import { formaterDate } from '../../shared/utils/dates';

/** Dates importantes qui couvrent le jour `iso` (AAAA-MM-JJ). */
export function marquagesDuJour(evenements, iso) {
  return evenements.filter((e) => e.dateDebut <= iso && e.dateFin >= iso);
}

/** « 24 décembre 2026 » ou « Du 24 décembre au 2 janvier 2027 ». */
export function periodeEvenement(e) {
  if (e.dateDebut === e.dateFin) return formaterDate(e.dateDebut, 'complet');
  return `Du ${formaterDate(e.dateDebut, 'long')} au ${formaterDate(e.dateFin, 'long')}`;
}

/** Version courte pour les listes : « 24 déc. » ou « 24 déc. - 2 janv. ». */
export function periodeCourte(e) {
  const court = (iso) => formaterDate(iso, 'jourMois', iso);
  return e.dateDebut === e.dateFin ? court(e.dateDebut) : `${court(e.dateDebut)} - ${court(e.dateFin)}`;
}

/** Catégorie dominante d'un jour, pour sa couleur de fond. */
const PRIORITE = ['ferie', 'conge', 'examen', 'epst', 'administratif', 'reunion', 'evenement'];

export function categoriePrincipale(evenements) {
  return PRIORITE.find((c) => evenements.some((e) => e.categorie === c)) || null;
}
