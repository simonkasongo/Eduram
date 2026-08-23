import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';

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
    const result = await query(
      `SELECT m.*,
        exp.Nom AS ExpediteurNom, exp.Prenom AS ExpediteurPrenom,
        dest.Nom AS DestinataireNom, dest.Prenom AS DestinatairePrenom
       FROM dbo.Message m
       JOIN dbo.Utilisateur exp ON exp.Id = m.ExpediteurId
       LEFT JOIN dbo.Utilisateur dest ON dest.Id = m.DestinataireId
       WHERE m.ExpediteurId = ? OR m.DestinataireId = ? OR m.DestinataireRole = ?
       ORDER BY m.DateEnvoi DESC`,
      [req.utilisateur.id, req.utilisateur.id, req.utilisateur.role]
    );
    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/messages',
  exigerPermissions(PERMISSIONS.COMMUNICATION_WRITE),
  async (req, res, next) => {
    try {
      const { destinataireId, destinataireRole, objet, contenu } = req.body || {};
      if (!objet || !contenu) {
        return res.status(400).json({ message: 'Objet et contenu requis.' });
      }
      const inserted = await query(
        `INSERT INTO dbo.Message (ExpediteurId, DestinataireId, DestinataireRole, Objet, Contenu)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, ?)`,
        [req.utilisateur.id, destinataireId || null, destinataireRole || null, objet, contenu]
      );
      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
