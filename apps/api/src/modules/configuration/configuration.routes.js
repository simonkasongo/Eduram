import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import {
  enregistrerConfiguration,
  lireConfiguration,
} from '../../services/configurationModules.js';
import { PERMISSIONS } from '@eduram/shared';

const router = Router();
router.use(authentifier);

/** Vue exposée au front : le catalogue fusionné avec le choix de l'école. */
function presenterModules(configuration) {
  return configuration.map((mod) => ({
    cle: mod.cle,
    libelle: mod.libelle,
    description: mod.description,
    route: mod.route,
    actif: Boolean(mod.actif),
    ordre: mod.ordre,
    verrouille: Boolean(mod.verrouille),
  }));
}

async function journaliser(req, action, cibleType, cibleId) {
  await query(
    `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId, AdresseIP)
     VALUES (?, ?, ?, ?, ?)`,
    [
      req.utilisateur.id,
      action,
      cibleType,
      cibleId == null ? null : String(cibleId),
      String(req.ip || '').slice(0, 60) || null,
    ]
  );
}

async function lireReseau(etablissementId) {
  const rattachement = await query(
    `SELECT TOP (1) e.ReseauScolaireId,
            r.Nom AS ReseauNom, r.Sigle AS ReseauSigle, r.Type AS ReseauType,
            r.Province AS ReseauProvince, r.Ville AS ReseauVille
     FROM dbo.Etablissement e
     LEFT JOIN dbo.ReseauScolaire r ON r.Id = e.ReseauScolaireId
     WHERE e.Id = ?`,
    [etablissementId]
  );

  const ligne = rattachement.recordset[0];
  const disponibles = await query(
    `SELECT Id, Nom, Sigle, Type, Province, Ville
     FROM dbo.ReseauScolaire
     WHERE Statut = N'actif'
     ORDER BY Nom`
  );

  return {
    reseau: ligne?.ReseauScolaireId
      ? {
          id: ligne.ReseauScolaireId,
          nom: ligne.ReseauNom,
          sigle: ligne.ReseauSigle,
          type: ligne.ReseauType,
          province: ligne.ReseauProvince,
          ville: ligne.ReseauVille,
        }
      : null,
    reseaux: disponibles.recordset.map((r) => ({
      id: r.Id,
      nom: r.Nom,
      sigle: r.Sigle,
      type: r.Type,
      province: r.Province,
      ville: r.Ville,
    })),
  };
}

/** Lecture ouverte à tout compte connecté : la navigation du front en dépend. */
router.get('/modules', async (req, res, next) => {
  try {
    const configuration = await lireConfiguration(req.utilisateur.etablissementId);
    return res.json({ modules: presenterModules(configuration) });
  } catch (err) {
    return next(err);
  }
});

router.put(
  '/modules',
  exigerPermissions(PERMISSIONS.MODULES_MANAGE),
  async (req, res, next) => {
    try {
      const { modules } = req.body || {};
      if (!Array.isArray(modules) || modules.length === 0) {
        return res
          .status(400)
          .json({ message: 'La liste des modules à enregistrer est obligatoire.' });
      }

      if (!req.utilisateur.etablissementId) {
        return res
          .status(400)
          .json({ message: 'Votre compte n’est rattaché à aucun établissement.' });
      }

      const entrees = modules
        .filter((m) => m && m.cle)
        .map((m) => ({
          cle: m.cle,
          actif: Boolean(m.actif),
          ordre: m.ordre == null ? undefined : Number(m.ordre),
        }));

      const configuration = await enregistrerConfiguration(
        req.utilisateur.etablissementId,
        entrees,
        req.utilisateur.id
      );

      await journaliser(
        req,
        'modules_configures',
        'Etablissement',
        req.utilisateur.etablissementId
      );

      return res.json({ modules: presenterModules(configuration) });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/reseau', async (req, res, next) => {
  try {
    if (!req.utilisateur.etablissementId) {
      return res.json({ reseau: null, reseaux: [] });
    }
    return res.json(await lireReseau(req.utilisateur.etablissementId));
  } catch (err) {
    return next(err);
  }
});

/**
 * Rattache l'école à un réseau existant, en crée un, ou la détache.
 * Un `reseauScolaireId` nul est un cas courant : beaucoup d'écoles privées
 * n'appartiennent à aucune coordination.
 */
router.put(
  '/reseau',
  exigerPermissions(PERMISSIONS.ETABLISSEMENT_MANAGE),
  async (req, res, next) => {
    try {
      const etablissementId = req.utilisateur.etablissementId;
      if (!etablissementId) {
        return res
          .status(400)
          .json({ message: 'Votre compte n’est rattaché à aucun établissement.' });
      }

      const { reseauScolaireId, nouveauReseau } = req.body || {};
      let cibleId = null;

      if (nouveauReseau && String(nouveauReseau.nom || '').trim()) {
        if (!String(nouveauReseau.type || '').trim()) {
          return res
            .status(400)
            .json({ message: 'Le type du réseau scolaire est obligatoire.' });
        }
        const cree = await query(
          `INSERT INTO dbo.ReseauScolaire (Nom, Sigle, Type, Province, Ville)
           OUTPUT INSERTED.Id
           VALUES (?, ?, ?, ?, ?)`,
          [
            String(nouveauReseau.nom).trim(),
            nouveauReseau.sigle || null,
            String(nouveauReseau.type).trim(),
            nouveauReseau.province || null,
            nouveauReseau.ville || null,
          ]
        );
        cibleId = cree.recordset[0]?.Id ?? null;
      } else if (reseauScolaireId) {
        const existant = await query(
          `SELECT TOP (1) Id FROM dbo.ReseauScolaire WHERE Id = ?`,
          [Number(reseauScolaireId)]
        );
        if (!existant.recordset[0]) {
          return res.status(404).json({ message: 'Réseau scolaire introuvable.' });
        }
        cibleId = Number(reseauScolaireId);
      }

      await query(`UPDATE dbo.Etablissement SET ReseauScolaireId = ? WHERE Id = ?`, [
        cibleId,
        etablissementId,
      ]);

      await journaliser(
        req,
        cibleId ? 'reseau_rattache' : 'reseau_detache',
        'Etablissement',
        etablissementId
      );

      return res.json(await lireReseau(etablissementId));
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
