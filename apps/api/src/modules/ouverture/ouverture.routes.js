import { Router } from 'express';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';
import { deposerDemande, listerDemandes, refuserDemande, validerDemande } from './ouverture.service.js';

/**
 * Ouverture d'un espace d'établissement. Un établissement ne se crée pas
 * lui-même : il dépose une demande, que l'équipe Eduram vérifie (agrément du
 * ministère, identité du responsable) avant d'activer l'espace.
 */
const router = Router();

router.post('/demandes', async (req, res, next) => {
  try {
    // Champ invisible : rempli seulement par les robots.
    if (req.body?.siteWeb) return res.status(201).json({ reference: null });
    const demande = await deposerDemande(req.body || {});
    return res.status(201).json(demande);
  } catch (err) {
    return next(err);
  }
});

router.use(authentifier, exigerPermissions(PERMISSIONS.PLATEFORME_MANAGE));

router.get('/demandes', async (req, res, next) => {
  try {
    return res.json(await listerDemandes());
  } catch (err) {
    return next(err);
  }
});

router.post('/demandes/:id/valider', async (req, res, next) => {
  try {
    return res.json(await validerDemande(Number(req.params.id), req.utilisateur.id));
  } catch (err) {
    return next(err);
  }
});

router.post('/demandes/:id/refuser', async (req, res, next) => {
  try {
    await refuserDemande(Number(req.params.id), req.utilisateur.id, req.body?.motif);
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

export default router;
