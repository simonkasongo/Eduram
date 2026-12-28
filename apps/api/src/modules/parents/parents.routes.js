import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { notifierDansApplication, notifierRoles } from '../../services/notificationsSortantes.js';
import { CANAUX, GABARITS, PERMISSIONS, ROLES, composerMessage } from '@eduram/shared';

const router = Router();
router.use(authentifier);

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

const SELECT_ENFANTS = `
  SELECT u.Id, u.Nom, u.Postnom, u.Prenom,
         pe.Matricule, pe.DateNaissance, pe.StatutScolaire,
         c.Nom AS ClasseNom, c.Niveau,
         lien.LienParente, retrait.DateDemande AS RetraitDemandeLe
  FROM dbo.ParentEleve lien
  JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
  JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
  LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
  LEFT JOIN dbo.DemandeRetraitEnfant retrait
    ON retrait.ParentId = lien.ParentId AND retrait.EleveId = lien.EleveId
   AND retrait.Statut = N'en_attente'
  WHERE lien.ParentId = ? AND u.EtablissementId = ?`;

router.get(
  '/mes-enfants',
  exigerPermissions(PERMISSIONS.ENFANTS_RATTACHER),
  async (req, res, next) => {
    try {
      const result = await query(`${SELECT_ENFANTS} ORDER BY u.Nom, u.Prenom`, [
        req.utilisateur.id,
        req.utilisateur.etablissementId,
      ]);
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * Rattachement d'un enfant au compte du tuteur.
 * Le matricule circule sur les bulletins et les fiches : il ne suffit pas à
 * prouver le lien, la date de naissance sert de second facteur.
 */
router.post(
  '/rattachements',
  exigerPermissions(PERMISSIONS.ENFANTS_RATTACHER),
  async (req, res, next) => {
    try {
      const { matricule, dateNaissance } = req.body || {};
      if (!matricule || !dateNaissance) {
        return res.status(400).json({
          message: 'Le matricule et la date de naissance de l’élève sont obligatoires.',
        });
      }

      const eleveRes = await query(
        `SELECT TOP (1) u.Id, pe.DateNaissance, pe.TuteurLienParente
         FROM dbo.ProfilEleve pe
         JOIN dbo.Utilisateur u ON u.Id = pe.UtilisateurId
         WHERE pe.Matricule = ? AND u.EtablissementId = ?`,
        [String(matricule).trim(), req.utilisateur.etablissementId]
      );

      const eleve = eleveRes.recordset[0];
      if (!eleve) {
        return res.status(404).json({
          message: 'Aucun élève ne porte ce matricule dans votre établissement.',
        });
      }

      if (!eleve.DateNaissance) {
        return res.status(400).json({
          message:
            'La date de naissance de cet élève n’est pas enregistrée : demandez le rattachement au secrétariat.',
        });
      }

      if (jour(eleve.DateNaissance) !== jour(dateNaissance)) {
        return res.status(400).json({
          message: 'La date de naissance ne correspond pas à ce matricule.',
        });
      }

      const dejaRes = await query(
        `SELECT TOP (1) EleveId FROM dbo.ParentEleve WHERE ParentId = ? AND EleveId = ?`,
        [req.utilisateur.id, eleve.Id]
      );
      if (dejaRes.recordset[0]) {
        return res.status(409).json({ message: 'Cet élève est déjà rattaché à votre compte.' });
      }

      await query(
        `INSERT INTO dbo.ParentEleve (ParentId, EleveId, LienParente)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?)`,
        [req.utilisateur.id, eleve.Id, eleve.TuteurLienParente || 'tuteur']
      );

      await query(
        `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId)
         VALUES (?, N'rattachement_enfant', N'eleve', ?)`,
        [req.utilisateur.id, String(eleve.Id)]
      );

      const enfantRes = await query(`${SELECT_ENFANTS} AND u.Id = ?`, [
        req.utilisateur.id,
        req.utilisateur.etablissementId,
        eleve.Id,
      ]);
      return res.status(201).json(enfantRes.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

const nomComplet = (p) => [p.Prenom, p.Postnom, p.Nom].filter(Boolean).join(' ');

async function nomEcole(etablissementId) {
  const r = await query(`SELECT TOP (1) Nom FROM dbo.Etablissement WHERE Id = ?`, [etablissementId]);
  return r.recordset[0]?.Nom || 'Eduram';
}

/**
 * Retrait d'un enfant : le parent en fait la demande, l'enfant reste rattaché
 * tant que l'administration ne l'a pas acceptée.
 */
router.post(
  '/retraits',
  exigerPermissions(PERMISSIONS.ENFANTS_RATTACHER),
  async (req, res, next) => {
    try {
      const { id, etablissementId } = req.utilisateur;
      const eleveId = Number(req.body?.eleveId);
      const motif = String(req.body?.motif || '').trim().slice(0, 500) || null;
      if (!Number.isInteger(eleveId) || eleveId <= 0) {
        return res.status(400).json({ message: 'Identifiant d’élève invalide.' });
      }

      const enfant = (
        await query(`${SELECT_ENFANTS} AND u.Id = ?`, [id, etablissementId, eleveId])
      ).recordset[0];
      if (!enfant) {
        return res.status(404).json({ message: 'Ce rattachement n’existe pas sur votre compte.' });
      }
      if (enfant.RetraitDemandeLe) {
        return res.status(409).json({
          message: 'Une demande de retrait est déjà en cours d’examen pour cet enfant.',
        });
      }

      await query(
        `INSERT INTO dbo.DemandeRetraitEnfant (ParentId, EleveId, Motif) VALUES (?, ?, ?)`,
        [id, eleveId, motif]
      );
      const parent = (
        await query(`SELECT Nom, Postnom, Prenom FROM dbo.Utilisateur WHERE Id = ?`, [id])
      ).recordset[0];
      await notifierRoles(
        etablissementId,
        [ROLES.SECRETAIRE, ROLES.PREFET_ETUDES, ROLES.DIRECTEUR],
        GABARITS.RETRAIT_DEMANDE,
        {
          ecole: await nomEcole(etablissementId),
          eleve: nomComplet(enfant),
          parent: nomComplet(parent),
          lienAction: '/administration/comptes?onglet=retraits',
        }
      );

      const aJour = await query(`${SELECT_ENFANTS} AND u.Id = ?`, [id, etablissementId, eleveId]);
      return res.status(201).json(aJour.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

const GESTION_RETRAITS = [PERMISSIONS.ELEVES_WRITE, PERMISSIONS.USERS_MANAGE];

const SELECT_RETRAITS = `
  SELECT d.Id, d.ParentId, d.EleveId, d.Motif, d.Statut, d.DateDemande,
         eleve.Nom AS EleveNom, eleve.Postnom AS ElevePostnom, eleve.Prenom AS ElevePrenom,
         pe.Matricule, c.Nom AS ClasseNom, lien.LienParente,
         parent.Nom AS ParentNom, parent.Postnom AS ParentPostnom, parent.Prenom AS ParentPrenom,
         parent.Telephone AS ParentTelephone
  FROM dbo.DemandeRetraitEnfant d
  JOIN dbo.Utilisateur eleve ON eleve.Id = d.EleveId
  JOIN dbo.Utilisateur parent ON parent.Id = d.ParentId
  JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = d.EleveId
  LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
  LEFT JOIN dbo.ParentEleve lien ON lien.ParentId = d.ParentId AND lien.EleveId = d.EleveId
  WHERE eleve.EtablissementId = ? AND d.Statut = N'en_attente'`;

/** Demandes de retrait en attente, pour l'administration. */
router.get('/retraits', exigerPermissions(...GESTION_RETRAITS), async (req, res, next) => {
  try {
    const r = await query(`${SELECT_RETRAITS} ORDER BY d.DateDemande`, [
      req.utilisateur.etablissementId,
    ]);
    return res.json(r.recordset);
  } catch (err) {
    return next(err);
  }
});

router.put('/retraits/:id', exigerPermissions(...GESTION_RETRAITS), async (req, res, next) => {
  try {
    const { etablissementId } = req.utilisateur;
    const id = Number(req.params.id);
    const statut = req.body?.statut;
    const commentaire = String(req.body?.commentaire || '').trim().slice(0, 300) || null;
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Identifiant de demande invalide.' });
    }
    if (!['acceptee', 'refusee'].includes(statut)) {
      return res.status(400).json({ message: 'Acceptez ou refusez la demande.' });
    }
    const demande = (await query(`${SELECT_RETRAITS} AND d.Id = ?`, [etablissementId, id]))
      .recordset[0];
    if (!demande) {
      return res.status(404).json({ message: 'Demande introuvable ou déjà traitée.' });
    }

    // Le lien d'abord : en cas de panne, la demande reste en attente et se rejoue.
    if (statut === 'acceptee') {
      await query(`DELETE FROM dbo.ParentEleve WHERE ParentId = ? AND EleveId = ?`, [
        demande.ParentId,
        demande.EleveId,
      ]);
    }
    await query(
      `UPDATE dbo.DemandeRetraitEnfant
       SET Statut = ?, CommentaireEcole = ?, TraiteParId = ?, DateTraitement = SYSUTCDATETIME()
       WHERE Id = ?`,
      [statut, commentaire, req.utilisateur.id, id]
    );
    await query(
      `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId)
       VALUES (?, ?, N'eleve', ?)`,
      [
        req.utilisateur.id,
        statut === 'acceptee' ? 'retrait_enfant_accepte' : 'retrait_enfant_refuse',
        String(demande.EleveId),
      ]
    );
    await notifierDansApplication({
      utilisateurId: demande.ParentId,
      type: GABARITS.RETRAIT_TRAITE,
      contenu: composerMessage(
        GABARITS.RETRAIT_TRAITE,
        {
          ecole: await nomEcole(etablissementId),
          eleve: [demande.ElevePrenom, demande.ElevePostnom, demande.EleveNom]
            .filter(Boolean)
            .join(' '),
          statut: statut === 'acceptee' ? 'acceptée' : 'refusée',
          commentaire,
        },
        CANAUX.WHATSAPP
      ),
      lienAction: '/mes-enfants',
    });
    return res.json({ id, statut });
  } catch (err) {
    return next(err);
  }
});

export default router;
