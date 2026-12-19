import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier } from '../../middleware/auth.js';
import { PERMISSIONS } from '@eduram/shared';
import { insererNote, preparerNotes } from '../notes/saisieNotes.js';
import { enregistrerAppel } from '../presences/saisiePresences.js';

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

function aPermission(utilisateur, permission) {
  return (utilisateur.permissions || []).includes(permission);
}

async function appliquerPresence(utilisateur, charge) {
  if (!aPermission(utilisateur, PERMISSIONS.PRESENCES_WRITE)) {
    throw new Error('Votre rôle ne permet pas de saisir les présences.');
  }

  // Mêmes règles que l'appel en ligne : classe autorisée, élève de la
  // classe, pas de doublon pour la journée, justification conservée.
  const { eleveId, classeId, datePresence, statut, justificatif } = charge || {};
  await enregistrerAppel(utilisateur, {
    classeId,
    datePresence,
    lignes: [{ eleveId, statut, justificatif }],
  });
}

async function appliquerEvaluation(utilisateur, charge) {
  if (!aPermission(utilisateur, PERMISSIONS.NOTES_WRITE)) {
    throw new Error('Votre rôle ne permet pas de saisir les cotes.');
  }

  // Mêmes contrôles que la saisie en ligne : cours attribué, période ouverte,
  // élève de la classe, cote dans le barème.
  const { eleveId, pointsObtenus, ...commun } = charge || {};
  const [ligne] = await preparerNotes(utilisateur, commun, [{ eleveId, pointsObtenus }]);
  await insererNote(utilisateur, ligne);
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
