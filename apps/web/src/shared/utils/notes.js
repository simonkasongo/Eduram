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
