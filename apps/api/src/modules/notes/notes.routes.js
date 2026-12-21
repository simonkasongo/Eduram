import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES, ROLES_SAISIE_NOTES } from '@eduram/shared';
import { ajouterSemestres } from '../../services/semestres.js';
import { contexteSaisie, ErreurSaisie, insererNote, preparerNotes } from './saisieNotes.js';
import { classesAutorisees } from '../presences/saisiePresences.js';

const router = Router();
router.use(authentifier);

/* Colonnes d'une évaluation, avec de quoi la filtrer côté écran : classe,
   année scolaire et période (type et numéro). */
const COLONNES_EVALUATION = `e.*, c.Nom AS CoursNom, u.Nom AS EleveNom, u.Prenom AS ElevePrenom,
       cl.Nom AS ClasseNom, a.AnneeScolaireId, an.Libelle AS AnneeLibelle,
       p.Type AS PeriodeType, p.Numero AS PeriodeNumero`;
const JOINTURES_EVALUATION = `JOIN dbo.AttributionCours a ON a.Id = e.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Utilisateur u ON u.Id = e.EleveId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           LEFT JOIN dbo.AnneeScolaire an ON an.Id = a.AnneeScolaireId
           LEFT JOIN dbo.Periode p ON p.Id = e.PeriodeId`;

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
          `SELECT ${COLONNES_EVALUATION}
           FROM dbo.Evaluation e
           ${JOINTURES_EVALUATION}
           WHERE e.EleveId IN (${placeholders}) AND e.Publie = 1
           ORDER BY e.DateEvaluation DESC`,
          eleves
        );
      } else if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        result = await query(
          `SELECT ${COLONNES_EVALUATION}
           FROM dbo.Evaluation e
           ${JOINTURES_EVALUATION}
           WHERE a.EnseignantId = ?
           ORDER BY e.DateEvaluation DESC`,
          [req.utilisateur.id]
        );
      } else {
        result = await query(
          `SELECT ${COLONNES_EVALUATION}
           FROM dbo.Evaluation e
           ${JOINTURES_EVALUATION}
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           WHERE cl.EtablissementId = ?
           ORDER BY e.DateEvaluation DESC`,
          [req.utilisateur.etablissementId]
        );
      }

      return res.json(await ajouterSemestres(result.recordset));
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
      } else if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        // Seulement les élèves des classes où l'enseignant est titulaire ou donne cours.
        const classes = await classesAutorisees(req.utilisateur);
        if (classes.length === 0) return res.json([]);
        result = await query(
          `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.OptionScolaire,
                  c.Nom AS ClasseNom, c.Niveau
           FROM dbo.Utilisateur u
           JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
           JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
           WHERE u.EtablissementId = ? AND u.Role = N'eleve'
             AND pe.ClasseActuelleId IN (${classes.map(() => '?').join(',')})
           ORDER BY c.Niveau, c.Nom, u.Nom, u.Prenom`,
          [req.utilisateur.etablissementId, ...classes.map((c) => c.Id)]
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

/** Cours, périodes et élèves que l'utilisateur peut coter. */
router.get(
  '/saisie',
  exigerRoles(...ROLES_SAISIE_NOTES),
  exigerPermissions(PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      return res.json(await contexteSaisie(req.utilisateur));
    } catch (err) {
      return next(err);
    }
  }
);

function repondreErreurSaisie(err, res, next) {
  if (err instanceof ErreurSaisie) return res.status(err.status).json({ message: err.message });
  return next(err);
}

router.post(
  '/',
  exigerRoles(...ROLES_SAISIE_NOTES),
  exigerPermissions(PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      const { eleveId, pointsObtenus, ...commun } = req.body || {};
      const [ligne] = await preparerNotes(req.utilisateur, commun, [{ eleveId, pointsObtenus }]);
      return res.status(201).json(await insererNote(req.utilisateur, ligne));
    } catch (err) {
      return repondreErreurSaisie(err, res, next);
    }
  }
);

/** Une évaluation pour toute une classe : tout est vérifié avant d'écrire. */
router.post(
  '/lot',
  exigerRoles(...ROLES_SAISIE_NOTES),
  exigerPermissions(PERMISSIONS.NOTES_WRITE),
  async (req, res, next) => {
    try {
      const { notes, ...commun } = req.body || {};
      const lignes = await preparerNotes(req.utilisateur, commun, notes);
      const creees = [];
      for (const ligne of lignes) {
        creees.push(await insererNote(req.utilisateur, ligne));
      }
      return res.status(201).json({ creees: creees.length, evaluations: creees });
    } catch (err) {
      return repondreErreurSaisie(err, res, next);
    }
  }
);

export default router;
