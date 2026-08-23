import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { roleAAuMoinsUne, permissionsDuRole } from '@eduram/shared';

export function authentifier(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentification requise.' });
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, env.jwtSecret);
    req.utilisateur = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      etablissementId: payload.etablissementId,
      nom: payload.nom,
      prenom: payload.prenom,
      permissions: permissionsDuRole(payload.role),
    };
    return next();
  } catch {
    return res.status(401).json({ message: 'Jeton invalide ou expiré.' });
  }
}

/** Exige au moins une des permissions listées. */
export function exigerPermissions(...permissions) {
  return (req, res, next) => {
    if (!req.utilisateur) {
      return res.status(401).json({ message: 'Authentification requise.' });
    }
    if (!roleAAuMoinsUne(req.utilisateur.role, permissions)) {
      return res.status(403).json({
        message: 'Accès refusé pour ce rôle.',
        role: req.utilisateur.role,
        permissionsRequises: permissions,
      });
    }
    return next();
  };
}

/** Exige que le rôle soit dans la liste (rolesAutorises). */
export function exigerRoles(...roles) {
  return (req, res, next) => {
    if (!req.utilisateur) {
      return res.status(401).json({ message: 'Authentification requise.' });
    }
    if (!roles.includes(req.utilisateur.role)) {
      return res.status(403).json({
        message: 'Rôle non autorisé pour cette action.',
        role: req.utilisateur.role,
        rolesAutorises: roles,
      });
    }
    return next();
  };
}
