import { useMemo } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useModules } from '../../../app/providers/ModulesProvider';
import {
  accessibleSansEnfant,
  presencesDansAgenda,
  useEnfant,
} from '../../../app/providers/EnfantProvider';
import { ACCES_ROUTES, roleAAuMoinsUne } from '../../rbac';
import {
  IconTableauBord,
  IconAgenda,
  IconCommunication,
  IconNotes,
  IconBulletin,
  IconCoursDevoirs,
  IconRessources,
  IconPresence,
  IconAbsence,
  IconDiscipline,
  IconParent,
  IconPaiement,
  IconReinscription,
  IconEnseignants,
  IconEleves,
  IconModules,
  IconEcole,
} from '../icons/Icons';

/**
 * Navigation de l'espace connecté, regroupée par domaine. Un lien n'apparaît
 * que si le rôle a la permission et si l'établissement a laissé le module
 * actif ; un groupe vide disparaît.
 */
export const GROUPES_NAVIGATION = [
  {
    id: 'general',
    titre: null,
    liens: [
      { to: '/tableau-de-bord', label: 'Tableau de bord', Icon: IconTableauBord },
      { to: '/agenda', label: 'Agenda', Icon: IconAgenda },
      { to: '/communication', label: 'Communication', Icon: IconCommunication },
    ],
  },
  {
    id: 'pedagogie',
    titre: 'Pédagogie',
    liens: [
      { to: '/notes', label: 'Notes', Icon: IconNotes },
      { to: '/bulletins', label: 'Bulletins', Icon: IconBulletin },
      { to: '/devoirs', label: 'Devoirs', Icon: IconCoursDevoirs },
      { to: '/ressources', label: 'Ressources', Icon: IconRessources },
    ],
  },
  {
    id: 'vie-scolaire',
    titre: 'Vie scolaire',
    liens: [
      { to: '/presences', label: 'Présences', Icon: IconPresence },
      { to: '/absences', label: 'Justificatifs', Icon: IconAbsence },
      { to: '/discipline', label: 'Discipline', Icon: IconDiscipline },
    ],
  },
  {
    id: 'famille',
    titre: 'Familles et finances',
    liens: [
      { to: '/mes-enfants', label: 'Mes enfants', Icon: IconParent },
      { to: '/finances', label: 'État des comptes', Icon: IconPaiement },
      { to: '/reinscription', label: 'Réinscription', Icon: IconReinscription },
    ],
  },
  {
    id: 'administration',
    titre: 'Administration',
    liens: [
      { to: '/enseignants', label: 'Enseignants', Icon: IconEnseignants },
      { to: '/administration/comptes', label: 'Utilisateurs', Icon: IconEleves },
      { to: '/administration/modules', label: 'Paramètres', Icon: IconModules },
      { to: '/administration/demandes', label: 'Demandes d’ouverture', Icon: IconEcole },
    ],
  },
];

/** Groupes de navigation filtrés pour l'utilisateur connecté. */
export function useNavigationAutorisee() {
  const { utilisateur } = useAuth();
  const { routeActive } = useModules();
  const { estParent, enfant, enfants } = useEnfant();
  const role = utilisateur?.role;

  return useMemo(() => {
    if (!role) return [];
    return GROUPES_NAVIGATION.map((groupe) => ({
      ...groupe,
      liens: groupe.liens.filter((lien) => {
        if (estParent && !enfant && !accessibleSansEnfant(lien.to, enfants)) return false;
        if (lien.to === '/presences' && presencesDansAgenda(role, routeActive)) return false;
        const permissions = ACCES_ROUTES[lien.to];
        const autorise = !permissions || roleAAuMoinsUne(role, permissions);
        return autorise && routeActive(lien.to);
      }),
    })).filter((groupe) => groupe.liens.length > 0);
  }, [role, routeActive, estParent, enfant, enfants]);
}

/** Rubrique et libellé de la page courante, pour le fil d'Ariane. */
export function reperePourChemin(chemin) {
  for (const groupe of GROUPES_NAVIGATION) {
    const lien = groupe.liens.find((l) => chemin === l.to || chemin.startsWith(`${l.to}/`));
    if (lien) return { rubrique: groupe.titre, libelle: lien.label };
  }
  if (chemin === '/mon-compte') return { rubrique: null, libelle: 'Mon compte' };
  return { rubrique: null, libelle: '' };
}

/** Libellé de la page courante, pour le titre de la barre supérieure. */
export function libellePourChemin(chemin) {
  return reperePourChemin(chemin).libelle;
}
