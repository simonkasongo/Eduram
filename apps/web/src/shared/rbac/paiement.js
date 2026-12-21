/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
 */
/**
 * Encaissement des frais scolaires en RDC.
 *
 * Les factures sont libellées en USD dans la plupart des écoles, mais les
 * tuteurs paient couramment en francs congolais via Mobile Money. Chaque
 * paiement conserve donc sa devise, le taux appliqué et la contre-valeur
 * imputée à la facture.
 */

export const DEVISES = Object.freeze({
  USD: 'USD',
  CDF: 'CDF',
});

export const LIBELLES_DEVISES = Object.freeze({
  [DEVISES.USD]: 'Dollar américain',
  [DEVISES.CDF]: 'Franc congolais',
});

export const SYMBOLES_DEVISES = Object.freeze({
  [DEVISES.USD]: '$',
  [DEVISES.CDF]: 'FC',
});

export const METHODES_PAIEMENT = Object.freeze([
  { cle: 'mobile_money', libelle: 'Mobile Money', exigeOperateur: true },
  { cle: 'especes', libelle: 'Espèces au guichet', exigeOperateur: false },
  { cle: 'virement', libelle: 'Virement bancaire', exigeOperateur: true },
  { cle: 'cheque', libelle: 'Chèque', exigeOperateur: true },
]);

/** Opérateurs Mobile Money actifs en RDC. */
export const OPERATEURS_MOBILE_MONEY = Object.freeze([
  { cle: 'm_pesa', libelle: 'M-Pesa (Vodacom)', devises: [DEVISES.CDF, DEVISES.USD] },
  { cle: 'orange_money', libelle: 'Orange Money', devises: [DEVISES.CDF, DEVISES.USD] },
  { cle: 'airtel_money', libelle: 'Airtel Money', devises: [DEVISES.CDF, DEVISES.USD] },
  { cle: 'afrimoney', libelle: 'Afrimoney (Africell)', devises: [DEVISES.CDF] },
]);

export const BANQUES_RDC = Object.freeze([
  { cle: 'rawbank', libelle: 'Rawbank' },
  { cle: 'equity_bcdc', libelle: 'Equity BCDC' },
  { cle: 'tmb', libelle: 'Trust Merchant Bank' },
  { cle: 'ecobank', libelle: 'Ecobank RDC' },
  { cle: 'access_bank', libelle: 'Access Bank RDC' },
]);

/** Taux indicatif utilisé quand l'école n'a pas encore saisi le sien. */
export const TAUX_USD_CDF_PAR_DEFAUT = 2800;

export function libelleMethodePaiement(cle) {
  return METHODES_PAIEMENT.find((m) => m.cle === cle)?.libelle || cle;
}

export function libelleOperateur(cle) {
  return (
    OPERATEURS_MOBILE_MONEY.find((o) => o.cle === cle)?.libelle ||
    BANQUES_RDC.find((b) => b.cle === cle)?.libelle ||
    cle
  );
}

export function formaterMontant(montant, devise = DEVISES.USD) {
  const valeur = Number(montant || 0);
  const decimales = devise === DEVISES.CDF ? 0 : 2;
  const formate = valeur.toLocaleString('fr-CD', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
  return devise === DEVISES.CDF
    ? `${formate} ${SYMBOLES_DEVISES.CDF}`
    : `${SYMBOLES_DEVISES.USD}${formate}`;
}

/**
 * Convertit un montant vers la devise de la facture.
 * Retourne le montant tel quel si les devises coïncident.
 */
export function convertir(montant, deviseSource, deviseCible, taux) {
  const valeur = Number(montant || 0);
  if (deviseSource === deviseCible) return valeur;
  const t = Number(taux || TAUX_USD_CDF_PAR_DEFAUT);
  if (!t) return valeur;
  if (deviseSource === DEVISES.CDF && deviseCible === DEVISES.USD) {
    return Math.round((valeur / t) * 100) / 100;
  }
  if (deviseSource === DEVISES.USD && deviseCible === DEVISES.CDF) {
    return Math.round(valeur * t);
  }
  return valeur;
}

/** Numéro de reçu lisible et opposable : EDU-2026-000123. */
export function numeroRecu(annee, sequence) {
  return `EDU-${annee}-${String(sequence).padStart(6, '0')}`;
}

/** Normalise un numéro congolais vers le format international +243XXXXXXXXX. */
export function normaliserTelephoneRdc(saisie) {
  const brut = String(saisie || '').replace(/[^\d+]/g, '');
  if (!brut) return '';
  let chiffres = brut.replace(/^\+/, '');
  if (chiffres.startsWith('243')) chiffres = chiffres.slice(3);
  else if (chiffres.startsWith('0')) chiffres = chiffres.slice(1);
  if (chiffres.length !== 9) return '';
  return `+243${chiffres}`;
}

export function telephoneRdcValide(saisie) {
  return normaliserTelephoneRdc(saisie) !== '';
}
