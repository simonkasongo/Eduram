import { query } from '../db/pool.js';
import { construireGrilleEpst } from '@eduram/shared';

/**
 * Rattache chaque ligne (évaluation, devoir…) au semestre de sa période,
 * selon le découpage du bulletin EPST de son année (trois trimestres :
 * T1+T2 puis T3). Les lignes portent `AnneeScolaireId` et `PeriodeId`.
 */
export async function ajouterSemestres(lignes) {
  const annees = [...new Set(lignes.map((l) => l.AnneeScolaireId).filter(Boolean))];
  if (annees.length === 0) return lignes;
  const periodes = await query(
    `SELECT Id, AnneeScolaireId, Type, Numero FROM dbo.Periode
     WHERE AnneeScolaireId IN (${annees.map(() => '?').join(',')})`,
    annees
  );
  const semestreParPeriode = new Map();
  annees.forEach((annee) => {
    const grille = construireGrilleEpst(
      periodes.recordset
        .filter((p) => p.AnneeScolaireId === annee)
        .map((p) => ({ id: p.Id, type: p.Type, numero: p.Numero }))
    );
    grille.semestres.forEach((semestre) =>
      semestre.periodeIds.forEach((id) => semestreParPeriode.set(id, semestre))
    );
  });
  return lignes.map((l) => {
    const semestre = semestreParPeriode.get(l.PeriodeId);
    return { ...l, SemestreCle: semestre?.cle ?? null, SemestreLibelle: semestre?.libelle ?? null };
  });
}
