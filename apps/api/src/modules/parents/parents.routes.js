import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';

const router = Router();
router.use(authentifier);

/** Ramène une valeur DATE (chaîne ODBC ou objet Date) à la forme AAAA-MM-JJ. */
function jour(valeur) {
  if (!valeur) return '';
  if (valeur instanceof Date) {
    const mois = String(valeur.getMonth() + 1).padStart(2, '0');
    const quantieme = String(valeur.getDate()).padStart(2, '0');
    return `${valeur.getFullYear()}-${mois}-${quantieme}`;
  }
  return String(valeur).slice(0, 10);
}

const SELECT_ENFANTS = `
  SELECT u.Id, u.Nom, u.Postnom, u.Prenom,
         pe.Matricule, pe.DateNaissance, pe.StatutScolaire,
         c.Nom AS ClasseNom, c.Niveau,
         lien.LienParente
  FROM dbo.ParentEleve lien
  JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
  JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
  LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
  WHERE lien.ParentId = ? AND u.EtablissementId = ?`;

router.get(
  '/mes-enfants',
  exigerPermissions(PERMISSIONS.ENFANTS_RATTACHER),
  async (req, res, next) => {
    try {
      const result = await query(`${SELECT_ENFANTS} ORDER BY u.Nom, u.Prenom`, [
        req.utilisateur.id,
        req.utilisateur.etablissementId,
      ]);
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * Rattachement d'un enfant au compte du tuteur.
 * Le matricule circule sur les bulletins et les fiches : il ne suffit pas à
 * prouver le lien, la date de naissance sert de second facteur.
 */
router.post(
  '/rattachements',
  exigerPermissions(PERMISSIONS.ENFANTS_RATTACHER),
  async (req, res, next) => {
    try {
      const { matricule, dateNaissance } = req.body || {};
      if (!matricule || !dateNaissance) {
        return res.status(400).json({
          message: 'Le matricule et la date de naissance de l’élève sont obligatoires.',
        });
      }

      const eleveRes = await query(
        `SELECT TOP (1) u.Id, pe.DateNaissance, pe.TuteurLienParente
         FROM dbo.ProfilEleve pe
         JOIN dbo.Utilisateur u ON u.Id = pe.UtilisateurId
         WHERE pe.Matricule = ? AND u.EtablissementId = ?`,
        [String(matricule).trim(), req.utilisateur.etablissementId]
      );

      const eleve = eleveRes.recordset[0];
      if (!eleve) {
        return res.status(404).json({
          message: 'Aucun élève ne porte ce matricule dans votre établissement.',
        });
      }

      if (!eleve.DateNaissance) {
        return res.status(400).json({
          message:
            'La date de naissance de cet élève n’est pas enregistrée : demandez le rattachement au secrétariat.',
        });
      }

      if (jour(eleve.DateNaissance) !== jour(dateNaissance)) {
        return res.status(400).json({
          message: 'La date de naissance ne correspond pas à ce matricule.',
        });
      }

      const dejaRes = await query(
        `SELECT TOP (1) EleveId FROM dbo.ParentEleve WHERE ParentId = ? AND EleveId = ?`,
        [req.utilisateur.id, eleve.Id]
      );
      if (dejaRes.recordset[0]) {
        return res.status(409).json({ message: 'Cet élève est déjà rattaché à votre compte.' });
      }

      await query(
        `INSERT INTO dbo.ParentEleve (ParentId, EleveId, LienParente)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?)`,
        [req.utilisateur.id, eleve.Id, eleve.TuteurLienParente || 'tuteur']
      );

      await query(
        `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId)
         VALUES (?, N'rattachement_enfant', N'eleve', ?)`,
        [req.utilisateur.id, String(eleve.Id)]
      );

      const enfantRes = await query(`${SELECT_ENFANTS} AND u.Id = ?`, [
        req.utilisateur.id,
        req.utilisateur.etablissementId,
        eleve.Id,
      ]);
      return res.status(201).json(enfantRes.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/rattachements/:eleveId',
  exigerPermissions(PERMISSIONS.ENFANTS_RATTACHER),
  async (req, res, next) => {
    try {
      const eleveId = Number(req.params.eleveId);
      if (!eleveId) {
        return res.status(400).json({ message: 'Identifiant d’élève invalide.' });
      }

      const supprime = await query(
        `DELETE lien
         OUTPUT DELETED.EleveId
         FROM dbo.ParentEleve lien
         JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
         WHERE lien.ParentId = ? AND lien.EleveId = ? AND u.EtablissementId = ?`,
        [req.utilisateur.id, eleveId, req.utilisateur.etablissementId]
      );

      if (!supprime.recordset[0]) {
        return res.status(404).json({ message: 'Ce rattachement n’existe pas sur votre compte.' });
      }

      return res.json({ eleveId });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
