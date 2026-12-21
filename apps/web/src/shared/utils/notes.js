// Fonctions utilitaires pour agréger les évaluations en résultats de
// bulletin. S'appuie sur map() / filter() / reduce(), comme vu au cours 4.

// reduce() : additionne les points obtenus et les points max d'une liste
// d'évaluations pour obtenir un total.
export function calculerTotaux(evaluations) {
  return evaluations.reduce(
    (accumulateur, evaluation) => ({
      pointsObtenus: accumulateur.pointsObtenus + evaluation.pointsObtenus,
      pointsMax: accumulateur.pointsMax + evaluation.pointsMax,
    }),
    { pointsObtenus: 0, pointsMax: 0 }
  );
}

export function calculerPourcentage(evaluations) {
  const { pointsObtenus, pointsMax } = calculerTotaux(evaluations);
  return pointsMax > 0 ? (pointsObtenus / pointsMax) * 100 : 0;
}

// map() + filter() : calcule le pourcentage de chaque élève d'une classe
// pour construire un classement (utilisé pour le "rang" du bulletin).
export function calculerClassement(evaluationsClasse, eleveIds) {
  return eleveIds
    .map((eleveId) => {
      const evaluationsEleve = evaluationsClasse.filter((evaluation) => evaluation.eleveId === eleveId);
      return { eleveId, pourcentage: calculerPourcentage(evaluationsEleve) };
    })
    .sort((a, b) => b.pourcentage - a.pourcentage);
}

// Libellé court d'une période : « 1er trimestre », « 2e semestre », « Examen 1 ».
export function libellePeriode(type, numero) {
  if (!type) return '';
  const n = Number(numero);
  if (type === 'examen') return n ? `Examen ${n}` : 'Examen';
  return `${n === 1 ? '1er' : `${n}e`} ${type}`;
}

// Bandes de résultat proposées dans les filtres (pourcentage de la cote).
export const FILTRES_RESULTAT = [
  { cle: 'reussite', libelle: 'Réussite (50 % et plus)', teste: (p) => p >= 50 },
  { cle: 'echec', libelle: 'Échec (moins de 50 %)', teste: (p) => p < 50 },
  { cle: 'excellence', libelle: 'Très bien (80 % et plus)', teste: (p) => p >= 80 },
  { cle: 'fragile', libelle: 'À surveiller (50 à 59 %)', teste: (p) => p >= 50 && p < 60 },
];
