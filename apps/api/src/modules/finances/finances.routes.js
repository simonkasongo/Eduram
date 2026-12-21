import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions, exigerRoles } from '../../middleware/auth.js';
import {
  BANQUES_RDC,
  convertir,
  DEVISES,
  formaterMontant,
  GABARITS,
  libelleMethodePaiement,
  libelleOperateur,
  METHODES_PAIEMENT,
  normaliserTelephoneRdc,
  numeroRecu,
  OPERATEURS_MOBILE_MONEY,
  PERMISSIONS,
  ROLES,
  ROLES_GESTION_FINANCES,
  TAUX_USD_CDF_PAR_DEFAUT,
} from '@eduram/shared';
import { notifierTuteursEleve } from '../../services/notificationsSortantes.js';
import { estDoublon } from '../../db/erreursContraintes.js';

/** Numéro de reçu suivant de l'école pour l'année : EDU-2026-000042. */
async function prochainNumeroRecu(etablissementId, annee) {
  const prefixe = numeroRecu(annee, 0).slice(0, -6);
  const r = await query(
    `SELECT MAX(RecuNumero) AS Dernier FROM dbo.Paiement
     WHERE EtablissementId = ? AND RecuNumero LIKE ?`,
    [etablissementId, `${prefixe}%`]
  );
  const dernier = Number(String(r.recordset[0]?.Dernier || '').slice(prefixe.length)) || 0;
  return numeroRecu(annee, dernier + 1);
}

const router = Router();
router.use(authentifier);

const PERMISSIONS_LECTURE = [
  PERMISSIONS.FINANCES_READ,
  PERMISSIONS.FINANCES_READ_OWN,
  PERMISSIONS.FINANCES_MANAGE,
];

/** Arrondit comme `convertir` : deux décimales en USD, à l'unité en CDF. */
function arrondirMontant(montant, devise) {
  const valeur = Number(montant || 0);
  return devise === DEVISES.CDF ? Math.round(valeur) : Math.round(valeur * 100) / 100;
}

function deviseValide(devise) {
  return Object.values(DEVISES).includes(devise);
}

function jourIso(valeur) {
  if (!valeur) return '';
  if (valeur instanceof Date) return valeur.toISOString().slice(0, 10);
  return String(valeur).slice(0, 10);
}

function formaterJour(valeur) {
  const iso = jourIso(valeur);
  const [annee, mois, jour] = iso.split('-');
  return jour ? `${jour}/${mois}/${annee}` : iso || '—';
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

/** Dernier taux USD → CDF saisi par l'école, sinon la valeur indicative. */
async function lireTauxCourant(etablissementId) {
  const result = await query(
    `SELECT TOP (?) t.Id, t.Taux, t.DateEffet, u.Nom AS DefiniParNom, u.Prenom AS DefiniParPrenom
     FROM dbo.TauxChange t
     LEFT JOIN dbo.Utilisateur u ON u.Id = t.DefiniParId
     WHERE t.EtablissementId = ? AND t.DeviseSource = ? AND t.DeviseCible = ?
       AND t.DateEffet <= CONVERT(date, GETDATE())
     ORDER BY t.DateEffet DESC, t.Id DESC`,
    [1, etablissementId, DEVISES.USD, DEVISES.CDF]
  );

  const ligne = result.recordset[0];
  if (!ligne) {
    return {
      taux: TAUX_USD_CDF_PAR_DEFAUT,
      deviseSource: DEVISES.USD,
      deviseCible: DEVISES.CDF,
      dateEffet: null,
      valeurIndicative: true,
      definiPar: null,
    };
  }

  return {
    taux: Number(ligne.Taux),
    deviseSource: DEVISES.USD,
    deviseCible: DEVISES.CDF,
    dateEffet: jourIso(ligne.DateEffet),
    valeurIndicative: false,
    definiPar: [ligne.DefiniParPrenom, ligne.DefiniParNom].filter(Boolean).join(' ') || null,
  };
}

/**
 * Opérateurs de l'établissement. Une école qui n'a rien configuré reçoit
 * d'office le catalogue Mobile Money de la RDC, modifiable ensuite en base.
 */
async function lireOperateurs(etablissementId) {
  const sql = `SELECT Id, Cle, Libelle, NumeroMarchand, Devises, Actif, Ordre
               FROM dbo.OperateurPaiement
               WHERE EtablissementId = ?
               ORDER BY Ordre, Libelle`;

  let result = await query(sql, [etablissementId]);

  if (result.recordset.length === 0) {
    for (const [index, operateur] of OPERATEURS_MOBILE_MONEY.entries()) {
      await query(
        `INSERT INTO dbo.OperateurPaiement (EtablissementId, Cle, Libelle, Devises, Actif, Ordre)
         VALUES (?, ?, ?, ?, 1, ?)`,
        [etablissementId, operateur.cle, operateur.libelle, operateur.devises.join(','), index + 1]
      );
    }
    result = await query(sql, [etablissementId]);
  }

  return result.recordset.map((ligne) => ({
    id: ligne.Id,
    cle: ligne.Cle,
    libelle: ligne.Libelle,
    numeroMarchand: ligne.NumeroMarchand || null,
    devises: String(ligne.Devises || '')
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean),
    actif: Boolean(ligne.Actif),
    ordre: ligne.Ordre == null ? null : Number(ligne.Ordre),
  }));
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

      return res.json(
        result.recordset.map((facture) => ({
          ...facture,
          Devise: facture.Devise || DEVISES.USD,
          Paiements: parFacture.get(facture.Id) || [],
        }))
      );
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

router.get(
  '/operateurs',
  exigerPermissions(...PERMISSIONS_LECTURE, PERMISSIONS.FINANCES_PAY),
  async (req, res, next) => {
    try {
      const operateurs = await lireOperateurs(req.utilisateur.etablissementId);
      return res.json({
        operateurs,
        methodes: METHODES_PAIEMENT.map((m) => ({ ...m })),
        banques: BANQUES_RDC.map((b) => ({ ...b })),
        devises: Object.values(DEVISES),
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/taux',
  exigerPermissions(...PERMISSIONS_LECTURE, PERMISSIONS.FINANCES_PAY),
  async (req, res, next) => {
    try {
      return res.json(await lireTauxCourant(req.utilisateur.etablissementId));
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/taux',
  exigerPermissions(PERMISSIONS.FINANCES_MANAGE),
  async (req, res, next) => {
    try {
      const { taux, dateEffet } = req.body || {};
      const valeur = Number(taux);
      if (!Number.isFinite(valeur) || valeur <= 0) {
        return res.status(400).json({ message: 'Taux invalide : indiquez une valeur positive.' });
      }

      const jour = dateEffet ? jourIso(dateEffet) : null;
      if (jour && !/^\d{4}-\d{2}-\d{2}$/.test(jour)) {
        return res.status(400).json({ message: 'Date d’effet invalide (format AAAA-MM-JJ).' });
      }

      const params = [
        req.utilisateur.etablissementId,
        DEVISES.USD,
        DEVISES.CDF,
        Math.round(valeur * 10000) / 10000,
      ];
      if (jour) params.push(jour);
      params.push(req.utilisateur.id);

      const result = await query(
        `INSERT INTO dbo.TauxChange
           (EtablissementId, DeviseSource, DeviseCible, Taux, DateEffet, DefiniParId)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, ${jour ? '?' : 'CONVERT(date, GETDATE())'}, ?)`,
        params
      );

      const ligne = result.recordset[0];
      return res.status(201).json({
        id: ligne.Id,
        taux: Number(ligne.Taux),
        deviseSource: ligne.DeviseSource,
        deviseCible: ligne.DeviseCible,
        dateEffet: jourIso(ligne.DateEffet),
        valeurIndicative: false,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/paiements',
  exigerRoles(ROLES.PARENT, ...ROLES_GESTION_FINANCES),
  exigerPermissions(PERMISSIONS.FINANCES_PAY, PERMISSIONS.FINANCES_MANAGE),
  async (req, res, next) => {
    try {
      const {
        factureId,
        montant,
        devise,
        methode,
        operateur,
        numeroPayeur,
        reference,
      } = req.body || {};

      if (!factureId || montant === undefined || montant === null || montant === '') {
        return res.status(400).json({ message: 'factureId et montant requis.' });
      }

      const montantSaisi = Number(montant);
      if (!Number.isFinite(montantSaisi) || montantSaisi <= 0) {
        return res.status(400).json({ message: 'Le montant doit être strictement positif.' });
      }

      const factureRes = await query(
        `SELECT f.Id, f.EleveId, f.MontantDu, f.MontantPaye, f.Solde, f.Devise,
                fs.Libelle AS FraisLibelle, fs.EtablissementId
         FROM dbo.Facture f
         JOIN dbo.FraisScolaire fs ON fs.Id = f.FraisScolaireId
         WHERE f.Id = ? AND fs.EtablissementId = ?`,
        [Number(factureId), req.utilisateur.etablissementId]
      );
      const facture = factureRes.recordset[0];
      if (!facture) return res.status(404).json({ message: 'Facture introuvable.' });

      if (req.utilisateur.role === ROLES.PARENT) {
        const lien = await query(
          `SELECT 1 AS Autorise FROM dbo.ParentEleve WHERE ParentId = ? AND EleveId = ?`,
          [req.utilisateur.id, facture.EleveId]
        );
        if (lien.recordset.length === 0) {
          return res
            .status(403)
            .json({ message: 'Cette facture ne concerne aucun de vos enfants rattachés.' });
        }
      }

      const deviseFacture = facture.Devise || DEVISES.USD;
      const deviseSaisie = devise || deviseFacture;
      if (!deviseValide(deviseSaisie)) {
        return res.status(400).json({ message: 'Devise non prise en charge (USD ou CDF).' });
      }

      const methodeChoisie = methode || 'mobile_money';
      const definitionMethode = METHODES_PAIEMENT.find((m) => m.cle === methodeChoisie);
      if (!definitionMethode) {
        return res.status(400).json({ message: 'Méthode de paiement inconnue.' });
      }
      if (definitionMethode.exigeOperateur && !operateur) {
        return res.status(400).json({
          message: `Opérateur requis pour un paiement par ${definitionMethode.libelle.toLowerCase()}.`,
        });
      }

      let payeur = numeroPayeur ? String(numeroPayeur).trim() : null;
      if (methodeChoisie === 'mobile_money') {
        payeur = normaliserTelephoneRdc(numeroPayeur);
        if (!payeur) {
          return res.status(400).json({
            message: 'Numéro du payeur invalide : attendu un numéro congolais (ex. 0810000000).',
          });
        }
      }

      const tauxCourant = await lireTauxCourant(req.utilisateur.etablissementId);
      const conversion = deviseSaisie !== deviseFacture;
      const montantImpute = arrondirMontant(
        conversion
          ? convertir(montantSaisi, deviseSaisie, deviseFacture, tauxCourant.taux)
          : montantSaisi,
        deviseFacture
      );
      const tauxApplique = conversion ? tauxCourant.taux : null;

      if (montantImpute <= 0) {
        return res
          .status(400)
          .json({ message: 'Montant trop faible : la contre-valeur imputée serait nulle.' });
      }

      const soldeActuel = arrondirMontant(facture.Solde, deviseFacture);
      if (montantImpute > soldeActuel) {
        return res.status(400).json({
          message: conversion
            ? `${formaterMontant(montantSaisi, deviseSaisie)} équivaut à ${formaterMontant(
                montantImpute,
                deviseFacture
              )}, au-delà du solde restant de ${formaterMontant(soldeActuel, deviseFacture)}.`
            : `Montant supérieur au solde restant (${formaterMontant(soldeActuel, deviseFacture)}).`,
        });
      }

      // Le solde est débité en base, en une seule instruction et seulement s'il
      // couvre encore le montant : deux encaissements simultanés ne peuvent ni
      // s'écraser ni dépasser le solde.
      const debit = await query(
        `UPDATE dbo.Facture
         SET MontantPaye = MontantPaye + ?, Solde = Solde - ?
         OUTPUT INSERTED.Id
         WHERE Id = ? AND Solde >= ?`,
        [montantImpute, montantImpute, facture.Id, montantImpute]
      );
      if (!debit.recordset[0]) {
        return res.status(409).json({
          message: 'Le solde de cette facture vient de changer. Rechargez la page puis réessayez.',
        });
      }
      const recrediter = () =>
        query(
          `UPDATE dbo.Facture SET MontantPaye = MontantPaye - ?, Solde = Solde + ? WHERE Id = ?`,
          [montantImpute, montantImpute, facture.Id]
        );

      const annee = new Date().getFullYear();
      const insererPaiement = async (recu) =>
        query(
          `INSERT INTO dbo.Paiement
             (EtablissementId, FactureId, Montant, Devise, TauxApplique, MontantEquivalent, Methode,
              Operateur, NumeroPayeur, Reference, RecuNumero, Statut, EncaisseParId, DatePaiement)
           OUTPUT INSERTED.*
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, N'confirme', ?, CONVERT(date, GETDATE()))`,
          [
            req.utilisateur.etablissementId,
            facture.Id,
            arrondirMontant(montantSaisi, deviseSaisie),
            deviseSaisie,
            tauxApplique,
            montantImpute,
            methodeChoisie,
            operateur || null,
            payeur,
            reference ? String(reference).trim() : `REF-${Date.now()}`,
            recu,
            req.utilisateur.id,
          ]
        );

      // Deux encaissements simultanés peuvent viser le même numéro : l'index
      // unique en refuse un, qui reprend avec le numéro suivant.
      let paiementRes;
      for (let essai = 0; !paiementRes; essai += 1) {
        const recu = await prochainNumeroRecu(req.utilisateur.etablissementId, annee);
        try {
          paiementRes = await insererPaiement(recu);
        } catch (err) {
          if (essai >= 2 || !estDoublon(err, 'UX_Paiement_Recu')) {
            // Sans reçu, pas d'encaissement : le solde débité est rendu.
            await recrediter();
            throw err;
          }
        }
      }
      const paiement = paiementRes.recordset[0];

      const factureRes2 = await query(
        `UPDATE dbo.Facture
         SET Statut = CASE WHEN Solde <= 0 THEN N'solde'
                           WHEN MontantPaye > 0 THEN N'partiel'
                           ELSE N'impaye' END
         OUTPUT INSERTED.*
         WHERE Id = ?`,
        [facture.Id]
      );

      const etablissement = await query(`SELECT Nom FROM dbo.Etablissement WHERE Id = ?`, [
        req.utilisateur.etablissementId,
      ]);

      await notifierTuteursEleve(facture.EleveId, GABARITS.PAIEMENT_RECU, {
        montant: formaterMontant(montantSaisi, deviseSaisie),
        recu: paiement.RecuNumero,
        ecole: etablissement.recordset[0]?.Nom || 'Eduram',
        lienAction: '/finances',
      });

      return res.status(201).json({
        paiement,
        facture: factureRes2.recordset[0],
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/paiements/:id/recu',
  exigerPermissions(...PERMISSIONS_LECTURE, PERMISSIONS.FINANCES_PAY),
  async (req, res, next) => {
    try {
      if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        return res.status(403).json({ message: 'Accès refusé.' });
      }

      const result = await query(
        `SELECT p.*, f.Devise AS FactureDevise, f.MontantDu, f.Solde, f.EleveId,
                fs.Libelle AS FraisLibelle,
                u.Nom AS EleveNom, u.Postnom AS ElevePostnom, u.Prenom AS ElevePrenom,
                pe.Matricule, c.Nom AS ClasseNom,
                e.Nom AS EcoleNom, e.NumeroMinistere, e.Adresse, e.Commune, e.Ville,
                e.Province, e.Telephone AS EcoleTelephone,
                enc.Nom AS EncaisseurNom, enc.Prenom AS EncaisseurPrenom
         FROM dbo.Paiement p
         JOIN dbo.Facture f ON f.Id = p.FactureId
         JOIN dbo.FraisScolaire fs ON fs.Id = f.FraisScolaireId
         JOIN dbo.Utilisateur u ON u.Id = f.EleveId
         JOIN dbo.Etablissement e ON e.Id = fs.EtablissementId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = f.EleveId
         LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
         LEFT JOIN dbo.Utilisateur enc ON enc.Id = p.EncaisseParId
         WHERE p.Id = ? AND fs.EtablissementId = ?`,
        [Number(req.params.id), req.utilisateur.etablissementId]
      );

      const ligne = result.recordset[0];
      if (!ligne) return res.status(404).json({ message: 'Reçu introuvable.' });

      if (req.utilisateur.role === ROLES.PARENT) {
        const lien = await query(
          `SELECT 1 AS Autorise FROM dbo.ParentEleve WHERE ParentId = ? AND EleveId = ?`,
          [req.utilisateur.id, ligne.EleveId]
        );
        if (lien.recordset.length === 0) {
          return res.status(403).json({ message: 'Ce reçu ne concerne aucun de vos enfants.' });
        }
      } else if (req.utilisateur.role === ROLES.ELEVE && ligne.EleveId !== req.utilisateur.id) {
        return res.status(403).json({ message: 'Ce reçu ne vous concerne pas.' });
      }

      return res.type('html').send(documentRecu(ligne));
    } catch (err) {
      return next(err);
    }
  }
);

function echapper(valeur) {
  return String(valeur ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ligneRecu(intitule, valeur) {
  return `<tr><th>${echapper(intitule)}</th><td>${echapper(valeur)}</td></tr>`;
}

/** Reçu opposable, mis en page pour une impression sur demi-page A5. */
function documentRecu(ligne) {
  const deviseFacture = ligne.FactureDevise || DEVISES.USD;
  const devisePaiement = ligne.Devise || deviseFacture;
  const conversion = ligne.TauxApplique != null && devisePaiement !== deviseFacture;

  const eleve = [ligne.ElevePrenom, ligne.EleveNom, ligne.ElevePostnom].filter(Boolean).join(' ');
  const adresse = [ligne.Adresse, ligne.Commune, ligne.Ville, ligne.Province]
    .filter(Boolean)
    .join(', ');
  const encaisseur = [ligne.EncaisseurPrenom, ligne.EncaisseurNom].filter(Boolean).join(' ');

  const lignes = [
    ligneRecu('Élève', eleve || '—'),
    ligneRecu('Matricule', ligne.Matricule || '—'),
    ligneRecu('Classe', ligne.ClasseNom || '—'),
    ligneRecu('Frais', ligne.FraisLibelle || '—'),
    ligneRecu('Montant payé', formaterMontant(ligne.Montant, devisePaiement)),
  ];

  if (conversion) {
    lignes.push(
      ligneRecu('Taux appliqué', `1 USD = ${Number(ligne.TauxApplique).toLocaleString('fr-CD')} FC`),
      ligneRecu(
        'Contre-valeur imputée',
        formaterMontant(ligne.MontantEquivalent, deviseFacture)
      )
    );
  }

  lignes.push(
    ligneRecu(
      'Méthode',
      ligne.Operateur
        ? `${libelleMethodePaiement(ligne.Methode)} — ${libelleOperateur(ligne.Operateur)}`
        : libelleMethodePaiement(ligne.Methode)
    )
  );

  if (ligne.NumeroPayeur) lignes.push(ligneRecu('Numéro du payeur', ligne.NumeroPayeur));

  lignes.push(
    ligneRecu('Référence', ligne.Reference || '—'),
    ligneRecu('Solde restant', formaterMontant(ligne.Solde, deviseFacture))
  );

  if (encaisseur) lignes.push(ligneRecu('Encaissé par', encaisseur));

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Reçu ${echapper(ligne.RecuNumero || ligne.Id)}</title>
<style>
  @page { size: A5; margin: 10mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 11pt;
    color: #121826;
  }
  .recu { max-width: 128mm; margin: 0 auto; }
  .entete {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10mm;
    border-bottom: 1.5pt solid #0a3a6b;
    padding-bottom: 4mm;
  }
  .ecole-nom { font-size: 13pt; font-weight: 700; color: #0a3a6b; margin: 0; }
  .ecole-detail { margin: 1mm 0 0; font-size: 8.5pt; color: #5c6678; line-height: 1.35; }
  .recu-bloc { text-align: right; white-space: nowrap; }
  .recu-titre {
    margin: 0;
    font-size: 10pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #0a3a6b;
  }
  .recu-numero { margin: 1mm 0 0; font-size: 12pt; font-weight: 700; }
  .recu-date { margin: 1mm 0 0; font-size: 8.5pt; color: #5c6678; }
  table { width: 100%; border-collapse: collapse; margin-top: 5mm; }
  th, td { padding: 1.8mm 0; border-bottom: 0.4pt solid #d8e0e6; text-align: left; vertical-align: top; }
  th { width: 42%; font-weight: 600; color: #5c6678; font-size: 9.5pt; }
  td { font-weight: 600; }
  tr:last-child th, tr:last-child td { border-bottom: none; }
  .signatures { display: flex; justify-content: space-between; gap: 12mm; margin-top: 12mm; }
  .signature { flex: 1; }
  .signature-trait { border-top: 0.6pt solid #121826; padding-top: 1.5mm; font-size: 8.5pt; color: #5c6678; }
  .cachet {
    width: 34mm;
    height: 22mm;
    border: 0.6pt dashed #b8c4cf;
    border-radius: 2mm;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 8pt;
    color: #b8c4cf;
  }
  .pied {
    margin-top: 8mm;
    padding-top: 2mm;
    border-top: 0.4pt solid #d8e0e6;
    font-size: 7.5pt;
    color: #5c6678;
    text-align: center;
  }
</style>
</head>
<body>
  <div class="recu">
    <header class="entete">
      <div>
        <p class="ecole-nom">${echapper(ligne.EcoleNom)}</p>
        <p class="ecole-detail">
          N° d'agrément : ${echapper(ligne.NumeroMinistere || '—')}<br />
          ${echapper(adresse || '—')}<br />
          Tél. : ${echapper(ligne.EcoleTelephone || '—')}
        </p>
      </div>
      <div class="recu-bloc">
        <p class="recu-titre">Reçu de paiement</p>
        <p class="recu-numero">${echapper(ligne.RecuNumero || `#${ligne.Id}`)}</p>
        <p class="recu-date">Le ${echapper(formaterJour(ligne.DatePaiement))}</p>
      </div>
    </header>

    <table>
      <tbody>
        ${lignes.join('\n        ')}
      </tbody>
    </table>

    <div class="signatures">
      <div class="signature">
        <div class="signature-trait">Signature du caissier</div>
      </div>
      <div class="signature">
        <div class="signature-trait">Signature du payeur</div>
      </div>
      <div class="cachet">Cachet de l'école</div>
    </div>

    <p class="pied">Document généré par Eduram — à conserver comme preuve de paiement.</p>
  </div>
</body>
</html>`;
}

export default router;
