/*
 * Fichier généré par `npm run sync:rbac`.
 * Source : packages/shared/src — ne pas modifier ici.
 */
import { PERMISSIONS } from './permissions';

/**
 * Catalogue des modules activables par établissement.
 *
 * Chaque école choisit ceux qu'elle rend disponibles : la navigation et les
 * routes protégées croisent ce catalogue avec la table ConfigurationModule.
 * Un module `verrouille` ne peut pas être désactivé, sans quoi la plateforme
 * n'aurait plus de socle utilisable.
 */
export const MODULES = Object.freeze({
  TABLEAU_DE_BORD: 'tableau_de_bord',
  NOTES: 'notes',
  BULLETINS: 'bulletins',
  DEVOIRS: 'devoirs',
  AGENDA: 'agenda',
  RESSOURCES: 'ressources',
  PRESENCES: 'presences',
  ABSENCES: 'absences',
  DISCIPLINE: 'discipline',
  COMMUNICATION: 'communication',
  FINANCES: 'finances',
  REINSCRIPTION: 'reinscription',
  ENSEIGNANTS: 'enseignants',
  COMPTES: 'comptes',
});

/**
 * Définition ordonnée des modules. `route` sert à masquer la tuile et le lien
 * de navigation ; `actifParDefaut` s'applique aux écoles qui n'ont rien
 * configuré.
 */
export const CATALOGUE_MODULES = Object.freeze([
  {
    cle: MODULES.TABLEAU_DE_BORD,
    libelle: 'Tableau de bord',
    description: 'Vue d’accueil par rôle avec les tuiles actives.',
    route: '/tableau-de-bord',
    permissions: [PERMISSIONS.DASHBOARD_VIEW],
    actifParDefaut: true,
    verrouille: true,
  },
  {
    cle: MODULES.NOTES,
    libelle: 'Notes',
    description: 'Saisie des cotes et consultation des résultats par branche.',
    route: '/notes',
    permissions: [
      PERMISSIONS.NOTES_READ,
      PERMISSIONS.NOTES_READ_OWN,
      PERMISSIONS.NOTES_WRITE,
    ],
    actifParDefaut: true,
    verrouille: true,
  },
  {
    cle: MODULES.BULLETINS,
    libelle: 'Bulletins',
    description: 'Génération, archivage et téléchargement des bulletins EPST.',
    route: '/bulletins',
    permissions: [
      PERMISSIONS.BULLETINS_READ,
      PERMISSIONS.BULLETINS_READ_OWN,
      PERMISSIONS.BULLETINS_GENERER,
    ],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.DEVOIRS,
    libelle: 'Cours et devoirs',
    description: 'Devoirs, travaux et remises des élèves.',
    route: '/devoirs',
    permissions: [
      PERMISSIONS.DEVOIRS_READ,
      PERMISSIONS.DEVOIRS_READ_OWN,
      PERMISSIONS.DEVOIRS_WRITE,
    ],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.AGENDA,
    libelle: 'Agenda',
    description: 'Horaire hebdomadaire avec devoirs et évaluations positionnés.',
    route: '/agenda',
    permissions: [
      PERMISSIONS.AGENDA_READ,
      PERMISSIONS.AGENDA_READ_OWN,
      PERMISSIONS.AGENDA_WRITE,
    ],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.RESSOURCES,
    libelle: 'Ressources',
    description: 'Documents et liens partagés par l’école et les enseignants.',
    route: '/ressources',
    permissions: [PERMISSIONS.RESSOURCES_READ, PERMISSIONS.RESSOURCES_WRITE],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.PRESENCES,
    libelle: 'Présences',
    description: 'Appel quotidien et relevé d’assiduité.',
    route: '/presences',
    permissions: [
      PERMISSIONS.PRESENCES_READ,
      PERMISSIONS.PRESENCES_READ_OWN,
      PERMISSIONS.PRESENCES_WRITE,
    ],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.ABSENCES,
    libelle: 'Justification d’absence',
    description: 'Le tuteur annonce ou justifie une absence, l’école valide.',
    route: '/absences',
    permissions: [PERMISSIONS.ABSENCES_JUSTIFIER, PERMISSIONS.ABSENCES_VALIDER],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.DISCIPLINE,
    libelle: 'Discipline et suivi',
    description: 'Observations, interventions et protocoles d’alerte.',
    route: '/discipline',
    permissions: [
      PERMISSIONS.SOI_READ,
      PERMISSIONS.SOI_READ_OWN,
      PERMISSIONS.SOI_WRITE,
      PERMISSIONS.SOI_MANAGE,
    ],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.COMMUNICATION,
    libelle: 'Communication',
    description: 'Annonces, messages et notifications sortantes.',
    route: '/communication',
    permissions: [PERMISSIONS.COMMUNICATION_READ, PERMISSIONS.COMMUNICATION_WRITE],
    actifParDefaut: true,
    verrouille: true,
  },
  {
    cle: MODULES.FINANCES,
    libelle: 'État de compte',
    description: 'Frais scolaires, encaissements Mobile Money et reçus.',
    route: '/finances',
    permissions: [
      PERMISSIONS.FINANCES_READ,
      PERMISSIONS.FINANCES_READ_OWN,
      PERMISSIONS.FINANCES_PAY,
      PERMISSIONS.FINANCES_MANAGE,
    ],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.REINSCRIPTION,
    libelle: 'Réinscription en ligne',
    description: 'Campagne annuelle de réinscription confirmée par le tuteur.',
    route: '/reinscription',
    permissions: [PERMISSIONS.REINSCRIPTION_SUBMIT, PERMISSIONS.REINSCRIPTION_MANAGE],
    actifParDefaut: false,
    verrouille: false,
  },
  {
    cle: MODULES.ENSEIGNANTS,
    libelle: 'Enseignants',
    description: 'Fiches du personnel enseignant et attributions de cours.',
    route: '/enseignants',
    permissions: [PERMISSIONS.ENSEIGNANTS_READ, PERMISSIONS.ENSEIGNANTS_WRITE],
    actifParDefaut: true,
    verrouille: false,
  },
  {
    cle: MODULES.COMPTES,
    libelle: 'Comptes',
    description: 'Création des accès élèves, parents, enseignants et personnel.',
    route: '/administration/comptes',
    permissions: [
      PERMISSIONS.USERS_MANAGE,
      PERMISSIONS.ELEVES_WRITE,
      PERMISSIONS.ENSEIGNANTS_WRITE,
    ],
    actifParDefaut: true,
    verrouille: true,
  },
]);

const PAR_CLE = Object.freeze(
  CATALOGUE_MODULES.reduce((acc, mod) => {
    acc[mod.cle] = mod;
    return acc;
  }, {})
);

const PAR_ROUTE = Object.freeze(
  CATALOGUE_MODULES.reduce((acc, mod) => {
    acc[mod.route] = mod;
    return acc;
  }, {})
);

export function moduleParCle(cle) {
  return PAR_CLE[cle] ?? null;
}

export function moduleParRoute(route) {
  return PAR_ROUTE[route] ?? null;
}

/** Configuration complète par défaut, utilisée à la création d'une école. */
export function configurationParDefaut() {
  return CATALOGUE_MODULES.map((mod, index) => ({
    cle: mod.cle,
    actif: mod.actifParDefaut,
    ordre: index,
  }));
}

/**
 * Fusionne le catalogue avec les lignes enregistrées en base.
 * `lignes` : [{ cleModule, actif, ordre }]
 */
export function fusionnerConfiguration(lignes = []) {
  const parCle = new Map(
    lignes.map((l) => [l.cleModule ?? l.cle, l])
  );
  return CATALOGUE_MODULES.map((mod, index) => {
    const ligne = parCle.get(mod.cle);
    const actif = mod.verrouille
      ? true
      : ligne
        ? Boolean(ligne.actif)
        : mod.actifParDefaut;
    return {
      ...mod,
      actif,
      ordre: ligne?.ordre ?? index,
    };
  }).sort((a, b) => a.ordre - b.ordre);
}

/** Une route est-elle ouverte pour cette configuration d'établissement ? */
export function routeModuleActive(route, configuration) {
  const mod = moduleParRoute(route);
  if (!mod) return true;
  const entree = (configuration || []).find((c) => c.cle === mod.cle);
  if (!entree) return mod.actifParDefaut;
  return Boolean(entree.actif);
}
