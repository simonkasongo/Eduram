import { query } from '../../db/pool.js';
import { ROLES } from '@eduram/shared';

/** Personnel administratif : écrit à tout l'établissement. */
const ROLES_ADMINISTRATION = [
  ROLES.DIRECTEUR,
  ROLES.PREFET_ETUDES,
  ROLES.DIRECTEUR_DISCIPLINE,
  ROLES.SECRETAIRE,
  ROLES.ECONOME,
];

const ROLES_PERSONNEL = [...ROLES_ADMINISTRATION, ROLES.ENSEIGNANT];

const marques = (liste) => liste.map(() => '?').join(',');

/** Classes de l'année en cours où l'enseignant est titulaire ou donne cours. */
const CLASSES_ENSEIGNANT = `
  SELECT cl.Id FROM dbo.Classe cl
  JOIN dbo.AnneeScolaire an ON an.Id = cl.AnneeScolaireId
  WHERE an.Statut = N'en_cours' AND (cl.TitulaireId = ? OR EXISTS (
    SELECT 1 FROM dbo.AttributionCours a
    WHERE a.ClasseId = cl.Id AND a.EnseignantId = ? AND a.AnneeScolaireId = cl.AnneeScolaireId))`;

/** Enseignants (titulaire ou cours) des classes données par une sous-requête. */
const ENSEIGNANTS_DES_CLASSES = (sousRequeteClasses) => `
  u.Role = N'enseignant' AND (
    EXISTS (SELECT 1 FROM dbo.Classe cl WHERE cl.TitulaireId = u.Id AND cl.Id IN (${sousRequeteClasses}))
    OR EXISTS (SELECT 1 FROM dbo.AttributionCours a
               WHERE a.EnseignantId = u.Id AND a.ClasseId IN (${sousRequeteClasses})))`;

/**
 * Condition SQL (sur l'alias `u`) des personnes auxquelles l'utilisateur
 * peut écrire, avec ses paramètres. Toujours limitée à son établissement.
 */
function conditionDestinataires(utilisateur) {
  const base = `u.EtablissementId = ? AND u.Id <> ? AND u.StatutCompte = N'actif'`;
  const params = [utilisateur.etablissementId, utilisateur.id];

  if (ROLES_ADMINISTRATION.includes(utilisateur.role)) {
    return {
      clause: `${base} AND u.Role IN (${marques([...ROLES_PERSONNEL, ROLES.PARENT, ROLES.ELEVE])})`,
      params: [...params, ...ROLES_PERSONNEL, ROLES.PARENT, ROLES.ELEVE],
    };
  }

  if (utilisateur.role === ROLES.ENSEIGNANT) {
    return {
      clause: `${base} AND (
        u.Role IN (${marques(ROLES_PERSONNEL)})
        OR (u.Role = N'eleve' AND EXISTS (
          SELECT 1 FROM dbo.ProfilEleve pe
          WHERE pe.UtilisateurId = u.Id AND pe.ClasseActuelleId IN (${CLASSES_ENSEIGNANT})))
        OR (u.Role = N'parent' AND EXISTS (
          SELECT 1 FROM dbo.ParentEleve lien
          JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = lien.EleveId
          WHERE lien.ParentId = u.Id AND pe.ClasseActuelleId IN (${CLASSES_ENSEIGNANT}))))`,
      params: [
        ...params,
        ...ROLES_PERSONNEL,
        utilisateur.id,
        utilisateur.id,
        utilisateur.id,
        utilisateur.id,
      ],
    };
  }

  if (utilisateur.role === ROLES.PARENT || utilisateur.role === ROLES.ELEVE) {
    const classesFamille =
      utilisateur.role === ROLES.PARENT
        ? `SELECT pe.ClasseActuelleId FROM dbo.ParentEleve lien
           JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = lien.EleveId
           WHERE lien.ParentId = ?`
        : `SELECT pe.ClasseActuelleId FROM dbo.ProfilEleve pe WHERE pe.UtilisateurId = ?`;
    return {
      clause: `${base} AND (
        u.Role IN (${marques(ROLES_ADMINISTRATION.filter((r) => r !== ROLES.ECONOME))})
        OR (${ENSEIGNANTS_DES_CLASSES(classesFamille)}))`,
      params: [
        ...params,
        ...ROLES_ADMINISTRATION.filter((r) => r !== ROLES.ECONOME),
        utilisateur.id,
        utilisateur.id,
      ],
    };
  }

  return null;
}

/** Annuaire des destinataires possibles, trié par rôle puis par nom. */
export async function listerDestinataires(utilisateur) {
  const condition = conditionDestinataires(utilisateur);
  if (!condition) return [];
  const result = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, u.Role
     FROM dbo.Utilisateur u
     WHERE ${condition.clause}
     ORDER BY u.Role, u.Nom, u.Prenom`,
    condition.params
  );
  return result.recordset.map((u) => ({
    id: u.Id,
    nom: [u.Prenom, u.Postnom, u.Nom].filter(Boolean).join(' '),
    role: u.Role,
  }));
}

export async function peutEcrireA(utilisateur, destinataireId) {
  const condition = conditionDestinataires(utilisateur);
  if (!condition || !Number.isInteger(destinataireId)) return false;
  const result = await query(
    `SELECT TOP (1) u.Id FROM dbo.Utilisateur u WHERE u.Id = ? AND ${condition.clause}`,
    [destinataireId, ...condition.params]
  );
  return Boolean(result.recordset[0]);
}
