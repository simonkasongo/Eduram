/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
 */
/** Référentiels établissement - réalités scolaires RDC. */

export const STATUTS_LEGAUX = Object.freeze([
  { value: 'public', label: 'École publique (État)' },
  { value: 'prive', label: 'École privée agréée' },
  { value: 'conventionne_catholique', label: 'École conventionnée catholique' },
  { value: 'conventionne_protestant', label: 'École conventionnée protestante' },
  { value: 'conventionne_kimbanguiste', label: 'École conventionnée kimbanguiste' },
  { value: 'conventionne_islamique', label: 'École conventionnée islamique' },
  { value: 'conventionne_salutiste', label: 'École conventionnée de l’Armée du Salut' },
  { value: 'communautaire', label: 'École communautaire' },
]);

export const TYPES_ETABLISSEMENT = Object.freeze([
  { value: 'complexe_scolaire', label: 'Complexe scolaire' },
  { value: 'institut', label: 'Institut' },
  { value: 'college', label: 'Collège' },
  { value: 'lycee', label: 'Lycée' },
  { value: 'ecole', label: 'École' },
  { value: 'ecole_primaire', label: 'École primaire' },
  { value: 'ecole_maternelle', label: 'École maternelle' },
  { value: 'centre_education', label: 'Centre d’éducation' },
]);

/**
 * Catalogue de cours courants dans les grandes écoles congolaises.
 *
 * `categorie` et `maxima` alimentent le bulletin EPST : les branches
 * principales pèsent plus lourd dans le total général que les activités
 * pratiques. Chaque école reste libre d'ajuster ces valeurs.
 */
export const CATALOGUE_COURS = Object.freeze([
  { code: 'MATH', nom: 'Mathématiques', categorie: 'principale', maxima: 40 },
  { code: 'FR', nom: 'Français', categorie: 'principale', maxima: 40 },
  { code: 'ANGL', nom: 'Anglais', categorie: 'secondaire', maxima: 20 },
  { code: 'HIST', nom: 'Histoire', categorie: 'secondaire', maxima: 20 },
  { code: 'GEO', nom: 'Géographie', categorie: 'secondaire', maxima: 20 },
  { code: 'SVT', nom: 'Sciences de la vie et de la terre', categorie: 'principale', maxima: 30 },
  { code: 'PHYS', nom: 'Physique', categorie: 'principale', maxima: 30 },
  { code: 'CHIM', nom: 'Chimie', categorie: 'principale', maxima: 30 },
  { code: 'EDUC', nom: 'Éducation civique et morale', categorie: 'secondaire', maxima: 20 },
  { code: 'REL', nom: 'Religion / Éducation religieuse', categorie: 'secondaire', maxima: 10 },
  { code: 'INFO', nom: 'Informatique', categorie: 'pratique', maxima: 20 },
  { code: 'EPS', nom: 'Éducation physique et sportive', categorie: 'pratique', maxima: 10 },
  { code: 'ART', nom: 'Arts plastiques', categorie: 'pratique', maxima: 10 },
  { code: 'MUS', nom: 'Éducation musicale', categorie: 'pratique', maxima: 10 },
  { code: 'LAT', nom: 'Latin', categorie: 'secondaire', maxima: 20 },
  { code: 'ECO', nom: 'Économie', categorie: 'principale', maxima: 30 },
  { code: 'COMPTA', nom: 'Comptabilité', categorie: 'principale', maxima: 40 },
  { code: 'ELEC', nom: 'Électricité', categorie: 'principale', maxima: 40 },
  { code: 'MECA', nom: 'Mécanique', categorie: 'principale', maxima: 40 },
  { code: 'PHILO', nom: 'Philosophie', categorie: 'secondaire', maxima: 20 },
  { code: 'LINGALA', nom: 'Lingala', categorie: 'secondaire', maxima: 10 },
  { code: 'TECH', nom: 'Technologie', categorie: 'pratique', maxima: 20 },
  { code: 'CONDUITE', nom: 'Conduite', categorie: 'conduite', maxima: 40 },
]);

export function libelleStatutLegal(value) {
  return STATUTS_LEGAUX.find((s) => s.value === value)?.label || value;
}

export function libelleTypeEtablissement(value) {
  return TYPES_ETABLISSEMENT.find((t) => t.value === value)?.label || value;
}

/**
 * Fonction de la personne qui demande l'ouverture d'un espace, et rôle du
 * compte administrateur qui lui sera remis une fois la demande validée.
 */
export const FONCTIONS_RESPONSABLE = Object.freeze([
  { value: 'prefet_etudes', label: 'Préfet des études', role: 'prefet_etudes' },
  { value: 'directeur', label: 'Directeur d’école', role: 'directeur' },
  { value: 'promoteur', label: 'Promoteur / gestionnaire du réseau', role: 'prefet_etudes' },
  { value: 'gestionnaire', label: 'Gestionnaire / administrateur', role: 'prefet_etudes' },
]);

export function libelleFonctionResponsable(value) {
  return FONCTIONS_RESPONSABLE.find((f) => f.value === value)?.label || value;
}

export const STATUTS_DEMANDE_OUVERTURE = Object.freeze({
  en_attente: 'En cours d’examen',
  validee: 'Validée',
  refusee: 'Refusée',
});
