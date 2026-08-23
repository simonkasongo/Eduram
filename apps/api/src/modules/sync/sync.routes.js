import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';

/**
 * Rejeu des saisies faites hors ligne.
 *
 * Le navigateur garde ses opérations tant que le serveur ne les a pas
 * confirmées : la même clé locale revient donc autant de fois qu'il y a eu de
 * coupures. `UQ_Sync_Cle` (utilisateur + clé locale) est ce qui garantit
 * qu'une opération n'est appliquée qu'une seule fois.
 */

const router = Router();
router.use(authentifier);

const ETATS = Object.freeze({
  TRAITEE: 'traitee',
  DEJA_TRAITEE: 'deja_traitee',
  ECHEC: 'echec',
});

function jour(valeur) {
  if (!valeur) return new Date().toISOString().slice(0, 10);
  if (valeur instanceof Date) return valeur.toISOString().slice(0, 10);
  return String(valeur).slice(0, 10);
}

function aPermission(utilisateur, permission) {
  return (utilisateur.permissions || []).includes(permission);
}

async function exigerClasseDeLEtablissement(classeId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) Id FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
    [Number(classeId), etablissementId]
  );
  if (!result.recordset[0]) {
    throw new Error('Classe introuvable pour votre établissement.');
  }
}

async function exigerEleveDeLEtablissement(eleveId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) Id FROM dbo.Utilisateur
     WHERE Id = ? AND EtablissementId = ? AND Role = N'eleve'`,
    [Number(eleveId), etablissementId]
  );
  if (!result.recordset[0]) {
    throw new Error('Élève introuvable pour votre établissement.');
  }
}

async function appliquerPresence(utilisateur, charge) {
  if (!aPermission(utilisateur, PERMISSIONS.PRESENCES_WRITE)) {
    throw new Error('Votre rôle ne permet pas de saisir les présences.');
  }

  const { eleveId, classeId, attributionCoursId, datePresence, statut, justificatif } =
    charge || {};
  if (!eleveId || !classeId) {
    throw new Error('L’élève et la classe sont obligatoires pour une présence.');
  }

  await exigerClasseDeLEtablissement(classeId, utilisateur.etablissementId);
  await exigerEleveDeLEtablissement(eleveId, utilisateur.etablissementId);

  await query(
    `INSERT INTO dbo.Presence
       (EleveId, ClasseId, AttributionCoursId, DatePresence, Statut, Justificatif, SaisiParId)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(eleveId),
      Number(classeId),
      attributionCoursId ? Number(attributionCoursId) : null,
      jour(datePresence),
      statut || 'present',
      justificatif || null,
      utilisateur.id,
    ]
  );
}

async function appliquerEvaluation(utilisateur, charge) {
  if (!aPermission(utilisateur, PERMISSIONS.NOTES_WRITE)) {
    throw new Error('Votre rôle ne permet pas de saisir les cotes.');
  }

  const {
    eleveId,
    attributionCoursId,
    periodeId,
    type,
    intitule,
    pointsObtenus,
    pointsMax,
    dateEvaluation,
  } = charge || {};

  if (!eleveId || !attributionCoursId || !periodeId || !intitule) {
    throw new Error(
      'L’élève, l’attribution de cours, la période et l’intitulé sont obligatoires pour une cote.'
    );
  }
  if (pointsObtenus == null || pointsMax == null) {
    throw new Error('Les points obtenus et le maximum sont obligatoires pour une cote.');
  }

  await exigerEleveDeLEtablissement(eleveId, utilisateur.etablissementId);

  const attribution = await query(
    `SELECT TOP (1) a.Id
     FROM dbo.AttributionCours a
     JOIN dbo.Classe c ON c.Id = a.ClasseId
     WHERE a.Id = ? AND c.EtablissementId = ?`,
    [Number(attributionCoursId), utilisateur.etablissementId]
  );
  if (!attribution.recordset[0]) {
    throw new Error('Attribution de cours introuvable pour votre établissement.');
  }

  await query(
    `INSERT INTO dbo.Evaluation
       (EleveId, AttributionCoursId, PeriodeId, Type, Intitule, PointsObtenus, PointsMax,
        DateEvaluation, Publie, SaisiParId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    [
      Number(eleveId),
      Number(attributionCoursId),
      Number(periodeId),
      type || 'interrogation',
      intitule,
      Number(pointsObtenus),
      Number(pointsMax),
      jour(dateEvaluation),
      utilisateur.id,
    ]
  );
}

const APPLICATEURS = Object.freeze({
  presence: appliquerPresence,
  evaluation: appliquerEvaluation,
});

/**
 * Réserve la clé locale. Retourne l'identifiant de la ligne créée, ou la ligne
 * déjà présente : dans ce second cas l'opération ne doit surtout pas être
 * rejouée.
 */
async function reserverCleLocale(utilisateurId, cleLocale, type, chargeTexte) {
  try {
    const insertion = await query(
      `INSERT INTO dbo.FileSynchronisation (UtilisateurId, CleLocale, TypeOperation, Charge, Statut)
       OUTPUT INSERTED.Id
       SELECT ?, ?, ?, ?, N'recu'
       WHERE NOT EXISTS (
         SELECT 1 FROM dbo.FileSynchronisation WHERE UtilisateurId = ? AND CleLocale = ?
       )`,
      [utilisateurId, cleLocale, type, chargeTexte, utilisateurId, cleLocale]
    );
    const id = insertion.recordset[0]?.Id;
    if (id) return { id, existante: null };
  } catch {
    // Deux onglets ont poussé la même clé : la contrainte d'unicité a tranché.
  }

  const existante = await query(
    `SELECT TOP (1) Id, Statut, Erreur FROM dbo.FileSynchronisation
     WHERE UtilisateurId = ? AND CleLocale = ?`,
    [utilisateurId, cleLocale]
  );
  return { id: null, existante: existante.recordset[0] || null };
}

async function cloturerLigne(id, statut, erreur) {
  await query(
    `UPDATE dbo.FileSynchronisation
     SET Statut = ?, Erreur = ?, DateTraitement = SYSUTCDATETIME()
     WHERE Id = ?`,
    [statut, erreur ? String(erreur).slice(0, 300) : null, id]
  );
}

router.post('/operations', async (req, res, next) => {
  try {
    const { operations } = req.body || {};
    if (!Array.isArray(operations)) {
      return res
        .status(400)
        .json({ message: 'La liste des opérations à synchroniser est obligatoire.' });
    }

    const resultats = [];

    for (const operation of operations) {
      const cleLocale = String(operation?.cleLocale || '').trim();
      if (!cleLocale) {
        resultats.push({
          cleLocale: operation?.cleLocale ?? null,
          etat: ETATS.ECHEC,
          message: 'Clé locale manquante.',
        });
        continue;
      }

      const type = String(operation?.type || '').trim();
      const charge = operation?.charge ?? {};
      const chargeTexte =
        typeof charge === 'string' ? charge : JSON.stringify(charge ?? {});

      const { id, existante } = await reserverCleLocale(
        req.utilisateur.id,
        cleLocale.slice(0, 80),
        type.slice(0, 60),
        chargeTexte
      );

      if (!id) {
        resultats.push({
          cleLocale,
          etat: ETATS.DEJA_TRAITEE,
          message: existante?.Erreur || undefined,
        });
        continue;
      }

      try {
        const appliquer = APPLICATEURS[type];
        if (!appliquer) {
          throw new Error(`Type d’opération non pris en charge : « ${type || 'inconnu'} ».`);
        }
        const donnees = typeof charge === 'string' ? JSON.parse(charge) : charge;
        await appliquer(req.utilisateur, donnees);
        await cloturerLigne(id, ETATS.TRAITEE, null);
        resultats.push({ cleLocale, etat: ETATS.TRAITEE });
      } catch (err) {
        await cloturerLigne(id, ETATS.ECHEC, err.message);
        resultats.push({ cleLocale, etat: ETATS.ECHEC, message: err.message });
      }
    }

    return res.json({ resultats });
  } catch (err) {
    return next(err);
  }
});

export default router;
