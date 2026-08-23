import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES } from '@eduram/shared';

const router = Router();
router.use(authentifier);

router.get(
  '/',
  exigerPermissions(
    PERMISSIONS.PRESENCES_READ,
    PERMISSIONS.PRESENCES_READ_OWN,
    PERMISSIONS.PRESENCES_WRITE
  ),
  async (req, res, next) => {
    try {
      let result;
      if (req.utilisateur.role === ROLES.ELEVE) {
        result = await query(
          `SELECT p.*, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Presence p JOIN dbo.Utilisateur u ON u.Id = p.EleveId
           WHERE p.EleveId = ? ORDER BY p.DatePresence DESC`,
          [req.utilisateur.id]
        );
      } else if (req.utilisateur.role === ROLES.PARENT) {
        result = await query(
          `SELECT p.*, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Presence p
           JOIN dbo.Utilisateur u ON u.Id = p.EleveId
           JOIN dbo.ParentEleve lien ON lien.EleveId = p.EleveId
           WHERE lien.ParentId = ? ORDER BY p.DatePresence DESC`,
          [req.utilisateur.id]
        );
      } else if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        result = await query(
          `SELECT p.*, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Presence p
           JOIN dbo.Utilisateur u ON u.Id = p.EleveId
           JOIN dbo.Classe c ON c.Id = p.ClasseId
           WHERE c.TitulaireId = ? ORDER BY p.DatePresence DESC`,
          [req.utilisateur.id]
        );
      } else {
        result = await query(
          `SELECT p.*, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Presence p
           JOIN dbo.Utilisateur u ON u.Id = p.EleveId
           JOIN dbo.Classe c ON c.Id = p.ClasseId
           WHERE c.EtablissementId = ? ORDER BY p.DatePresence DESC`,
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
  exigerRoles(ROLES.ENSEIGNANT, ROLES.PREFET_ETUDES, ROLES.SECRETAIRE),
  exigerPermissions(PERMISSIONS.PRESENCES_WRITE),
  async (req, res, next) => {
    try {
      const { classeId, datePresence, lignes } = req.body || {};
      if (!classeId || !datePresence || !Array.isArray(lignes)) {
        return res.status(400).json({ message: 'classeId, datePresence et lignes requis.' });
      }

      const created = [];
      for (const ligne of lignes) {
        const inserted = await query(
          `INSERT INTO dbo.Presence (EleveId, ClasseId, DatePresence, Statut, Justificatif, SaisiParId)
           OUTPUT INSERTED.*
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            ligne.eleveId,
            classeId,
            datePresence,
            ligne.statut || 'present',
            ligne.justificatif || '',
            req.utilisateur.id,
          ]
        );
        created.push(inserted.recordset[0]);
      }
      return res.status(201).json(created);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
