import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { traiterFile } from '../../services/notificationsSortantes.js';
import { CANAUX, PERMISSIONS, nombreSegmentsSms } from '@eduram/shared';

const router = Router();
router.use(authentifier);

const LIMITE_PAR_DEFAUT = 100;
const LIMITE_MAX = 500;

function limiteDemandee(valeur) {
  const brut = Number(valeur);
  if (!Number.isFinite(brut) || brut <= 0) return LIMITE_PAR_DEFAUT;
  return Math.min(Math.trunc(brut), LIMITE_MAX);
}

router.get(
  '/file',
  exigerPermissions(PERMISSIONS.COMMUNICATION_WRITE),
  async (req, res, next) => {
    try {
      const { statut, canal, limite } = req.query;

      // TOP (?) est le premier paramètre lié : il ouvre donc la liste.
      const params = [limiteDemandee(limite), req.utilisateur.etablissementId];
      let sql = `
        SELECT TOP (?) m.Id, m.Destinataire, m.Canal, m.Gabarit, m.Contenu, m.Statut,
               m.Tentatives, m.DerniereErreur, m.DateCreation, m.DateEnvoi,
               u.Nom AS UtilisateurNom, u.Prenom AS UtilisateurPrenom
        FROM dbo.MessageSortant m
        LEFT JOIN dbo.Utilisateur u ON u.Id = m.UtilisateurId
        WHERE m.EtablissementId = ?`;

      if (statut) {
        sql += ` AND m.Statut = ?`;
        params.push(statut);
      }
      if (canal) {
        sql += ` AND m.Canal = ?`;
        params.push(canal);
      }

      sql += ` ORDER BY m.DateCreation DESC`;

      const result = await query(sql, params);
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * Compteurs de la file. `segmentsSms` totalise les SMS facturés du mois en
 * cours : c'est la ligne que l'école retrouvera sur la facture de l'opérateur.
 */
router.get(
  '/statistiques',
  exigerPermissions(PERMISSIONS.COMMUNICATION_WRITE),
  async (req, res, next) => {
    try {
      const etablissementId = req.utilisateur.etablissementId;

      const parStatut = await query(
        `SELECT Statut, COUNT(*) AS Nombre
         FROM dbo.MessageSortant
         WHERE EtablissementId = ?
         GROUP BY Statut`,
        [etablissementId]
      );

      const parCanal = await query(
        `SELECT Canal, COUNT(*) AS Nombre
         FROM dbo.MessageSortant
         WHERE EtablissementId = ?
         GROUP BY Canal
         ORDER BY Canal`,
        [etablissementId]
      );

      const smsDuMois = await query(
        `SELECT Contenu
         FROM dbo.MessageSortant
         WHERE EtablissementId = ?
           AND Canal = ?
           AND DateCreation >= DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)`,
        [etablissementId, CANAUX.SMS]
      );

      const compteur = (statut) =>
        Number(parStatut.recordset.find((r) => r.Statut === statut)?.Nombre || 0);

      const segmentsSms = smsDuMois.recordset.reduce(
        (total, ligne) => total + nombreSegmentsSms(ligne.Contenu),
        0
      );

      return res.json({
        enFile: compteur('en_file'),
        envoyes: compteur('envoye'),
        echecs: compteur('echec'),
        abandonnes: compteur('abandonne'),
        parCanal: parCanal.recordset.map((r) => ({
          canal: r.Canal,
          nombre: Number(r.Nombre || 0),
        })),
        segmentsSms,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/traitement',
  exigerPermissions(PERMISSIONS.COMMUNICATION_WRITE),
  async (req, res, next) => {
    try {
      return res.json(await traiterFile());
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
