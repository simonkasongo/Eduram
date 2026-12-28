import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { exigerModule } from '../../services/configurationModules.js';
import {
  notifierRoles,
  notifierTuteursEleve,
} from '../../services/notificationsSortantes.js';
import { lirePiece } from './pieces.js';
import {
  CATEGORIES_JUSTIFICATION,
  GABARITS,
  MODULES,
  PERMISSIONS,
  ROLES,
  STATUTS_JUSTIFICATION,
} from '@eduram/shared';

const router = Router();
router.use(authentifier);
router.use(exigerModule(MODULES.ABSENCES));

const FENETRE_JOURS = 60;

/** Ramène une valeur DATE (chaîne ODBC ou objet Date) à la forme AAAA-MM-JJ. */
function jour(valeur) {
  if (!valeur) return '';
  if (valeur instanceof Date) {
    const mois = String(valeur.getMonth() + 1).padStart(2, '0');
    const quantieme = String(valeur.getDate()).padStart(2, '0');
    return `${valeur.getFullYear()}-${mois}-${quantieme}`;
  }
  return String(valeur).slice(0, 10);
}

function peutValider(utilisateur) {
  return (utilisateur.permissions || []).includes(PERMISSIONS.ABSENCES_VALIDER);
}

async function nomEtablissement(etablissementId) {
  const result = await query(`SELECT TOP (1) Nom FROM dbo.Etablissement WHERE Id = ?`, [
    etablissementId,
  ]);
  return result.recordset[0]?.Nom || 'Eduram';
}

/** Absences et retards constatés qui n'ont encore reçu aucune demande. */
router.get(
  '/a-justifier',
  exigerPermissions(PERMISSIONS.ABSENCES_JUSTIFIER),
  async (req, res, next) => {
    try {
      const result = await query(
        `SELECT p.Id, p.Id AS PresenceId, p.EleveId, p.ClasseId, p.DatePresence, p.Statut,
                p.Justificatif,
                u.Nom AS EleveNom, u.Prenom AS ElevePrenom,
                c.Nom AS ClasseNom
         FROM dbo.Presence p
         JOIN dbo.ParentEleve lien ON lien.EleveId = p.EleveId
         JOIN dbo.Utilisateur u ON u.Id = p.EleveId
         JOIN dbo.Classe c ON c.Id = p.ClasseId
         WHERE lien.ParentId = ?
           AND u.EtablissementId = ?
           AND p.Statut IN (N'absent', N'retard')
           AND p.DatePresence >= DATEADD(day, ?, CONVERT(date, GETDATE()))
           AND NOT EXISTS (
             SELECT 1 FROM dbo.DemandeJustification d WHERE d.PresenceId = p.Id
           )
         ORDER BY p.DatePresence DESC`,
        [req.utilisateur.id, req.utilisateur.etablissementId, -FENETRE_JOURS]
      );
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/justifications',
  exigerPermissions(PERMISSIONS.ABSENCES_JUSTIFIER, PERMISSIONS.ABSENCES_VALIDER),
  async (req, res, next) => {
    try {
      const { statut, eleveId, classeId } = req.query;

      let sql = `
        SELECT d.Id, d.PresenceId, d.EleveId, d.Categorie, d.Motif,
               d.DateDebut, d.DateFin, d.PieceJointeUrl, d.Statut,
               piece.NomFichier AS PieceNom,
               d.CommentaireEcole, d.DateDemande, d.DateTraitement,
               eleve.Nom AS EleveNom, eleve.Prenom AS ElevePrenom,
               pe.Matricule, c.Nom AS ClasseNom,
               dem.Nom AS DemandeurNom, dem.Prenom AS DemandeurPrenom,
               trait.Nom AS TraiteurNom, trait.Prenom AS TraiteurPrenom
        FROM dbo.DemandeJustification d
        JOIN dbo.Utilisateur eleve ON eleve.Id = d.EleveId
        JOIN dbo.Utilisateur dem ON dem.Id = d.DemandeParId
        LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = d.EleveId
        LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
        LEFT JOIN dbo.Utilisateur trait ON trait.Id = d.TraiteParId
        LEFT JOIN dbo.PieceJustificative piece ON piece.DemandeId = d.Id
        WHERE eleve.EtablissementId = ?`;
      const params = [req.utilisateur.etablissementId];

      if (!peutValider(req.utilisateur)) {
        sql += ` AND EXISTS (
                   SELECT 1 FROM dbo.ParentEleve lien
                   WHERE lien.EleveId = d.EleveId AND lien.ParentId = ?
                 )`;
        params.push(req.utilisateur.id);
      }

      if (statut) {
        sql += ` AND d.Statut = ?`;
        params.push(statut);
      }
      if (eleveId) {
        sql += ` AND d.EleveId = ?`;
        params.push(Number(eleveId));
      }
      if (classeId) {
        sql += ` AND pe.ClasseActuelleId = ?`;
        params.push(Number(classeId));
      }

      sql += ` ORDER BY d.DateDemande DESC`;

      const result = await query(sql, params);
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

/** Demande du tuteur. Sans `presenceId`, l'absence est annoncée à l'avance. */
router.post(
  '/justifications',
  exigerPermissions(PERMISSIONS.ABSENCES_JUSTIFIER),
  async (req, res, next) => {
    try {
      const { presenceId, eleveId, categorie, motif, dateDebut, dateFin, pieceJointeUrl, piece } =
        req.body || {};

      if (!eleveId || !categorie || !motif || !dateDebut || !dateFin) {
        return res.status(400).json({
          message: 'L’élève, la catégorie, le motif et les dates de début et de fin sont obligatoires.',
        });
      }

      if (!CATEGORIES_JUSTIFICATION.some((c) => c.cle === categorie)) {
        return res.status(400).json({ message: 'Catégorie de justification inconnue.' });
      }

      if (jour(dateFin) < jour(dateDebut)) {
        return res
          .status(400)
          .json({ message: 'La date de fin doit suivre la date de début.' });
      }

      if (pieceJointeUrl && !/^https?:\/\/\S+$/i.test(pieceJointeUrl)) {
        return res
          .status(400)
          .json({ message: 'Le lien de la pièce doit commencer par http:// ou https://.' });
      }
      const fichier = lirePiece(piece);

      const enfantRes = await query(
        `SELECT TOP (1) u.Id, u.Nom, u.Prenom
         FROM dbo.ParentEleve lien
         JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
         WHERE lien.ParentId = ? AND lien.EleveId = ? AND u.EtablissementId = ?`,
        [req.utilisateur.id, Number(eleveId), req.utilisateur.etablissementId]
      );
      const enfant = enfantRes.recordset[0];
      if (!enfant) {
        return res
          .status(403)
          .json({ message: 'Cet élève n’est pas rattaché à votre compte.' });
      }

      if (presenceId) {
        const presenceRes = await query(
          `SELECT TOP (1) p.Id
           FROM dbo.Presence p
           JOIN dbo.Classe c ON c.Id = p.ClasseId
           WHERE p.Id = ? AND p.EleveId = ? AND c.EtablissementId = ?`,
          [Number(presenceId), Number(eleveId), req.utilisateur.etablissementId]
        );
        if (!presenceRes.recordset[0]) {
          return res
            .status(404)
            .json({ message: 'Cette absence est introuvable pour cet élève.' });
        }

        const dejaRes = await query(
          `SELECT TOP (1) Id FROM dbo.DemandeJustification WHERE PresenceId = ?`,
          [Number(presenceId)]
        );
        if (dejaRes.recordset[0]) {
          return res
            .status(409)
            .json({ message: 'Une demande a déjà été déposée pour cette absence.' });
        }
      }

      const inserted = await query(
        `INSERT INTO dbo.DemandeJustification
           (PresenceId, EleveId, DemandeParId, Categorie, Motif, DateDebut, DateFin, PieceJointeUrl, Statut)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          presenceId ? Number(presenceId) : null,
          Number(eleveId),
          req.utilisateur.id,
          categorie,
          motif,
          jour(dateDebut),
          jour(dateFin),
          pieceJointeUrl || null,
          STATUTS_JUSTIFICATION.EN_ATTENTE,
        ]
      );

      if (fichier) {
        const demandeId = inserted.recordset[0].Id;
        try {
          await query(
            `INSERT INTO dbo.PieceJustificative (DemandeId, NomFichier, TypeMime, Taille, Contenu)
             VALUES (?, ?, ?, ?, ?)`,
            [demandeId, fichier.nom, fichier.type, fichier.taille, fichier.contenu]
          );
        } catch (err) {
          // Pas de demande enregistrée sans le fichier que le parent croit avoir envoyé.
          await query(`DELETE FROM dbo.DemandeJustification WHERE Id = ?`, [demandeId]);
          throw err;
        }
      }

      const ecole = await nomEtablissement(req.utilisateur.etablissementId);
      await notifierRoles(
        req.utilisateur.etablissementId,
        [ROLES.SECRETAIRE, ROLES.DIRECTEUR_DISCIPLINE],
        GABARITS.ABSENCE_CONSTATEE,
        {
          ecole,
          eleve: [enfant.Prenom, enfant.Nom].filter(Boolean).join(' '),
          date: jour(dateDebut),
          lienAction: '/absences',
        }
      );

      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

/** Fichier joint : pour les parents de l'élève et le personnel qui traite les demandes. */
router.get(
  '/justifications/:id/piece',
  exigerPermissions(PERMISSIONS.ABSENCES_JUSTIFIER, PERMISSIONS.ABSENCES_VALIDER),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'Identifiant de demande invalide.' });
      }
      let sql = `
        SELECT TOP (1) piece.NomFichier, piece.TypeMime, piece.Contenu
        FROM dbo.PieceJustificative piece
        JOIN dbo.DemandeJustification d ON d.Id = piece.DemandeId
        JOIN dbo.Utilisateur eleve ON eleve.Id = d.EleveId
        WHERE d.Id = ? AND eleve.EtablissementId = ?`;
      const params = [id, req.utilisateur.etablissementId];
      if (!peutValider(req.utilisateur)) {
        sql += ` AND EXISTS (SELECT 1 FROM dbo.ParentEleve lien
                             WHERE lien.EleveId = d.EleveId AND lien.ParentId = ?)`;
        params.push(req.utilisateur.id);
      }
      const piece = (await query(sql, params)).recordset[0];
      if (!piece) return res.status(404).json({ message: 'Pièce justificative introuvable.' });
      res.set({
        'Content-Type': piece.TypeMime,
        'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(piece.NomFichier)}`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      });
      return res.end(Buffer.from(piece.Contenu, 'base64'));
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/justifications/:id',
  exigerPermissions(PERMISSIONS.ABSENCES_VALIDER),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const { statut, commentaireEcole } = req.body || {};

      const statutsAdmis = [STATUTS_JUSTIFICATION.ACCEPTEE, STATUTS_JUSTIFICATION.REFUSEE];
      if (!statutsAdmis.includes(statut)) {
        return res
          .status(400)
          .json({ message: 'Le statut doit valoir « acceptee » ou « refusee ».' });
      }

      const demandeRes = await query(
        `SELECT TOP (1) d.*, eleve.Nom AS EleveNom, eleve.Prenom AS ElevePrenom
         FROM dbo.DemandeJustification d
         JOIN dbo.Utilisateur eleve ON eleve.Id = d.EleveId
         WHERE d.Id = ? AND eleve.EtablissementId = ?`,
        [id, req.utilisateur.etablissementId]
      );
      const demande = demandeRes.recordset[0];
      if (!demande) {
        return res.status(404).json({ message: 'Demande de justification introuvable.' });
      }

      const misAJour = await query(
        `UPDATE dbo.DemandeJustification
         SET Statut = ?, CommentaireEcole = ?, TraiteParId = ?, DateTraitement = SYSUTCDATETIME()
         OUTPUT INSERTED.*
         WHERE Id = ?`,
        [statut, commentaireEcole || null, req.utilisateur.id, id]
      );

      if (statut === STATUTS_JUSTIFICATION.ACCEPTEE && demande.PresenceId) {
        await query(
          `UPDATE dbo.Presence
           SET Statut = N'absent_justifie',
               StatutJustification = ?,
               JustifieeParId = ?,
               DateJustification = SYSUTCDATETIME(),
               Justificatif = ?
           WHERE Id = ?`,
          [
            STATUTS_JUSTIFICATION.ACCEPTEE,
            req.utilisateur.id,
            String(demande.Motif || '').slice(0, 300),
            demande.PresenceId,
          ]
        );
      }

      const ecole = await nomEtablissement(req.utilisateur.etablissementId);
      await notifierTuteursEleve(demande.EleveId, GABARITS.JUSTIFICATION_TRAITEE, {
        ecole,
        eleve: [demande.ElevePrenom, demande.EleveNom].filter(Boolean).join(' '),
        date: jour(demande.DateDebut),
        statut: statut === STATUTS_JUSTIFICATION.ACCEPTEE ? 'acceptée' : 'refusée',
        lienAction: '/absences',
      });

      return res.json(misAJour.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
