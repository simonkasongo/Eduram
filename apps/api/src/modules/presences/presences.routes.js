import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { ErreurSaisie } from '../notes/saisieNotes.js';
import { appelExistant, contexteAppel, enregistrerAppel } from './saisiePresences.js';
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
           WHERE c.TitulaireId = ? OR EXISTS (
             SELECT 1 FROM dbo.AttributionCours a
             WHERE a.ClasseId = c.Id AND a.EnseignantId = ? AND a.AnneeScolaireId = c.AnneeScolaireId)
           ORDER BY p.DatePresence DESC`,
          [req.utilisateur.id, req.utilisateur.id]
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

/** Classes et élèves dont l'utilisateur peut faire l'appel. */
router.get('/saisie', exigerPermissions(PERMISSIONS.PRESENCES_WRITE), async (req, res, next) => {
  try {
    return res.json(await contexteAppel(req.utilisateur));
  } catch (err) {
    return repondreErreurSaisie(err, res, next);
  }
});

/** Appel déjà fait pour une classe et un jour, pour le reprendre. */
router.get(
  '/saisie/:classeId/:date',
  exigerPermissions(PERMISSIONS.PRESENCES_WRITE),
  async (req, res, next) => {
    try {
      return res.json(await appelExistant(req.utilisateur, req.params.classeId, req.params.date));
    } catch (err) {
      return repondreErreurSaisie(err, res, next);
    }
  }
);

function repondreErreurSaisie(err, res, next) {
  if (err instanceof ErreurSaisie) return res.status(err.status).json({ message: err.message });
  return next(err);
}

/** Appel d'une classe pour une journée : { classeId, datePresence, lignes }. */
router.post('/', exigerPermissions(PERMISSIONS.PRESENCES_WRITE), async (req, res, next) => {
  try {
    return res.status(201).json(await enregistrerAppel(req.utilisateur, req.body || {}));
  } catch (err) {
    return repondreErreurSaisie(err, res, next);
  }
});

export default router;
