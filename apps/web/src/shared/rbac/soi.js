/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src - ne pas modifier ici.
 */
/**
 * Suivi des observations et interventions.
 *
 * Le principe repris de Mozaïk-Portail : au lieu d'un champ libre, le personnel
 * choisit un descripteur dans une banque graduée. La saisie devient comparable
 * d'un enseignant à l'autre, donc exploitable en tableau de bord et par les
 * protocoles d'alerte.
 */

export const CATEGORIES_SOI = Object.freeze({
  POSITIF: 'positif',
  A_SURVEILLER: 'a_surveiller',
  A_MODIFIER: 'a_modifier',
  GRAVE: 'grave',
});

export const LIBELLES_CATEGORIES_SOI = Object.freeze({
  [CATEGORIES_SOI.POSITIF]: 'Comportement positif',
  [CATEGORIES_SOI.A_SURVEILLER]: 'À surveiller',
  [CATEGORIES_SOI.A_MODIFIER]: 'À modifier',
  [CATEGORIES_SOI.GRAVE]: 'Comportement grave',
});

/** Gravité associée à chaque catégorie : 1 = positif, 4 = grave. */
export const GRAVITE_CATEGORIE = Object.freeze({
  [CATEGORIES_SOI.POSITIF]: 1,
  [CATEGORIES_SOI.A_SURVEILLER]: 2,
  [CATEGORIES_SOI.A_MODIFIER]: 3,
  [CATEGORIES_SOI.GRAVE]: 4,
});

/**
 * Banque commune livrée avec la plateforme, adaptée au contexte scolaire
 * congolais. Une école peut y ajouter ses propres descripteurs.
 */
export const DESCRIPTEURS_SOI = Object.freeze([
  { categorie: CATEGORIES_SOI.POSITIF, libelle: 'Participation remarquable en classe' },
  { categorie: CATEGORIES_SOI.POSITIF, libelle: 'Travail remis complet et soigné' },
  { categorie: CATEGORIES_SOI.POSITIF, libelle: 'Entraide envers un camarade' },
  { categorie: CATEGORIES_SOI.POSITIF, libelle: 'Progrès net dans une branche' },
  { categorie: CATEGORIES_SOI.POSITIF, libelle: 'Tenue et ponctualité exemplaires' },

  { categorie: CATEGORIES_SOI.A_SURVEILLER, libelle: 'Retard répété au premier cours' },
  { categorie: CATEGORIES_SOI.A_SURVEILLER, libelle: 'Matériel scolaire incomplet' },
  { categorie: CATEGORIES_SOI.A_SURVEILLER, libelle: 'Baisse d’attention en classe' },
  { categorie: CATEGORIES_SOI.A_SURVEILLER, libelle: 'Devoir non remis' },
  { categorie: CATEGORIES_SOI.A_SURVEILLER, libelle: 'Absence non justifiée' },

  { categorie: CATEGORIES_SOI.A_MODIFIER, libelle: 'Bavardage perturbant le cours' },
  { categorie: CATEGORIES_SOI.A_MODIFIER, libelle: 'Tenue non conforme au règlement' },
  { categorie: CATEGORIES_SOI.A_MODIFIER, libelle: 'Refus d’exécuter une consigne' },
  { categorie: CATEGORIES_SOI.A_MODIFIER, libelle: 'Insolence envers un membre du personnel' },
  { categorie: CATEGORIES_SOI.A_MODIFIER, libelle: 'Sortie de classe sans autorisation' },
  { categorie: CATEGORIES_SOI.A_MODIFIER, libelle: 'Dégradation légère du matériel' },

  { categorie: CATEGORIES_SOI.GRAVE, libelle: 'Tricherie lors d’une évaluation' },
  { categorie: CATEGORIES_SOI.GRAVE, libelle: 'Violence physique envers un élève' },
  { categorie: CATEGORIES_SOI.GRAVE, libelle: 'Harcèlement ou intimidation' },
  { categorie: CATEGORIES_SOI.GRAVE, libelle: 'Vol ou détérioration volontaire' },
  { categorie: CATEGORIES_SOI.GRAVE, libelle: 'Falsification de document scolaire' },
  { categorie: CATEGORIES_SOI.GRAVE, libelle: 'Absence prolongée sans nouvelles' },
]);

export const TYPES_INTERVENTION = Object.freeze([
  { cle: 'rappel_regle', libelle: 'Rappel du règlement' },
  { cle: 'entretien_eleve', libelle: 'Entretien avec l’élève' },
  { cle: 'appel_tuteur', libelle: 'Appel au tuteur' },
  { cle: 'convocation_tuteur', libelle: 'Convocation du tuteur' },
  { cle: 'travail_supplementaire', libelle: 'Travail supplémentaire' },
  { cle: 'retenue', libelle: 'Retenue' },
  { cle: 'exclusion_temporaire', libelle: 'Exclusion temporaire' },
  { cle: 'conseil_discipline', libelle: 'Conseil de discipline' },
  { cle: 'accompagnement', libelle: 'Accompagnement pédagogique' },
  { cle: 'felicitations', libelle: 'Félicitations officielles' },
]);

export const RESULTATS_INTERVENTION = Object.freeze([
  { cle: 'en_cours', libelle: 'En cours' },
  { cle: 'resolu', libelle: 'Résolu' },
  { cle: 'recidive', libelle: 'Récidive' },
  { cle: 'sans_suite', libelle: 'Sans suite' },
]);

/** Protocoles proposés à la création d'un établissement. */
export const PROTOCOLES_PAR_DEFAUT = Object.freeze([
  {
    nom: 'Trois devoirs non remis',
    categorieDeclencheur: CATEGORIES_SOI.A_SURVEILLER,
    graviteMinimale: 2,
    seuilOccurrences: 3,
    fenetreJours: 30,
    rolesNotifies: 'prefet_etudes,directeur_discipline',
    notifierTuteur: true,
  },
  {
    nom: 'Comportement à modifier récurrent',
    categorieDeclencheur: CATEGORIES_SOI.A_MODIFIER,
    graviteMinimale: 3,
    seuilOccurrences: 3,
    fenetreJours: 21,
    rolesNotifies: 'directeur_discipline,prefet_etudes',
    notifierTuteur: true,
  },
  {
    nom: 'Fait grave signalé',
    categorieDeclencheur: CATEGORIES_SOI.GRAVE,
    graviteMinimale: 4,
    seuilOccurrences: 1,
    fenetreJours: 1,
    rolesNotifies: 'directeur,directeur_discipline,prefet_etudes',
    notifierTuteur: true,
  },
]);

export function libelleCategorieSoi(categorie) {
  return LIBELLES_CATEGORIES_SOI[categorie] || categorie;
}

export function libelleTypeIntervention(cle) {
  return TYPES_INTERVENTION.find((t) => t.cle === cle)?.libelle || cle;
}
