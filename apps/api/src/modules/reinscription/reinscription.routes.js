import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { exigerModule } from '../../services/configurationModules.js';
import { notifierTuteursEleve } from '../../services/notificationsSortantes.js';
import {
  GABARITS,
  MODULES,
  PERMISSIONS,
  STATUTS_REINSCRIPTION,
} from '@eduram/shared';

const router = Router();
router.use(authentifier);
router.use(exigerModule(MODULES.REINSCRIPTION));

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

function peutGerer(utilisateur) {
  return (utilisateur.permissions || []).includes(PERMISSIONS.REINSCRIPTION_MANAGE);
}

function nomComplet(prenom, nom) {
  return [prenom, nom].filter(Boolean).join(' ');
}

async function nomEtablissement(etablissementId) {
  const result = await query(`SELECT TOP (1) Nom FROM dbo.Etablissement WHERE Id = ?`, [
    etablissementId,
  ]);
  return result.recordset[0]?.Nom || 'Eduram';
}

async function anneeDeLEtablissement(anneeScolaireId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) Id, Libelle FROM dbo.AnneeScolaire WHERE Id = ? AND EtablissementId = ?`,
    [Number(anneeScolaireId), etablissementId]
  );
  return result.recordset[0] || null;
}

async function campagneDeLEtablissement(campagneId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) * FROM dbo.CampagneReinscription WHERE Id = ? AND EtablissementId = ?`,
    [Number(campagneId), etablissementId]
  );
  return result.recordset[0] || null;
}

/** Une campagne n'accepte les confirmations que dans sa fenêtre d'ouverture. */
function campagneOuverte(campagne) {
  if (!campagne || campagne.Statut !== 'ouverte') return false;
  const aujourdhui = jour(new Date());
  return jour(campagne.DateOuverture) <= aujourdhui && aujourdhui <= jour(campagne.DateFermeture);
}

router.get(
  '/campagnes',
  exigerPermissions(PERMISSIONS.REINSCRIPTION_MANAGE),
  async (req, res, next) => {
    try {
      const result = await query(
        `SELECT c.Id, c.Libelle, c.AnneeScolaireSourceId, c.AnneeScolaireCibleId,
                c.DateOuverture, c.DateFermeture, c.MessageAccueil, c.Statut,
                source.Libelle AS AnneeSourceLibelle,
                cible.Libelle AS AnneeCibleLibelle,
                (SELECT COUNT(*) FROM dbo.DemandeReinscription d
                  WHERE d.CampagneId = c.Id) AS NbDemandes,
                (SELECT COUNT(*) FROM dbo.DemandeReinscription d
                  WHERE d.CampagneId = c.Id AND d.Statut = N'en_attente') AS NbEnAttente,
                (SELECT COUNT(*) FROM dbo.DemandeReinscription d
                  WHERE d.CampagneId = c.Id AND d.Statut = N'confirmee') AS NbConfirmees,
                (SELECT COUNT(*) FROM dbo.DemandeReinscription d
                  WHERE d.CampagneId = c.Id AND d.Statut = N'validee') AS NbValidees,
                (SELECT COUNT(*) FROM dbo.DemandeReinscription d
                  WHERE d.CampagneId = c.Id AND d.Statut = N'refusee') AS NbRefusees,
                (SELECT COUNT(*) FROM dbo.DemandeReinscription d
                  WHERE d.CampagneId = c.Id AND d.Statut = N'abandon') AS NbAbandons
         FROM dbo.CampagneReinscription c
         JOIN dbo.AnneeScolaire source ON source.Id = c.AnneeScolaireSourceId
         JOIN dbo.AnneeScolaire cible ON cible.Id = c.AnneeScolaireCibleId
         WHERE c.EtablissementId = ?
         ORDER BY c.DateOuverture DESC`,
        [req.utilisateur.etablissementId]
      );

      const annees = await query(
        `SELECT Id, Libelle, DateDebut, DateFin, Statut
         FROM dbo.AnneeScolaire
         WHERE EtablissementId = ?
         ORDER BY DateDebut DESC`,
        [req.utilisateur.etablissementId]
      );

      return res.json({
        campagnes: result.recordset,
        annees: annees.recordset,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/campagnes',
  exigerPermissions(PERMISSIONS.REINSCRIPTION_MANAGE),
  async (req, res, next) => {
    try {
      const {
        anneeScolaireSourceId,
        anneeScolaireCibleId,
        libelle,
        dateOuverture,
        dateFermeture,
        messageAccueil,
      } = req.body || {};

      if (
        !anneeScolaireSourceId ||
        !anneeScolaireCibleId ||
        !libelle ||
        !dateOuverture ||
        !dateFermeture
      ) {
        return res.status(400).json({
          message:
            'Les années source et cible, le libellé et les dates d’ouverture et de fermeture sont obligatoires.',
        });
      }

      if (Number(anneeScolaireSourceId) === Number(anneeScolaireCibleId)) {
        return res
          .status(400)
          .json({ message: 'L’année cible doit être différente de l’année source.' });
      }

      if (jour(dateFermeture) < jour(dateOuverture)) {
        return res
          .status(400)
          .json({ message: 'La date de fermeture doit suivre la date d’ouverture.' });
      }

      const source = await anneeDeLEtablissement(
        anneeScolaireSourceId,
        req.utilisateur.etablissementId
      );
      const cible = await anneeDeLEtablissement(
        anneeScolaireCibleId,
        req.utilisateur.etablissementId
      );
      if (!source || !cible) {
        return res
          .status(404)
          .json({ message: 'Année scolaire introuvable pour votre établissement.' });
      }

      const inserted = await query(
        `INSERT INTO dbo.CampagneReinscription
           (EtablissementId, AnneeScolaireSourceId, AnneeScolaireCibleId, Libelle,
            DateOuverture, DateFermeture, MessageAccueil, Statut, CreeParId)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, ?, ?, ?, N'ouverte', ?)`,
        [
          req.utilisateur.etablissementId,
          Number(anneeScolaireSourceId),
          Number(anneeScolaireCibleId),
          libelle,
          jour(dateOuverture),
          jour(dateFermeture),
          messageAccueil || null,
          req.utilisateur.id,
        ]
      );

      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * Ouvre la campagne aux tuteurs : une demande par élève encore inscrit dans
 * l'année source. Le lancement peut être rejoué sans créer de doublon, la
 * contrainte UQ_DemRe portant sur campagne + élève.
 */
router.post(
  '/campagnes/:id/lancement',
  exigerPermissions(PERMISSIONS.REINSCRIPTION_MANAGE),
  async (req, res, next) => {
    try {
      const campagne = await campagneDeLEtablissement(
        req.params.id,
        req.utilisateur.etablissementId
      );
      if (!campagne) {
        return res.status(404).json({ message: 'Campagne de réinscription introuvable.' });
      }

      const eleves = await query(
        `SELECT DISTINCT u.Id AS EleveId, u.Nom, u.Prenom
         FROM dbo.Inscription i
         JOIN dbo.Utilisateur u ON u.Id = i.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
         WHERE i.AnneeScolaireId = ?
           AND i.Statut = N'inscrit'
           AND u.EtablissementId = ?
           AND u.StatutCompte = N'actif'
           AND (pe.StatutScolaire IS NULL OR pe.StatutScolaire = N'actif')
           AND NOT EXISTS (
             SELECT 1 FROM dbo.DemandeReinscription d
             WHERE d.CampagneId = ? AND d.EleveId = u.Id
           )
         ORDER BY u.Nom, u.Prenom`,
        [campagne.AnneeScolaireSourceId, req.utilisateur.etablissementId, campagne.Id]
      );

      const ecole = await nomEtablissement(req.utilisateur.etablissementId);
      let demandesCreees = 0;
      let tuteursPrevenus = 0;

      for (const eleve of eleves.recordset) {
        const inseree = await query(
          `INSERT INTO dbo.DemandeReinscription (CampagneId, EleveId, ParentId, Statut)
           OUTPUT INSERTED.Id
           SELECT ?, ?, (SELECT TOP (1) ParentId FROM dbo.ParentEleve WHERE EleveId = ?), ?
           WHERE NOT EXISTS (
             SELECT 1 FROM dbo.DemandeReinscription
             WHERE CampagneId = ? AND EleveId = ?
           )`,
          [
            campagne.Id,
            eleve.EleveId,
            eleve.EleveId,
            STATUTS_REINSCRIPTION.EN_ATTENTE,
            campagne.Id,
            eleve.EleveId,
          ]
        );

        if (!inseree.recordset[0]) continue;
        demandesCreees += 1;

        tuteursPrevenus += await notifierTuteursEleve(
          eleve.EleveId,
          GABARITS.REINSCRIPTION_OUVERTE,
          {
            ecole,
            eleve: nomComplet(eleve.Prenom, eleve.Nom),
            dateFermeture: jour(campagne.DateFermeture),
            lienAction: '/reinscription',
          }
        );
      }

      return res.json({ demandesCreees, tuteursPrevenus });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/demandes',
  exigerPermissions(PERMISSIONS.REINSCRIPTION_SUBMIT, PERMISSIONS.REINSCRIPTION_MANAGE),
  async (req, res, next) => {
    try {
      const { campagneId, statut } = req.query;

      let sql = `
        SELECT d.Id, d.CampagneId, d.EleveId, d.ClasseSouhaiteeId, d.Statut, d.DateDemande,
               d.CommentaireParent, d.CommentaireEcole, d.TuteurTelephone, d.TuteurEmail,
               d.AdresseMiseAJour, d.InscriptionId,
               eleve.Nom AS EleveNom, eleve.Prenom AS ElevePrenom,
               pe.Matricule,
               actuelle.Nom AS ClasseActuelleNom,
               souhaitee.Nom AS ClasseSouhaiteeNom,
               camp.Libelle AS CampagneLibelle, camp.DateFermeture, camp.MessageAccueil,
               camp.AnneeScolaireCibleId
        FROM dbo.DemandeReinscription d
        JOIN dbo.CampagneReinscription camp ON camp.Id = d.CampagneId
        JOIN dbo.Utilisateur eleve ON eleve.Id = d.EleveId
        LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = d.EleveId
        LEFT JOIN dbo.Classe actuelle ON actuelle.Id = pe.ClasseActuelleId
        LEFT JOIN dbo.Classe souhaitee ON souhaitee.Id = d.ClasseSouhaiteeId
        WHERE camp.EtablissementId = ?`;
      const params = [req.utilisateur.etablissementId];

      if (!peutGerer(req.utilisateur)) {
        sql += `
          AND EXISTS (
            SELECT 1 FROM dbo.ParentEleve lien
            WHERE lien.EleveId = d.EleveId AND lien.ParentId = ?
          )
          AND camp.Statut = N'ouverte'
          AND CONVERT(date, GETDATE()) BETWEEN camp.DateOuverture AND camp.DateFermeture`;
        params.push(req.utilisateur.id);
      }

      if (campagneId) {
        sql += ` AND d.CampagneId = ?`;
        params.push(Number(campagneId));
      }
      if (statut) {
        sql += ` AND d.Statut = ?`;
        params.push(statut);
      }

      sql += ` ORDER BY camp.DateFermeture DESC, eleve.Nom, eleve.Prenom`;

      const demandes = await query(sql, params);

      // Le tuteur n'a pas accès à /etablissements/classes : les classes ouvertes
      // à la réinscription voyagent donc avec les demandes.
      const classes = await query(
        `SELECT c.Id, c.Nom, c.Niveau, c.AnneeScolaireId
         FROM dbo.Classe c
         WHERE c.EtablissementId = ?
           AND c.AnneeScolaireId IN (
             SELECT AnneeScolaireCibleId FROM dbo.CampagneReinscription WHERE EtablissementId = ?
           )
         ORDER BY c.Niveau, c.Nom`,
        [req.utilisateur.etablissementId, req.utilisateur.etablissementId]
      );

      return res.json({
        demandes: demandes.recordset,
        classes: classes.recordset,
      });
    } catch (err) {
      return next(err);
    }
  }
);

/** Confirmation du tuteur : poursuite de la scolarité ou départ annoncé. */
router.post(
  '/demandes/:id/confirmation',
  exigerPermissions(PERMISSIONS.REINSCRIPTION_SUBMIT),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const {
        classeSouhaiteeId,
        commentaireParent,
        tuteurTelephone,
        tuteurEmail,
        adresseMiseAJour,
        poursuit,
      } = req.body || {};

      if (typeof poursuit !== 'boolean') {
        return res.status(400).json({
          message: 'Indiquez si l’élève poursuit sa scolarité dans l’établissement.',
        });
      }

      const demandeRes = await query(
        `SELECT TOP (1) d.*, camp.EtablissementId, camp.Statut AS CampagneStatut,
                camp.DateOuverture, camp.DateFermeture, camp.AnneeScolaireCibleId
         FROM dbo.DemandeReinscription d
         JOIN dbo.CampagneReinscription camp ON camp.Id = d.CampagneId
         WHERE d.Id = ? AND camp.EtablissementId = ?`,
        [id, req.utilisateur.etablissementId]
      );
      const demande = demandeRes.recordset[0];
      if (!demande) {
        return res.status(404).json({ message: 'Demande de réinscription introuvable.' });
      }

      const lien = await query(
        `SELECT TOP (1) EleveId FROM dbo.ParentEleve WHERE ParentId = ? AND EleveId = ?`,
        [req.utilisateur.id, demande.EleveId]
      );
      if (!lien.recordset[0]) {
        return res
          .status(403)
          .json({ message: 'Cet élève n’est pas rattaché à votre compte.' });
      }

      if (
        !campagneOuverte({
          Statut: demande.CampagneStatut,
          DateOuverture: demande.DateOuverture,
          DateFermeture: demande.DateFermeture,
        })
      ) {
        return res
          .status(409)
          .json({ message: 'La campagne de réinscription est fermée.' });
      }

      const dejaTraitee = [
        STATUTS_REINSCRIPTION.VALIDEE,
        STATUTS_REINSCRIPTION.REFUSEE,
      ].includes(demande.Statut);
      if (dejaTraitee) {
        return res
          .status(409)
          .json({ message: 'Cette demande a déjà été traitée par l’école.' });
      }

      let classeRetenue = null;
      if (poursuit && classeSouhaiteeId) {
        const classe = await query(
          `SELECT TOP (1) Id FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
          [Number(classeSouhaiteeId), req.utilisateur.etablissementId]
        );
        if (!classe.recordset[0]) {
          return res
            .status(404)
            .json({ message: 'Classe souhaitée introuvable pour cet établissement.' });
        }
        classeRetenue = Number(classeSouhaiteeId);
      }

      const misAJour = await query(
        `UPDATE dbo.DemandeReinscription
         SET Statut = ?, ParentId = ?, ClasseSouhaiteeId = ?, CommentaireParent = ?,
             TuteurTelephone = ?, TuteurEmail = ?, AdresseMiseAJour = ?,
             DateDemande = SYSUTCDATETIME()
         OUTPUT INSERTED.*
         WHERE Id = ?`,
        [
          poursuit ? STATUTS_REINSCRIPTION.CONFIRMEE : STATUTS_REINSCRIPTION.ABANDON,
          req.utilisateur.id,
          classeRetenue,
          commentaireParent || null,
          tuteurTelephone || null,
          tuteurEmail || null,
          adresseMiseAJour || null,
          id,
        ]
      );

      return res.json(misAJour.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

/** Décision de l'école. La validation crée l'inscription de l'année cible. */
router.put(
  '/demandes/:id',
  exigerPermissions(PERMISSIONS.REINSCRIPTION_MANAGE),
  async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const { statut, classeSouhaiteeId, commentaireEcole } = req.body || {};

      const statutsAdmis = [STATUTS_REINSCRIPTION.VALIDEE, STATUTS_REINSCRIPTION.REFUSEE];
      if (!statutsAdmis.includes(statut)) {
        return res
          .status(400)
          .json({ message: 'Le statut doit valoir « validee » ou « refusee ».' });
      }

      const demandeRes = await query(
        `SELECT TOP (1) d.*, camp.AnneeScolaireCibleId, camp.EtablissementId,
                eleve.Nom AS EleveNom, eleve.Prenom AS ElevePrenom
         FROM dbo.DemandeReinscription d
         JOIN dbo.CampagneReinscription camp ON camp.Id = d.CampagneId
         JOIN dbo.Utilisateur eleve ON eleve.Id = d.EleveId
         WHERE d.Id = ? AND camp.EtablissementId = ?`,
        [id, req.utilisateur.etablissementId]
      );
      const demande = demandeRes.recordset[0];
      if (!demande) {
        return res.status(404).json({ message: 'Demande de réinscription introuvable.' });
      }

      if (statut === STATUTS_REINSCRIPTION.REFUSEE) {
        const refusee = await query(
          `UPDATE dbo.DemandeReinscription
           SET Statut = ?, CommentaireEcole = ?, TraiteParId = ?, DateTraitement = SYSUTCDATETIME()
           OUTPUT INSERTED.*
           WHERE Id = ?`,
          [statut, commentaireEcole || null, req.utilisateur.id, id]
        );
        return res.json(refusee.recordset[0]);
      }

      if (demande.Statut === STATUTS_REINSCRIPTION.VALIDEE && demande.InscriptionId) {
        return res.status(409).json({
          message: 'Cette demande est déjà validée : l’inscription a été créée.',
        });
      }

      const classeId = Number(classeSouhaiteeId || demande.ClasseSouhaiteeId || 0);
      if (!classeId) {
        return res
          .status(400)
          .json({ message: 'Choisissez la classe d’affectation avant de valider.' });
      }

      const classeRes = await query(
        `SELECT TOP (1) Id, Nom FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
        [classeId, req.utilisateur.etablissementId]
      );
      const classe = classeRes.recordset[0];
      if (!classe) {
        return res
          .status(404)
          .json({ message: 'Classe d’affectation introuvable pour cet établissement.' });
      }

      const inscription = await query(
        `INSERT INTO dbo.Inscription (EleveId, ClasseId, AnneeScolaireId, DateInscription, Statut)
         OUTPUT INSERTED.Id
         VALUES (?, ?, ?, CONVERT(date, GETDATE()), N'inscrit')`,
        [demande.EleveId, classeId, demande.AnneeScolaireCibleId]
      );
      const inscriptionId = inscription.recordset[0]?.Id ?? null;

      await query(
        `UPDATE dbo.ProfilEleve
         SET ClasseActuelleId = ?,
             TuteurTelephone = COALESCE(?, TuteurTelephone),
             TuteurEmail = COALESCE(?, TuteurEmail),
             TuteurAdresse = COALESCE(?, TuteurAdresse)
         WHERE UtilisateurId = ?`,
        [
          classeId,
          demande.TuteurTelephone || null,
          demande.TuteurEmail || null,
          demande.AdresseMiseAJour || null,
          demande.EleveId,
        ]
      );

      const misAJour = await query(
        `UPDATE dbo.DemandeReinscription
         SET Statut = ?, ClasseSouhaiteeId = ?, CommentaireEcole = ?, InscriptionId = ?,
             TraiteParId = ?, DateTraitement = SYSUTCDATETIME()
         OUTPUT INSERTED.*
         WHERE Id = ?`,
        [statut, classeId, commentaireEcole || null, inscriptionId, req.utilisateur.id, id]
      );

      const ecole = await nomEtablissement(req.utilisateur.etablissementId);
      await notifierTuteursEleve(demande.EleveId, GABARITS.REINSCRIPTION_VALIDEE, {
        ecole,
        eleve: nomComplet(demande.ElevePrenom, demande.EleveNom),
        classe: classe.Nom,
        lienAction: '/reinscription',
      });

      return res.json(misAJour.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
