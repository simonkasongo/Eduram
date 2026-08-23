// Fonctions utilitaires pour le module Finances.

export const libellesStatutFacture = {
  solde: 'Soldée',
  partiel: 'Paiement partiel',
  impaye: 'Impayée',
};

export const libellesMethode = {
  mobile_money: 'Mobile Money',
  carte: 'Carte bancaire',
  especes: 'Espèces',
  virement: 'Virement',
};

// reduce() : additionne montantDu / montantPaye / solde sur un ensemble de
// factures (utilisé pour le résumé de la direction).
export function calculerTotauxFactures(factures) {
  return factures.reduce(
    (totaux, facture) => ({
      montantDu: totaux.montantDu + facture.montantDu,
      montantPaye: totaux.montantPaye + facture.montantPaye,
      solde: totaux.solde + facture.solde,
    }),
    { montantDu: 0, montantPaye: 0, solde: 0 }
  );
}

// Revenu attendu par Eduram pour un établissement, à partir de son
// abonnement plateforme (prix par élève x nombre d'élèves facturés).
export function calculerRevenuEduram(abonnement) {
  if (!abonnement) {
    return 0;
  }
  return abonnement.prixParEleve * abonnement.nombreElevesFactures;
}
