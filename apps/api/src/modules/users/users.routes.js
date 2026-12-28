import { Router } from 'express';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES } from '@eduram/shared';
import {
  listerUtilisateurs,
  listerElevesSansCompteParent,
  creerEleve,
  creerEnseignant,
  creerParentDepuisEleve,
  creerStaff,
} from './users.service.js';
import { ficheEleve, ficheParent, modifierEleve, modifierParent } from './fiches.service.js';

const router = Router();
router.use(authentifier);

function etablissementCible(req) {
  if (req.utilisateur.role === ROLES.SUPER_ADMIN && req.query.etablissementId) {
    return Number(req.query.etablissementId);
  }
  return req.utilisateur.etablissementId;
}

router.get(
  '/',
  exigerPermissions(PERMISSIONS.USERS_MANAGE, PERMISSIONS.ELEVES_READ, PERMISSIONS.ENSEIGNANTS_READ),
  async (req, res, next) => {
    try {
      const etabId = etablissementCible(req);
      if (!etabId) return res.status(400).json({ message: 'Établissement requis.' });
      return res.json(await listerUtilisateurs(etabId, req.query.role || null));
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/eleves-sans-parent',
  exigerPermissions(PERMISSIONS.ELEVES_WRITE, PERMISSIONS.USERS_MANAGE),
  async (req, res, next) => {
    try {
      return res.json(await listerElevesSansCompteParent(req.utilisateur.etablissementId));
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/eleves',
  exigerPermissions(PERMISSIONS.ELEVES_WRITE, PERMISSIONS.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const created = await creerEleve(req.utilisateur.etablissementId, req.body || {});
      return res.status(201).json({
        message: 'Élève créé. Remettez-lui ces identifiants.',
        email: created.utilisateur.Email,
        motDePasseTemporaire: created.motDePasseTemporaire,
        utilisateur: created.utilisateur,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/enseignants',
  exigerPermissions(PERMISSIONS.ENSEIGNANTS_WRITE, PERMISSIONS.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const created = await creerEnseignant(req.utilisateur.etablissementId, req.body || {});
      return res.status(201).json({
        message: 'Enseignant créé. Remettez-lui ces identifiants.',
        email: created.utilisateur.Email,
        motDePasseTemporaire: created.motDePasseTemporaire,
        utilisateur: created.utilisateur,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/parents',
  exigerPermissions(PERMISSIONS.ELEVES_WRITE, PERMISSIONS.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const created = await creerParentDepuisEleve(req.utilisateur.etablissementId, req.body || {});
      return res.status(201).json({
        message:
          created.message ||
          'Compte parent créé à partir des coordonnées du tuteur. Remettez ces identifiants.',
        email: created.utilisateur.Email,
        motDePasseTemporaire: created.motDePasseTemporaire,
        utilisateur: created.utilisateur,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/staff',
  exigerRoles(ROLES.DIRECTEUR, ROLES.PREFET_ETUDES, ROLES.SUPER_ADMIN),
  exigerPermissions(PERMISSIONS.USERS_MANAGE),
  async (req, res, next) => {
    try {
      const created = await creerStaff(req.utilisateur.etablissementId, req.body || {});
      return res.status(201).json({
        message: 'Compte créé. Remettez ces identifiants à la personne concernée.',
        email: created.utilisateur.Email,
        motDePasseTemporaire: created.motDePasseTemporaire,
        utilisateur: created.utilisateur,
      });
    } catch (err) {
      return next(err);
    }
  }
);

/** Fiches élève et parent : lecture et correction par l'administration. */
for (const [chemin, lire, modifier] of [
  ['/eleves/:id', ficheEleve, modifierEleve],
  ['/parents/:id', ficheParent, modifierParent],
]) {
  const acces = exigerPermissions(PERMISSIONS.ELEVES_WRITE, PERMISSIONS.USERS_MANAGE);
  router.get(chemin, acces, async (req, res, next) => {
    try {
      return res.json(await lire(etablissementCible(req), req.params.id));
    } catch (err) {
      return next(err);
    }
  });
  router.put(chemin, acces, async (req, res, next) => {
    try {
      return res.json(
        await modifier(etablissementCible(req), req.params.id, req.body || {}, req.utilisateur.id)
      );
    } catch (err) {
      return next(err);
    }
  });
}

export default router;
