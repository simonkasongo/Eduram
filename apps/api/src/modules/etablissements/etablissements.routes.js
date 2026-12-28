import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES } from '@eduram/shared';
import { indicateursTableauDeBord } from './tableauDeBord.js';

const router = Router();
router.use(authentifier);

router.get('/courant', exigerPermissions(PERMISSIONS.DASHBOARD_VIEW), async (req, res, next) => {
  try {
    if (req.utilisateur.role === ROLES.SUPER_ADMIN) {
      const all = await query(`SELECT * FROM dbo.Etablissement ORDER BY Nom`);
      return res.json({ etablissements: all.recordset });
    }

    const etab = await query(`SELECT TOP 1 * FROM dbo.Etablissement WHERE Id = ?`, [
      req.utilisateur.etablissementId,
    ]);
    const annee = await query(
      `SELECT TOP 1 * FROM dbo.AnneeScolaire WHERE EtablissementId = ? AND Statut = N'en_cours'`,
      [req.utilisateur.etablissementId]
    );
    const stats = await query(
      `SELECT
        (SELECT COUNT(*) FROM dbo.Classe WHERE EtablissementId = ?) AS NbClasses,
        (SELECT COUNT(*) FROM dbo.Utilisateur WHERE EtablissementId = ? AND Role = N'eleve') AS NbEleves,
        (SELECT COUNT(*) FROM dbo.Utilisateur WHERE EtablissementId = ? AND Role = N'enseignant') AS NbEnseignants`,
      [
        req.utilisateur.etablissementId,
        req.utilisateur.etablissementId,
        req.utilisateur.etablissementId,
      ]
    );

    return res.json({
      etablissement: etab.recordset[0] || null,
      anneeScolaire: annee.recordset[0] || null,
      stats: stats.recordset[0],
    });
  } catch (err) {
    return next(err);
  }
});

/** Indicateurs « à faire » du tableau de bord, selon le rôle. */
router.get(
  '/tableau-de-bord',
  exigerPermissions(PERMISSIONS.DASHBOARD_VIEW),
  async (req, res, next) => {
    try {
      if (req.utilisateur.role === ROLES.SUPER_ADMIN) return res.json({ indicateurs: [] });
      return res.json({
        indicateurs: await indicateursTableauDeBord(req.utilisateur, {
          eleveId: Number(req.query.eleveId) || null,
        }),
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/classes',
  exigerPermissions(PERMISSIONS.CLASSES_READ, PERMISSIONS.ELEVES_READ, PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      const result = await query(
        `SELECT c.*, u.Nom AS TitulaireNom, u.Prenom AS TitulairePrenom
         FROM dbo.Classe c
         LEFT JOIN dbo.Utilisateur u ON u.Id = c.TitulaireId
         WHERE c.EtablissementId = ?
         ORDER BY c.Nom`,
        [req.utilisateur.etablissementId]
      );
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
