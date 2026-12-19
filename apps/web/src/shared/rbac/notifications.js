/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src — ne pas modifier ici.
 */
/**
 * Notifications sortantes.
 *
 * En RDC, la notification poussée d'une application mobile n'est pas fiable :
 * beaucoup de tuteurs n'ont pas de smartphone, et la donnée mobile est coûteuse.
 * Le canal par défaut est donc le SMS, avec WhatsApp en option et l'e-mail en
 * dernier recours. Les messages sont courts pour tenir dans un seul SMS.
 */

export const CANAUX = Object.freeze({
  SMS: 'sms',
  WHATSAPP: 'whatsapp',
  EMAIL: 'email',
});

export const LIBELLES_CANAUX = Object.freeze({
  [CANAUX.SMS]: 'SMS',
  [CANAUX.WHATSAPP]: 'WhatsApp',
  [CANAUX.EMAIL]: 'E-mail',
});

export const LONGUEUR_MAX_SMS = 160;

export const GABARITS = Object.freeze({
  ABSENCE_CONSTATEE: 'absence_constatee',
  JUSTIFICATION_TRAITEE: 'justification_traitee',
  RESULTAT_PUBLIE: 'resultat_publie',
  BULLETIN_DISPONIBLE: 'bulletin_disponible',
  DEVOIR_PUBLIE: 'devoir_publie',
  OBSERVATION_PARTAGEE: 'observation_partagee',
  ALERTE_PROTOCOLE: 'alerte_protocole',
  PAIEMENT_RECU: 'paiement_recu',
  SOLDE_RAPPEL: 'solde_rappel',
  REINSCRIPTION_OUVERTE: 'reinscription_ouverte',
  REINSCRIPTION_VALIDEE: 'reinscription_validee',
  COMPTE_CREE: 'compte_cree',
});

/**
 * Chaque gabarit est une fonction qui reçoit un contexte et rend un texte court.
 * Le nom de l'école est toujours rappelé : un tuteur peut avoir des enfants
 * dans plusieurs établissements.
 */
const MODELES = Object.freeze({
  [GABARITS.ABSENCE_CONSTATEE]: ({ eleve, date, ecole }) =>
    `${ecole}: ${eleve} est absent(e) le ${date}. Justifiez sur Eduram ou repondez a ce message.`,

  [GABARITS.JUSTIFICATION_TRAITEE]: ({ eleve, date, statut, ecole }) =>
    `${ecole}: votre justification pour ${eleve} du ${date} a ete ${statut}.`,

  [GABARITS.RESULTAT_PUBLIE]: ({ eleve, cours, ecole }) =>
    `${ecole}: une nouvelle cote de ${cours} est disponible pour ${eleve} sur Eduram.`,

  [GABARITS.BULLETIN_DISPONIBLE]: ({ eleve, periode, ecole }) =>
    `${ecole}: le bulletin de ${eleve} (${periode}) est disponible sur Eduram.`,

  [GABARITS.DEVOIR_PUBLIE]: ({ cours, dateLimite, eleve, ecole }) =>
    `${ecole}: nouveau devoir de ${cours}${eleve ? ` pour ${eleve}` : ''} a remettre le ${dateLimite}.`,

  [GABARITS.OBSERVATION_PARTAGEE]: ({ eleve, categorie, ecole }) =>
    `${ecole}: une observation (${categorie}) a ete enregistree pour ${eleve}. Details sur Eduram.`,

  [GABARITS.ALERTE_PROTOCOLE]: ({ eleve, protocole, occurrences, ecole }) =>
    `${ecole}: alerte "${protocole}" pour ${eleve} (${occurrences} faits). Suivi requis.`,

  [GABARITS.PAIEMENT_RECU]: ({ montant, recu, ecole }) =>
    `${ecole}: paiement de ${montant} enregistre. Recu ${recu}. Merci.`,

  [GABARITS.SOLDE_RAPPEL]: ({ eleve, solde, echeance, ecole }) =>
    `${ecole}: solde de ${solde} pour ${eleve}, echeance ${echeance}.`,

  [GABARITS.REINSCRIPTION_OUVERTE]: ({ eleve, dateFermeture, ecole }) =>
    `${ecole}: reinscription de ${eleve} ouverte jusqu'au ${dateFermeture}. Confirmez sur Eduram.`,

  [GABARITS.REINSCRIPTION_VALIDEE]: ({ eleve, classe, ecole }) =>
    `${ecole}: reinscription de ${eleve} validee en ${classe}.`,

  [GABARITS.COMPTE_CREE]: ({ identifiant, motDePasse, ecole }) =>
    `${ecole}: votre acces Eduram est pret. Identifiant ${identifiant}, mot de passe ${motDePasse}. A changer a la 1re connexion.`,
});

/**
 * Rend un message prêt à mettre en file.
 * Les accents sont retirés pour les canaux SMS : les passerelles locales
 * basculent sinon en encodage UCS-2, ce qui divise par deux la taille utile.
 */
export function composerMessage(gabarit, contexte = {}, canal = CANAUX.SMS) {
  const modele = MODELES[gabarit];
  if (!modele) return '';
  const texte = modele({
    ecole: 'Eduram',
    ...contexte,
  });
  if (canal !== CANAUX.SMS) return texte;
  return retirerAccents(texte).slice(0, LONGUEUR_MAX_SMS);
}

export function retirerAccents(texte) {
  return String(texte || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Nombre de SMS facturés pour un texte donné. */
export function nombreSegmentsSms(texte) {
  const longueur = retirerAccents(texte).length;
  if (longueur <= LONGUEUR_MAX_SMS) return 1;
  return Math.ceil(longueur / 153);
}
