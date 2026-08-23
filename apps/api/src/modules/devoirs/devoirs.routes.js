import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES } from '@eduram/shared';

const router = Router();
router.use(authentifier);

router.get(
  '/',
  exigerPermissions(PERMISSIONS.DEVOIRS_READ, PERMISSIONS.DEVOIRS_READ_OWN, PERMISSIONS.DEVOIRS_WRITE),
  async (req, res, next) => {
    try {
      let result;
      if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        result = await query(
          `SELECT d.*, c.Nom AS CoursNom, cl.Nom AS ClasseNom
           FROM dbo.Devoir d
           JOIN dbo.AttributionCours a ON a.Id = d.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           WHERE a.EnseignantId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.id]
        );
      } else if (req.utilisateur.role === ROLES.ELEVE) {
        result = await query(
          `SELECT d.*, c.Nom AS CoursNom, cl.Nom AS ClasseNom
           FROM dbo.Devoir d
           JOIN dbo.AttributionCours a ON a.Id = d.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           JOIN dbo.ProfilEleve pe ON pe.ClasseActuelleId = cl.Id
           WHERE pe.UtilisateurId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.id]
        );
      } else if (req.utilisateur.role === ROLES.PARENT) {
        result = await query(
          `SELECT d.*, c.Nom AS CoursNom, cl.Nom AS ClasseNom, pe.UtilisateurId AS EleveId
           FROM dbo.Devoir d
           JOIN dbo.AttributionCours a ON a.Id = d.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           JOIN dbo.ProfilEleve pe ON pe.ClasseActuelleId = cl.Id
           JOIN dbo.ParentEleve lien ON lien.EleveId = pe.UtilisateurId
           WHERE lien.ParentId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.id]
        );
      } else {
        result = await query(
          `SELECT d.*, c.Nom AS CoursNom, cl.Nom AS ClasseNom
           FROM dbo.Devoir d
           JOIN dbo.AttributionCours a ON a.Id = d.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           WHERE cl.EtablissementId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.etablissementId]
        );
      }
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/',
  exigerRoles(ROLES.ENSEIGNANT, ROLES.PREFET_ETUDES),
  exigerPermissions(PERMISSIONS.DEVOIRS_WRITE),
  async (req, res, next) => {
    try {
      const { attributionCoursId, titre, description, type, dateLimite, noteSur } = req.body || {};
      if (!attributionCoursId || !titre || !dateLimite) {
        return res.status(400).json({ message: 'Champs obligatoires manquants.' });
      }
      const inserted = await query(
        `INSERT INTO dbo.Devoir (AttributionCoursId, Titre, Description, Type, DatePublication, DateLimite, NoteSur)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, CONVERT(date, GETDATE()), ?, ?)`,
        [
          attributionCoursId,
          titre,
          description || '',
          type || 'devoir',
          dateLimite,
          noteSur || 20,
        ]
      );
      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
