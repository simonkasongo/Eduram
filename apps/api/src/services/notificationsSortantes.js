import { query } from '../db/pool.js';
import {
  CANAUX,
  composerMessage,
  normaliserTelephoneRdc,
  ROLES,
} from '@eduram/shared';

/**
 * File d'envoi des notifications sortantes.
 *
 * Rien n'est envoyé en direct : tout est écrit dans `MessageSortant` puis vidé
 * par lots. Sur une liaison instable, une coupure ne fait que retarder l'envoi
 * au lieu de perdre le message, et l'école garde une trace de ce qui est parti.
 */

/** Notification interne à la plateforme (cloche dans l'application). */
export async function notifierDansApplication({
  utilisateurId,
  type,
  contenu,
  lienAction = null,
}) {
  if (!utilisateurId) return null;
  const result = await query(
    `INSERT INTO dbo.Notification (UtilisateurId, Type, Contenu, LienAction, Canal)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, N'application')`,
    [utilisateurId, type, String(contenu).slice(0, 500), lienAction]
  );
  return result.recordset[0]?.Id ?? null;
}

/**
 * Ajoute un message à la file sortante.
 * `destinataire` est un numéro au format international ou une adresse e-mail.
 */
export async function mettreEnFile({
  etablissementId = null,
  utilisateurId = null,
  destinataire,
  canal = CANAUX.SMS,
  gabarit,
  contexte = {},
}) {
  const cible =
    canal === CANAUX.EMAIL ? String(destinataire || '').trim() : normaliserTelephoneRdc(destinataire);

  if (!cible) return null;

  const contenu = composerMessage(gabarit, contexte, canal);
  if (!contenu) return null;

  const result = await query(
    `INSERT INTO dbo.MessageSortant
       (EtablissementId, UtilisateurId, Destinataire, Canal, Gabarit, Contenu)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?)`,
    [etablissementId, utilisateurId, cible, canal, gabarit, contenu]
  );
  return result.recordset[0]?.Id ?? null;
}

/**
 * Prévient les tuteurs d'un élève : d'abord les comptes parents rattachés,
 * sinon le numéro de tuteur inscrit sur la fiche de l'élève.
 */
export async function notifierTuteursEleve(eleveId, gabarit, contexte = {}) {
  const parents = await query(
    `SELECT u.Id, u.Telephone, u.Email, u.CanalPrefere, u.EtablissementId
     FROM dbo.ParentEleve lien
     JOIN dbo.Utilisateur u ON u.Id = lien.ParentId
     WHERE lien.EleveId = ? AND u.StatutCompte = N'actif'`,
    [eleveId]
  );

  const envois = [];

  for (const parent of parents.recordset) {
    const canal = parent.CanalPrefere || CANAUX.SMS;
    const destinataire = canal === CANAUX.EMAIL ? parent.Email : parent.Telephone;
    envois.push(
      mettreEnFile({
        etablissementId: parent.EtablissementId,
        utilisateurId: parent.Id,
        destinataire,
        canal,
        gabarit,
        contexte,
      })
    );
    envois.push(
      notifierDansApplication({
        utilisateurId: parent.Id,
        type: gabarit,
        contenu: composerMessage(gabarit, contexte, CANAUX.WHATSAPP),
        lienAction: contexte.lienAction ?? null,
      })
    );
  }

  if (parents.recordset.length === 0) {
    const fiche = await query(
      `SELECT pe.TuteurTelephone, pe.TuteurEmail, u.EtablissementId
       FROM dbo.ProfilEleve pe
       JOIN dbo.Utilisateur u ON u.Id = pe.UtilisateurId
       WHERE pe.UtilisateurId = ?`,
      [eleveId]
    );
    const row = fiche.recordset[0];
    if (row?.TuteurTelephone) {
      envois.push(
        mettreEnFile({
          etablissementId: row.EtablissementId,
          destinataire: row.TuteurTelephone,
          canal: CANAUX.SMS,
          gabarit,
          contexte,
        })
      );
    }
  }

  const resultats = await Promise.all(envois);
  return resultats.filter(Boolean).length;
}

/** Prévient tous les membres du personnel portant l'un des rôles listés. */
export async function notifierRoles(etablissementId, roles, gabarit, contexte = {}) {
  const listeRoles = (Array.isArray(roles) ? roles : String(roles || '').split(','))
    .map((r) => String(r).trim())
    .filter(Boolean);

  if (listeRoles.length === 0) return 0;

  const placeholders = listeRoles.map(() => '?').join(', ');
  const destinataires = await query(
    `SELECT Id, Telephone, Email, CanalPrefere
     FROM dbo.Utilisateur
     WHERE EtablissementId = ? AND StatutCompte = N'actif' AND Role IN (${placeholders})`,
    [etablissementId, ...listeRoles]
  );

  const envois = destinataires.recordset.map((membre) =>
    notifierDansApplication({
      utilisateurId: membre.Id,
      type: gabarit,
      contenu: composerMessage(gabarit, contexte, CANAUX.WHATSAPP),
      lienAction: contexte.lienAction ?? null,
    })
  );

  await Promise.all(envois);
  return destinataires.recordset.length;
}

/**
 * Vide la file par lots.
 *
 * Aucune passerelle SMS n'est encore contractualisée : l'envoi est simulé et
 * l'appel réseau est isolé ici pour n'avoir qu'un seul point à brancher le jour
 * où l'opérateur est choisi.
 */
export async function traiterFile({ limite = 50 } = {}) {
  const enAttente = await query(
    `SELECT TOP (?) * FROM dbo.MessageSortant
     WHERE Statut = N'en_file' AND Tentatives < 3
     ORDER BY DateCreation`,
    [limite]
  );

  let envoyes = 0;
  let echecs = 0;

  for (const message of enAttente.recordset) {
    try {
      const reference = await transmettre(message);
      await query(
        `UPDATE dbo.MessageSortant
         SET Statut = N'envoye', DateEnvoi = SYSUTCDATETIME(),
             Tentatives = Tentatives + 1, ReferenceExterne = ?
         WHERE Id = ?`,
        [reference, message.Id]
      );
      envoyes += 1;
    } catch (err) {
      const tentatives = Number(message.Tentatives || 0) + 1;
      await query(
        `UPDATE dbo.MessageSortant
         SET Statut = ?, Tentatives = ?, DerniereErreur = ?
         WHERE Id = ?`,
        [tentatives >= 3 ? 'abandonne' : 'en_file', tentatives, String(err.message).slice(0, 300), message.Id]
      );
      echecs += 1;
    }
  }

  return { traites: enAttente.recordset.length, envoyes, echecs };
}

/** Point d'intégration unique de la passerelle d'envoi. */
async function transmettre(message) {
  return `simule-${message.Canal}-${message.Id}`;
}

export const ROLES_ENCADREMENT = Object.freeze([
  ROLES.DIRECTEUR,
  ROLES.PREFET_ETUDES,
  ROLES.DIRECTEUR_DISCIPLINE,
]);
