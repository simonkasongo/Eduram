/**
 * Le minerval annuel se règle en trois trimestres. La facture reste unique :
 * ses paiements couvrent les trimestres dans l'ordre, le premier d'abord.
 */

const NOMBRE_TRIMESTRES = 3;

/** Minerval facturé pour l'année ; une facture déjà propre à un trimestre n'est pas redécoupée. */
export function estMinervalAnnuel(libelle) {
  return /minerval/i.test(libelle || '') && !/trim/i.test(libelle || '');
}

const enCentimes = (montant) => Math.round(Number(montant || 0) * 100);
const jourIso = (valeur) => {
  if (!valeur) return null;
  return valeur instanceof Date ? valeur.toISOString().slice(0, 10) : String(valeur).slice(0, 10);
};

/** `trimestres` : [{ Numero, DateFin }] de l'année de la facture. */
export function repartirMinerval(facture, trimestres = []) {
  const total = enCentimes(facture.MontantDu);
  const part = Math.floor(total / NOMBRE_TRIMESTRES);
  const limite = jourIso(facture.DateEcheance);
  let disponible = enCentimes(facture.MontantPaye);

  return Array.from({ length: NOMBRE_TRIMESTRES }, (_, i) => {
    const numero = i + 1;
    // Les centimes indivisibles vont au dernier trimestre.
    const du = numero === NOMBRE_TRIMESTRES ? total - part * (NOMBRE_TRIMESTRES - 1) : part;
    const paye = Math.min(du, disponible);
    disponible -= paye;
    const fin = jourIso(trimestres.find((t) => Number(t.Numero) === numero)?.DateFin);
    const derniere = numero === NOMBRE_TRIMESTRES;
    return {
      Numero: numero,
      MontantDu: du / 100,
      MontantPaye: paye / 100,
      Solde: (du - paye) / 100,
      Statut: paye >= du ? 'solde' : paye > 0 ? 'partiel' : 'impaye',
      // Jamais après l'échéance de la facture elle-même.
      DateEcheance: fin && limite ? (fin < limite ? fin : limite) : fin || (derniere ? limite : null),
    };
  });
}
