/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
 */
export {
  ROLES,
  LIBELLES_ROLES,
  ROLES_ADMIN_ECOLE,
  TOUS_LES_ROLES,
  estRoleValide,
} from './roles';

export {
  PERMISSIONS,
  PERMISSIONS_PAR_ROLE,
  permissionsDuRole,
  roleAPermission,
  roleAAuMoinsUne,
} from './permissions';

export {
  ACCES_ROUTES,
  ROLES_SAISIE_NOTES,
  ROLES_GESTION_FINANCES,
} from './routesAccess';

export {
  STATUTS_LEGAUX,
  TYPES_ETABLISSEMENT,
  CATALOGUE_COURS,
  libelleStatutLegal,
  libelleTypeEtablissement,
  FONCTIONS_RESPONSABLE,
  libelleFonctionResponsable,
  STATUTS_DEMANDE_OUVERTURE,
} from './etablissement';

export {
  MODULES,
  CATALOGUE_MODULES,
  moduleParCle,
  moduleParRoute,
  configurationParDefaut,
  fusionnerConfiguration,
  routeModuleActive,
} from './modules';

export {
  CATEGORIES_SOI,
  LIBELLES_CATEGORIES_SOI,
  GRAVITE_CATEGORIE,
  DESCRIPTEURS_SOI,
  TYPES_INTERVENTION,
  RESULTATS_INTERVENTION,
  PROTOCOLES_PAR_DEFAUT,
  libelleCategorieSoi,
  libelleTypeIntervention,
} from './soi';

export {
  DEVISES,
  LIBELLES_DEVISES,
  SYMBOLES_DEVISES,
  METHODES_PAIEMENT,
  OPERATEURS_MOBILE_MONEY,
  BANQUES_RDC,
  TAUX_USD_CDF_PAR_DEFAUT,
  libelleMethodePaiement,
  libelleOperateur,
  formaterMontant,
  convertir,
  numeroRecu,
  normaliserTelephoneRdc,
  telephoneRdcValide,
} from './paiement';

export {
  CATEGORIES_BRANCHES,
  LIBELLES_CATEGORIES_BRANCHES,
  MENTIONS,
  SEUIL_REUSSITE,
  mentionPour,
  pourcentage,
  agregerBulletin,
  calculerPlaces,
  construireGrilleEpst,
  periodeConcernee,
  agregerBulletinAnnuel,
} from './bulletin';

export {
  CANAUX,
  LIBELLES_CANAUX,
  LONGUEUR_MAX_SMS,
  GABARITS,
  composerMessage,
  retirerAccents,
  nombreSegmentsSms,
  versAlphabetSms,
} from './notifications';

export {
  CATEGORIES_JUSTIFICATION,
  STATUTS_JUSTIFICATION,
  STATUTS_REINSCRIPTION,
  libelleCategorieJustification,
  libelleStatutJustification,
  libelleStatutReinscription,
  STATUTS_PRESENCE_APPEL,
  estStatutPresenceAppel,
} from './vieScolaire';
export {
  TYPES_EVALUATION,
  TYPES_DEVOIR,
  estTypeEvaluation,
  estTypeDevoir,
  libelleTypeEvaluation,
  libelleTypeDevoir,
} from './evaluations';

export {
  CATEGORIES_EVENEMENT,
  PUBLICS_EVENEMENT,
  estCategorieEvenement,
  libelleCategorieEvenement,
  libellePublicEvenement,
} from './agenda';
