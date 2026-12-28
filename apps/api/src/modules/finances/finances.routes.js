import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import { DEVISES, PERMISSIONS, ROLES, ROLES_GESTION_FINANCES } from '@eduram/shared';
import { rendreRecu } from './recu.js';
import { estMinervalAnnuel, repartirMinerval } from './tranches.js';

/*
 * Finances : consultation seule. La plateforme expose les factures, les
 * paiements déjà enregistrés et les soldes ; elle n'enregistre pas
 * d'encaissement (le paiement en ligne viendra dans un module ultérieur).
 */

const router = Router();
router.use(authentifier);

const PERMISSIONS_LECTURE = [
  PERMISSIONS.FINANCES_READ,
  PERMISSIONS.FINANCES_READ_OWN,
  PERMISSIONS.FINANCES_MANAGE,
];

function jourIso(valeur) {
  if (!valeur) return '';
  if (valeur instanceof Date) return valeur.toISOString().slice(0, 10);
  return String(valeur).slice(0, 10);
}

/**
 * Portée des lectures. L'établissement est toujours filtré : un tuteur peut
 * avoir des enfants dans plusieurs écoles servies par la même plateforme.
 */
function porteeFactures(utilisateur) {
  const conditions = ['fs.EtablissementId = ?'];
  const params = [utilisateur.etablissementId];

  if (utilisateur.role === ROLES.ELEVE) {
    conditions.push('f.EleveId = ?');
    params.push(utilisateur.id);
  } else if (utilisateur.role === ROLES.PARENT) {
    conditions.push(
      'EXISTS (SELECT 1 FROM dbo.ParentEleve lien WHERE lien.EleveId = f.EleveId AND lien.ParentId = ?)'
    );
    params.push(utilisateur.id);
  }

  return { clause: conditions.join(' AND '), params };
}


router.get(
  '/factures',
  exigerPermissions(...PERMISSIONS_LECTURE),
  async (req, res, next) => {
    try {
      if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        return res.status(403).json({ message: 'Module finances non accessible aux enseignants.' });
      }

      const portee = porteeFactures(req.utilisateur);
      // Facultatif : les factures d'un seul élève, toujours dans la portée du rôle.
      if (req.query.eleveId) {
        const eleveId = Number(req.query.eleveId);
        if (!Number.isInteger(eleveId) || eleveId <= 0) {
          return res.status(400).json({ message: 'Identifiant d’élève invalide.' });
        }
        portee.clause += ' AND f.EleveId = ?';
        portee.params.push(eleveId);
      }

      const result = await query(
        `SELECT f.*, fs.Libelle AS FraisLibelle, fs.EtablissementId,
                u.Nom AS EleveNom, u.Prenom AS ElevePrenom, u.Postnom AS ElevePostnom,
                pe.Matricule
         FROM dbo.Facture f
         JOIN dbo.FraisScolaire fs ON fs.Id = f.FraisScolaireId
         JOIN dbo.Utilisateur u ON u.Id = f.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = f.EleveId
         WHERE ${portee.clause}
         ORDER BY f.DateEcheance, f.Id`,
        portee.params
      );

      const paiements = await query(
        `SELECT p.Id, p.FactureId, p.Montant, p.Devise, p.TauxApplique, p.MontantEquivalent,
                p.Methode, p.Operateur, p.NumeroPayeur, p.Reference, p.RecuNumero,
                p.Statut, p.DatePaiement
         FROM dbo.Paiement p
         JOIN dbo.Facture f ON f.Id = p.FactureId
         JOIN dbo.FraisScolaire fs ON fs.Id = f.FraisScolaireId
         WHERE ${portee.clause}
         ORDER BY p.DatePaiement DESC, p.Id DESC`,
        portee.params
      );

      const parFacture = new Map();
      for (const paiement of paiements.recordset) {
        const liste = parFacture.get(paiement.FactureId) || [];
        liste.push(paiement);
        parFacture.set(paiement.FactureId, liste);
      }

      const trimestres = await query(
        `SELECT p.AnneeScolaireId, p.Numero, p.DateFin
         FROM dbo.Periode p
         JOIN dbo.AnneeScolaire an ON an.Id = p.AnneeScolaireId
         WHERE an.EtablissementId = ? AND p.Type = N'trimestre'`,
        [req.utilisateur.etablissementId]
      );

      return res.json(
        result.recordset.map((facture) => ({
          ...facture,
          // Le minerval de l'année se paie en trois trimestres.
          Tranches: estMinervalAnnuel(facture.FraisLibelle)
            ? repartirMinerval(
                facture,
                trimestres.recordset.filter((t) => t.AnneeScolaireId === facture.AnneeScolaireId)
              )
            : null,
          Devise: facture.Devise || DEVISES.USD,
          Paiements: parFacture.get(facture.Id) || [],
        }))
      );
    } catch (err) {
      return next(err);
    }
  }
);

/** Reçu imprimable d'un paiement confirmé, dans la même portée que les factures. */
router.get(
  '/paiements/:id/recu',
  exigerPermissions(...PERMISSIONS_LECTURE),
  async (req, res, next) => {
    try {
      if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        return res.status(403).json({ message: 'Module finances non accessible aux enseignants.' });
      }
      const paiementId = Number(req.params.id);
      if (!Number.isInteger(paiementId) || paiementId <= 0) {
        return res.status(400).json({ message: 'Identifiant de paiement invalide.' });
      }

      const portee = porteeFactures(req.utilisateur);
      const result = await query(
        `SELECT TOP (1) p.RecuNumero, p.DatePaiement, p.Montant, p.Devise, p.TauxApplique,
                p.MontantEquivalent, p.Methode, p.Operateur, p.Reference,
                f.MontantDu, f.Solde, f.Devise AS FactureDevise,
                fs.Libelle AS FraisLibelle, an.Libelle AS AnneeLibelle,
                u.Nom AS EleveNom, u.Prenom AS ElevePrenom, u.Postnom AS ElevePostnom,
                pe.Matricule, cl.Nom AS ClasseNom,
                enc.Nom AS EncaisseNom, enc.Prenom AS EncaissePrenom,
                e.Nom AS EcoleNom, e.NumeroMinistere AS EcoleNumero, e.Adresse AS EcoleAdresse,
                e.Commune AS EcoleCommune, e.Ville AS EcoleVille,
                e.Telephone AS EcoleTelephone, e.Email AS EcoleEmail
         FROM dbo.Paiement p
         JOIN dbo.Facture f ON f.Id = p.FactureId
         JOIN dbo.FraisScolaire fs ON fs.Id = f.FraisScolaireId
         JOIN dbo.AnneeScolaire an ON an.Id = f.AnneeScolaireId
         JOIN dbo.Etablissement e ON e.Id = fs.EtablissementId
         JOIN dbo.Utilisateur u ON u.Id = f.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
         LEFT JOIN dbo.Inscription i ON i.EleveId = u.Id AND i.AnneeScolaireId = f.AnneeScolaireId
         LEFT JOIN dbo.Classe cl ON cl.Id = i.ClasseId
         LEFT JOIN dbo.Utilisateur enc ON enc.Id = p.EncaisseParId
         WHERE p.Id = ? AND p.Statut = N'confirme' AND p.RecuNumero IS NOT NULL
           AND ${portee.clause}`,
        [paiementId, ...portee.params]
      );
      const paiement = result.recordset[0];
      if (!paiement) return res.status(404).json({ message: 'Reçu introuvable.' });

      return res.type('html').send(rendreRecu(paiement));
    } catch (err) {
      return next(err);
    }
  }
);

/** État de compte agrégé par élève + filtres. */
router.get(
  '/etat-comptes',
  exigerPermissions(...PERMISSIONS_LECTURE),
  async (req, res, next) => {
    try {
      if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }

      const {
        nom,
        prenom,
        postnom,
        classeId,
        option,
        statut,
        matricule,
      } = req.query;

      let sql = `
        SELECT u.Id AS EleveId, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.OptionScolaire,
               c.Id AS ClasseId, c.Nom AS ClasseNom, c.Niveau,
               COALESCE(f.Devise, N'USD') AS Devise,
               COALESCE(SUM(f.MontantDu), 0) AS MontantDu,
               COALESCE(SUM(f.MontantPaye), 0) AS MontantPaye,
               COALESCE(SUM(f.Solde), 0) AS Solde,
               CASE
                 WHEN COALESCE(SUM(f.Solde), 0) = 0 THEN N'solde'
                 WHEN COALESCE(SUM(f.MontantPaye), 0) = 0 THEN N'impaye'
                 ELSE N'partiel'
               END AS StatutCompte
        FROM dbo.Utilisateur u
        JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
        LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
        LEFT JOIN dbo.Facture f ON f.EleveId = u.Id
        WHERE u.Role = N'eleve' AND u.EtablissementId = ?`;
      const params = [req.utilisateur.etablissementId];

      if (req.utilisateur.role === ROLES.ELEVE) {
        sql += ` AND u.Id = ?`;
        params.push(req.utilisateur.id);
      } else if (req.utilisateur.role === ROLES.PARENT) {
        sql += ` AND EXISTS (SELECT 1 FROM dbo.ParentEleve lien WHERE lien.EleveId = u.Id AND lien.ParentId = ?)`;
        params.push(req.utilisateur.id);
      }

      if (nom) {
        sql += ` AND u.Nom LIKE ?`;
        params.push(`%${nom}%`);
      }
      if (prenom) {
        sql += ` AND u.Prenom LIKE ?`;
        params.push(`%${prenom}%`);
      }
      if (postnom) {
        sql += ` AND u.Postnom LIKE ?`;
        params.push(`%${postnom}%`);
      }
      if (classeId) {
        sql += ` AND pe.ClasseActuelleId = ?`;
        params.push(Number(classeId));
      }
      if (option) {
        sql += ` AND pe.OptionScolaire LIKE ?`;
        params.push(`%${option}%`);
      }
      if (matricule) {
        sql += ` AND pe.Matricule LIKE ?`;
        params.push(`%${matricule}%`);
      }

      sql += `
        GROUP BY u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.OptionScolaire,
                 c.Id, c.Nom, c.Niveau, COALESCE(f.Devise, N'USD')`;
      // Une ligne par élève et par devise : additionner des USD et des CDF
      // n'aurait pas de sens, chaque devise a son propre solde et son statut.

      if (statut) {
        sql = `SELECT * FROM (${sql}) x WHERE x.StatutCompte = ?`;
        params.push(statut);
      }

      sql += ` ORDER BY Nom, Prenom, Devise DESC`;
      const result = await query(sql, params);
      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/abonnement',
  exigerRoles(...ROLES_GESTION_FINANCES),
  exigerPermissions(PERMISSIONS.FINANCES_MANAGE, PERMISSIONS.FINANCES_READ),
  async (req, res, next) => {
    try {
      const result = await query(
        `SELECT TOP 1 * FROM dbo.AbonnementPlateforme WHERE EtablissementId = ?`,
        [req.utilisateur.etablissementId]
      );
      return res.json(result.recordset[0] || null);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
