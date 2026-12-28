/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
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
  RETRAIT_DEMANDE: 'retrait_demande',
  RETRAIT_TRAITE: 'retrait_traite',
  COMPTE_CREE: 'compte_cree',
});

/**
 * Chaque gabarit est une fonction qui reçoit un contexte et rend un texte court.
 * Le nom de l'école est toujours rappelé : un tuteur peut avoir des enfants
 * dans plusieurs établissements.
 */
const MODELES = Object.freeze({
  [GABARITS.ABSENCE_CONSTATEE]: ({ eleve, date, ecole }) =>
    `${ecole} : ${eleve} est absent(e) le ${date}. Justifiez l’absence sur Eduram ou répondez à ce message.`,

  [GABARITS.JUSTIFICATION_TRAITEE]: ({ eleve, date, statut, ecole }) =>
    `${ecole} : votre justification pour ${eleve} du ${date} a été ${statut}.`,

  [GABARITS.RESULTAT_PUBLIE]: ({ eleve, cours, ecole }) =>
    `${ecole} : une nouvelle cote de ${cours} est disponible pour ${eleve} sur Eduram.`,

  [GABARITS.BULLETIN_DISPONIBLE]: ({ eleve, periode, ecole }) =>
    `${ecole} : le bulletin de ${eleve} (${periode}) est disponible sur Eduram.`,

  [GABARITS.DEVOIR_PUBLIE]: ({ cours, dateLimite, eleve, ecole }) =>
    `${ecole} : nouveau devoir de ${cours}${eleve ? ` pour ${eleve}` : ''}, à remettre le ${dateLimite}.`,

  [GABARITS.OBSERVATION_PARTAGEE]: ({ eleve, categorie, ecole }) =>
    `${ecole} : une observation (${categorie}) a été enregistrée pour ${eleve}. Détails sur Eduram.`,

  [GABARITS.ALERTE_PROTOCOLE]: ({ eleve, protocole, occurrences, ecole }) =>
    `${ecole} : alerte « ${protocole} » pour ${eleve} (${occurrences} faits). Suivi requis.`,

  [GABARITS.PAIEMENT_RECU]: ({ montant, recu, ecole }) =>
    `${ecole} : paiement de ${montant} enregistré. Reçu ${recu}. Merci.`,

  [GABARITS.SOLDE_RAPPEL]: ({ eleve, solde, echeance, ecole }) =>
    `${ecole} : solde de ${solde} pour ${eleve}, échéance le ${echeance}.`,

  [GABARITS.REINSCRIPTION_OUVERTE]: ({ eleve, dateFermeture, ecole }) =>
    `${ecole} : la réinscription de ${eleve} est ouverte jusqu’au ${dateFermeture}. Confirmez-la sur Eduram.`,

  [GABARITS.REINSCRIPTION_VALIDEE]: ({ eleve, classe, ecole }) =>
    `${ecole} : réinscription de ${eleve} validée en ${classe}.`,

  [GABARITS.RETRAIT_DEMANDE]: ({ eleve, parent, ecole }) =>
    `${ecole} : ${parent} demande à retirer ${eleve} de son compte. Décision attendue dans Utilisateurs.`,

  [GABARITS.RETRAIT_TRAITE]: ({ eleve, statut, commentaire, ecole }) =>
    `${ecole} : votre demande de retrait de ${eleve} a été ${statut}.${commentaire ? ` ${commentaire}` : ''}`,

  [GABARITS.COMPTE_CREE]: ({ identifiant, motDePasse, ecole }) =>
    `${ecole} : votre accès Eduram est prêt. Identifiant ${identifiant}, mot de passe ${motDePasse}. À changer à la première connexion.`,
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
  return versAlphabetSms(texte).slice(0, LONGUEUR_MAX_SMS);
}

/**
 * Ramène un texte à l'alphabet SMS de base : sans accents ni ponctuation
 * typographique (apostrophe courbe, guillemets français, espaces insécables),
 * qui feraient sinon basculer tout le message en UCS-2.
 */
export function versAlphabetSms(texte) {
  return retirerAccents(texte)
    .replace(/[’‘]/g, "'")
    .replace(/«[\s\u00a0\u202f]*/g, '"')
    .replace(/[\s\u00a0\u202f]*»/g, '"')
    .replace(/[“”]/g, '"')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE');
}

export function retirerAccents(texte) {
  return String(texte || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Nombre de SMS facturés pour un texte donné. */
export function nombreSegmentsSms(texte) {
  const longueur = versAlphabetSms(texte).length;
  if (longueur <= LONGUEUR_MAX_SMS) return 1;
  return Math.ceil(longueur / 153);
}
