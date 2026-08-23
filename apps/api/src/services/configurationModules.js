import { query } from '../db/pool.js';
import { configurationParDefaut, fusionnerConfiguration, moduleParCle } from '@eduram/shared';

/**
 * Modules activés par établissement.
 *
 * Comme dans Mozaïk-Portail, chaque école décide des tuiles qu'elle ouvre. La
 * configuration est lue à chaque requête sensible, avec un cache court : elle
 * change rarement mais conditionne l'accès, donc on évite de la garder trop
 * longtemps en mémoire.
 */

const DUREE_CACHE_MS = 30_000;
const cache = new Map();

export function invaliderCacheModules(etablissementId) {
  cache.delete(Number(etablissementId));
}

export async function lireConfiguration(etablissementId) {
  const cle = Number(etablissementId);
  if (!cle) return fusionnerConfiguration([]);

  const enCache = cache.get(cle);
  if (enCache && Date.now() - enCache.horodatage < DUREE_CACHE_MS) {
    return enCache.configuration;
  }

  const result = await query(
    `SELECT CleModule, Actif, Ordre FROM dbo.ConfigurationModule WHERE EtablissementId = ?`,
    [cle]
  );

  const configuration = fusionnerConfiguration(
    result.recordset.map((row) => ({
      cleModule: row.CleModule,
      actif: Boolean(row.Actif),
      ordre: row.Ordre == null ? undefined : Number(row.Ordre),
    }))
  );

  cache.set(cle, { horodatage: Date.now(), configuration });
  return configuration;
}

export async function moduleActif(etablissementId, cleModule) {
  const definition = moduleParCle(cleModule);
  if (!definition) return true;
  if (definition.verrouille) return true;
  const configuration = await lireConfiguration(etablissementId);
  return Boolean(configuration.find((m) => m.cle === cleModule)?.actif);
}

/** Écrit la configuration complète d'un établissement. */
export async function enregistrerConfiguration(etablissementId, entrees, modifieParId = null) {
  const cle = Number(etablissementId);
  const souhaitees = new Map(
    (entrees || []).map((e) => [e.cle ?? e.cleModule, e])
  );

  for (const definition of configurationParDefaut()) {
    const demande = souhaitees.get(definition.cle);
    if (!demande) continue;

    const modele = moduleParCle(definition.cle);
    const actif = modele?.verrouille ? true : Boolean(demande.actif);
    const ordre = demande.ordre == null ? definition.ordre : Number(demande.ordre);

    await query(
      `UPDATE dbo.ConfigurationModule
       SET Actif = ?, Ordre = ?, ModifieParId = ?, DateModification = SYSUTCDATETIME()
       WHERE EtablissementId = ? AND CleModule = ?`,
      [actif ? 1 : 0, ordre, modifieParId, cle, definition.cle]
    );
    await query(
      `INSERT INTO dbo.ConfigurationModule (EtablissementId, CleModule, Actif, Ordre, ModifieParId)
       SELECT ?, ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM dbo.ConfigurationModule
         WHERE EtablissementId = ? AND CleModule = ?
       )`,
      [cle, definition.cle, actif ? 1 : 0, ordre, modifieParId, cle, definition.cle]
    );
  }

  invaliderCacheModules(cle);
  return lireConfiguration(cle);
}

/** Crée les lignes par défaut à l'inscription d'une école. */
export async function initialiserConfiguration(etablissementId) {
  for (const entree of configurationParDefaut()) {
    await query(
      `INSERT INTO dbo.ConfigurationModule (EtablissementId, CleModule, Actif, Ordre)
       SELECT ?, ?, ?, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM dbo.ConfigurationModule WHERE EtablissementId = ? AND CleModule = ?
       )`,
      [etablissementId, entree.cle, entree.actif ? 1 : 0, entree.ordre, etablissementId, entree.cle]
    );
  }
  invaliderCacheModules(etablissementId);
}

/**
 * Middleware Express : refuse la requête si l'école a désactivé le module.
 * À placer après `authentifier`.
 */
export function exigerModule(cleModule) {
  return async (req, res, next) => {
    try {
      if (!req.utilisateur?.etablissementId) return next();
      const actif = await moduleActif(req.utilisateur.etablissementId, cleModule);
      if (!actif) {
        return res.status(403).json({
          message: 'Ce module n’est pas activé pour votre établissement.',
          module: cleModule,
        });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
