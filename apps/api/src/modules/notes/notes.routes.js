import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES, ROLES_SAISIE_NOTES } from '@eduram/shared';

const router = Router();
router.use(authentifier);

async function elevesVisibles(utilisateur) {
  if (utilisateur.role === ROLES.ELEVE) return [utilisateur.id];
  if (utilisateur.role === ROLES.PARENT) {
    const liens = await query(`SELECT EleveId FROM dbo.ParentEleve WHERE ParentId = ?`, [
      utilisateur.id,
    ]);
    return liens.recordset.map((r) => r.EleveId);
  }
  return null;
}

router.get(
  '/',
  exigerPermissions(PERMISSIONS.NOTES_READ, PERMISSIONS.NOTES_READ_OWN, PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      const eleves = await elevesVisibles(req.utilisateur);
      let result;

      if (eleves) {
        if (eleves.length === 0) return res.json([]);
        const placeholders = eleves.map(() => '?').join(',');
        result = await query(
          `SELECT e.*, c.Nom AS CoursNom, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Evaluation e
           JOIN dbo.AttributionCours a ON a.Id = e.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Utilisateur u ON u.Id = e.EleveId
           WHERE e.EleveId IN (${placeholders}) AND e.Publie = 1
           ORDER BY e.DateEvaluation DESC`,
          eleves
        );
      } else if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        result = await query(
          `SELECT e.*, c.Nom AS CoursNom, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Evaluation e
           JOIN dbo.AttributionCours a ON a.Id = e.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Utilisateur u ON u.Id = e.EleveId
           WHERE a.EnseignantId = ?
           ORDER BY e.DateEvaluation DESC`,
          [req.utilisateur.id]
        );
      } else {
        result = await query(
          `SELECT e.*, c.Nom AS CoursNom, u.Nom AS EleveNom, u.Prenom AS ElevePrenom
           FROM dbo.Evaluation e
           JOIN dbo.AttributionCours a ON a.Id = e.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Utilisateur u ON u.Id = e.EleveId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           WHERE cl.EtablissementId = ?
           ORDER BY e.DateEvaluation DESC`,
          [req.utilisateur.etablissementId]
        );
      }

      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

/** Liste des élèves (pour bulletins / sélection). */
router.get(
  '/eleves',
  exigerPermissions(PERMISSIONS.NOTES_READ, PERMISSIONS.NOTES_READ_OWN, PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      const elevesVis = await elevesVisibles(req.utilisateur);
      let result;
      if (elevesVis) {
        if (elevesVis.length === 0) return res.json([]);
        const placeholders = elevesVis.map(() => '?').join(',');
        result = await query(
          `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.OptionScolaire,
                  c.Nom AS ClasseNom, c.Niveau
           FROM dbo.Utilisateur u
           JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
           LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
           WHERE u.Id IN (${placeholders})
           ORDER BY u.Nom, u.Prenom`,
          elevesVis
        );
      } else {
        result = await query(
          `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.OptionScolaire,
                  c.Nom AS ClasseNom, c.Niveau
           FROM dbo.Utilisateur u
           JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
           LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
           WHERE u.EtablissementId = ? AND u.Role = N'eleve'
           ORDER BY u.Nom, u.Prenom`,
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
  exigerRoles(...ROLES_SAISIE_NOTES),
  exigerPermissions(PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      const {
        eleveId,
        attributionCoursId,
        periodeId,
        type,
        intitule,
        pointsObtenus,
        pointsMax,
        dateEvaluation,
        publie,
      } = req.body || {};

      if (!eleveId || !attributionCoursId || !periodeId || !intitule) {
        return res.status(400).json({ message: 'Champs obligatoires manquants.' });
      }

      const inserted = await query(
        `INSERT INTO dbo.Evaluation
          (EleveId, AttributionCoursId, PeriodeId, Type, Intitule, PointsObtenus, PointsMax, DateEvaluation, Publie, SaisiParId)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          eleveId,
          attributionCoursId,
          periodeId,
          type || 'interrogation',
          intitule,
          pointsObtenus,
          pointsMax,
          dateEvaluation || new Date().toISOString().slice(0, 10),
          publie === false || publie === 0 ? 0 : 1,
          req.utilisateur.id,
        ]
      );

      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
