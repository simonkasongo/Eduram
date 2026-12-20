import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';
import { notifierDansApplication } from '../../services/notificationsSortantes.js';
import { listerDestinataires, peutEcrireA } from './destinataires.js';

const router = Router();
router.use(authentifier);

router.get('/annonces', exigerPermissions(PERMISSIONS.COMMUNICATION_READ), async (req, res, next) => {
  try {
    const result = await query(
      `SELECT a.*, u.Nom AS AuteurNom, u.Prenom AS AuteurPrenom
       FROM dbo.Annonce a
       JOIN dbo.Utilisateur u ON u.Id = a.AuteurId
       WHERE a.EtablissementId = ?
         AND (a.RolesCibles LIKE ? OR a.RolesCibles LIKE N'%tous%')
       ORDER BY a.Epinglee DESC, a.DatePublication DESC`,
      [req.utilisateur.etablissementId, `%${req.utilisateur.role}%`]
    );
    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

router.get(
  '/notifications',
  exigerPermissions(PERMISSIONS.COMMUNICATION_READ),
  async (req, res, next) => {
    try {
      const result = await query(
        `SELECT * FROM dbo.Notification WHERE UtilisateurId = ? ORDER BY DateCreation DESC`,
        [req.utilisateur.id]
      );
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/messages', exigerPermissions(PERMISSIONS.COMMUNICATION_READ), async (req, res, next) => {
  try {
    // Messages adressés à un rôle : seulement ceux envoyés depuis la même école.
    const result = await query(
      `SELECT m.*,
        exp.Nom AS ExpediteurNom, exp.Prenom AS ExpediteurPrenom, exp.Role AS ExpediteurRole,
        dest.Nom AS DestinataireNom, dest.Prenom AS DestinatairePrenom, dest.Role AS DestinataireRoleUtilisateur
       FROM dbo.Message m
       JOIN dbo.Utilisateur exp ON exp.Id = m.ExpediteurId
       LEFT JOIN dbo.Utilisateur dest ON dest.Id = m.DestinataireId
       WHERE m.ExpediteurId = ? OR m.DestinataireId = ?
          OR (m.DestinataireRole = ? AND exp.EtablissementId = ?)
       ORDER BY m.DateEnvoi DESC`,
      [req.utilisateur.id, req.utilisateur.id, req.utilisateur.role, req.utilisateur.etablissementId]
    );
    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

/** Compteurs pour la pastille de navigation : notifications et messages non lus. */
router.get(
  '/non-lus',
  exigerPermissions(PERMISSIONS.COMMUNICATION_READ),
  async (req, res, next) => {
    try {
      const r = await query(
        `SELECT
           (SELECT COUNT(*) FROM dbo.Notification WHERE UtilisateurId = ? AND Lu = 0) AS Notifications,
           (SELECT COUNT(*) FROM dbo.Message WHERE DestinataireId = ? AND Lu = 0) AS Messages`,
        [req.utilisateur.id, req.utilisateur.id]
      );
      const ligne = r.recordset[0] || {};
      return res.json({
        notifications: Number(ligne.Notifications || 0),
        messages: Number(ligne.Messages || 0),
      });
    } catch (err) {
      return next(err);
    }
  }
);

function idsValides(liste) {
  if (!Array.isArray(liste)) return null;
  const ids = [...new Set(liste.map(Number))];
  if (ids.length === 0 || ids.length > 500 || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return null;
  }
  return ids;
}

/** Marque des notifications comme lues ; sans `ids`, toutes celles de l'utilisateur. */
router.post(
  '/notifications/lues',
  exigerPermissions(PERMISSIONS.COMMUNICATION_READ),
  async (req, res, next) => {
    try {
      const params = [req.utilisateur.id];
      let filtre = '';
      if (req.body?.ids !== undefined) {
        const ids = idsValides(req.body.ids);
        if (!ids) return res.status(400).json({ message: 'Liste de notifications invalide.' });
        filtre = ` AND Id IN (${ids.map(() => '?').join(',')})`;
        params.push(...ids);
      }
      // Seules les notifications de l'utilisateur sont touchées, quels que soient les ids.
      await query(
        `UPDATE dbo.Notification SET Lu = 1 WHERE UtilisateurId = ? AND Lu = 0${filtre}`,
        params
      );
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  }
);

/** Marque comme lus des messages reçus directement par l'utilisateur. */
router.post(
  '/messages/lus',
  exigerPermissions(PERMISSIONS.COMMUNICATION_READ),
  async (req, res, next) => {
    try {
      const ids = idsValides(req.body?.ids);
      if (!ids) return res.status(400).json({ message: 'Liste de messages invalide.' });
      await query(
        `UPDATE dbo.Message SET Lu = 1
         WHERE DestinataireId = ? AND Lu = 0 AND Id IN (${ids.map(() => '?').join(',')})`,
        [req.utilisateur.id, ...ids]
      );
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  }
);

/** Personnes auxquelles l'utilisateur peut écrire. */
router.get(
  '/destinataires',
  exigerPermissions(PERMISSIONS.COMMUNICATION_WRITE),
  async (req, res, next) => {
    try {
      return res.json(await listerDestinataires(req.utilisateur));
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/messages',
  exigerPermissions(PERMISSIONS.COMMUNICATION_WRITE),
  async (req, res, next) => {
    try {
      const { destinataireId, objet, contenu } = req.body || {};
      const titre = String(objet || '').trim();
      const texte = String(contenu || '').trim();
      if (!titre || !texte) {
        return res.status(400).json({ message: 'L’objet et le message sont obligatoires.' });
      }
      if (titre.length > 200) {
        return res.status(400).json({ message: 'Objet trop long (200 caractères au plus).' });
      }
      if (texte.length > 5000) {
        return res.status(400).json({ message: 'Message trop long (5 000 caractères au plus).' });
      }

      // Un message s'adresse à une personne précise ; les diffusions par rôle
      // passent par les annonces.
      const cible = Number(destinataireId);
      if (!(await peutEcrireA(req.utilisateur, cible))) {
        return res
          .status(403)
          .json({ message: 'Vous ne pouvez pas écrire à ce destinataire.' });
      }

      const inserted = await query(
        `INSERT INTO dbo.Message (ExpediteurId, DestinataireId, Objet, Contenu)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?)`,
        [req.utilisateur.id, cible, titre, texte]
      );

      const expediteur = [req.utilisateur.prenom, req.utilisateur.nom].filter(Boolean).join(' ');
      await notifierDansApplication({
        utilisateurId: cible,
        type: 'message',
        contenu: `Nouveau message${expediteur ? ` de ${expediteur}` : ''} : ${titre}`,
        lienAction: '/communication',
      }).catch(() => null);

      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
