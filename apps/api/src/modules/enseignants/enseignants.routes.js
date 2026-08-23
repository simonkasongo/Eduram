import { Router } from 'express';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';
import {
  listerCours,
  listerEnseignants,
  detailEnseignant,
  mettreAJourEnseignant,
  attribuerCours,
  retirerAttribution,
} from './enseignants.service.js';

const router = Router();
router.use(authentifier);

router.get(
  '/cours',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_READ, PERMISSIONS.ENSEIGNANTS_WRITE, PERMISSIONS.CLASSES_READ),
  async (req, res, next) => {
    try {
      return res.json(await listerCours(req.utilisateur.etablissementId));
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_READ, PERMISSIONS.ENSEIGNANTS_WRITE),
  async (req, res, next) => {
    try {
      return res.json(await listerEnseignants(req.utilisateur.etablissementId));
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/:id',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_READ, PERMISSIONS.ENSEIGNANTS_WRITE),
  async (req, res, next) => {
    try {
      const detail = await detailEnseignant(req.utilisateur.etablissementId, req.params.id);
      if (!detail) return res.status(404).json({ message: 'Enseignant introuvable.' });
      return res.json(detail);
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/:id',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_WRITE),
  async (req, res, next) => {
    try {
      const updated = await mettreAJourEnseignant(
        req.utilisateur.etablissementId,
        req.params.id,
        req.body || {}
      );
      return res.json(updated);
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/attributions',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_WRITE, PERMISSIONS.CLASSES_WRITE),
  async (req, res, next) => {
    try {
      const row = await attribuerCours(
        req.utilisateur.etablissementId,
        Number(req.params.id),
        req.body || {}
      );
      return res.status(201).json(row);
    } catch (err) {
      return next(err);
    }
  }
);

router.delete(
  '/attributions/:attributionId',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_WRITE, PERMISSIONS.CLASSES_WRITE),
  async (req, res, next) => {
    try {
      return res.json(
        await retirerAttribution(req.utilisateur.etablissementId, req.params.attributionId)
      );
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
