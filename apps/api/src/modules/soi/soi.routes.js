import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import {
  CATEGORIES_SOI,
  GABARITS,
  GRAVITE_CATEGORIE,
  MODULES,
  PERMISSIONS,
  RESULTATS_INTERVENTION,
  ROLES,
  TYPES_INTERVENTION,
  libelleCategorieSoi,
} from '@eduram/shared';
import { exigerModule } from '../../services/configurationModules.js';
import { notifierTuteursEleve } from '../../services/notificationsSortantes.js';
import {
  evaluerProtocoles,
  initialiserDescripteurs,
  initialiserProtocoles,
} from './protocoles.service.js';

const router = Router();
router.use(authentifier);
router.use(exigerModule(MODULES.DISCIPLINE));

const CATEGORIES = Object.values(CATEGORIES_SOI);
const CLES_TYPES = TYPES_INTERVENTION.map((t) => t.cle);
const CLES_RESULTATS = RESULTATS_INTERVENTION.map((r) => r.cle);
const RESULTAT_EN_COURS = 'en_cours';
const GRAVITE_A_SUIVRE = 3;

function aujourdhui() {
  return new Date().toISOString().slice(0, 10);
}

function dateIlYaJours(jours) {
  const date = new Date();
  date.setDate(date.getDate() - jours);
  return date.toISOString().slice(0, 10);
}

function nombreOuDefaut(valeur, defaut, maximum) {
  const nombre = Number(valeur);
  if (!Number.isFinite(nombre) || nombre <= 0) return defaut;
  return maximum ? Math.min(nombre, maximum) : nombre;
}

function placeholders(liste) {
  return liste.map(() => '?').join(', ');
}

/** Classes dont l'enseignant a la charge : titulariat ou attribution de cours. */
async function classesDeLEnseignant(enseignantId, etablissementId) {
  const result = await query(
    `SELECT DISTINCT c.Id
     FROM dbo.Classe c
     LEFT JOIN dbo.AttributionCours ac ON ac.ClasseId = c.Id
     WHERE c.EtablissementId = ? AND (ac.EnseignantId = ? OR c.TitulaireId = ?)`,
    [etablissementId, enseignantId, enseignantId]
  );
  return result.recordset.map((row) => row.Id);
}

function selectObservations(avecTop = false) {
  return `SELECT ${avecTop ? 'TOP (?) ' : ''}o.Id, o.EleveId, o.DescripteurId, o.ClasseId,
            o.DateObservation, o.Lieu, o.Commentaire, o.PartageParent, o.PartageEleve,
            o.DateCreation,
            eleve.Prenom AS ElevePrenom, eleve.Nom AS EleveNom,
            cl.Nom AS ClasseNom,
            d.Libelle AS DescripteurLibelle, d.Categorie AS Categorie, d.Gravite AS Gravite,
            auteur.Prenom AS AuteurPrenom, auteur.Nom AS AuteurNom
     FROM dbo.Observation o
     JOIN dbo.Utilisateur eleve ON eleve.Id = o.EleveId
     JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
     JOIN dbo.Utilisateur auteur ON auteur.Id = o.AuteurId
     LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = o.EleveId
     LEFT JOIN dbo.Classe cl ON cl.Id = COALESCE(o.ClasseId, pe.ClasseActuelleId)`;
}

function selectInterventions(avecTop = false) {
  return `SELECT ${avecTop ? 'TOP (?) ' : ''}i.Id, i.EleveId, i.ObservationId, i.Type, i.Libelle,
            i.Description, i.DateIntervention, i.Resultat, i.PartageParent, i.DateCreation,
            eleve.Prenom AS ElevePrenom, eleve.Nom AS EleveNom,
            cl.Nom AS ClasseNom,
            d.Libelle AS DescripteurLibelle,
            auteur.Prenom AS AuteurPrenom, auteur.Nom AS AuteurNom
     FROM dbo.Intervention i
     JOIN dbo.Utilisateur eleve ON eleve.Id = i.EleveId
     JOIN dbo.Utilisateur auteur ON auteur.Id = i.AuteurId
     LEFT JOIN dbo.Observation o ON o.Id = i.ObservationId
     LEFT JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
     LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = i.EleveId
     LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId`;
}

/**
 * Portée de lecture. L'élève et le tuteur ne voient que ce qui leur a été
 * explicitement partagé ; l'enseignant, ses classes et ses propres saisies ;
 * la direction et le directeur de discipline, tout l'établissement.
 */
async function restrictionObservations(utilisateur) {
  if (utilisateur.role === ROLES.ELEVE) {
    return { conditions: ['o.EleveId = ?', 'o.PartageEleve = 1'], params: [utilisateur.id] };
  }
  if (utilisateur.role === ROLES.PARENT) {
    return {
      conditions: [
        'o.PartageParent = 1',
        `EXISTS (SELECT 1 FROM dbo.ParentEleve lien
                 WHERE lien.EleveId = o.EleveId AND lien.ParentId = ?)`,
      ],
      params: [utilisateur.id],
    };
  }
  if (utilisateur.role === ROLES.ENSEIGNANT) {
    const classes = await classesDeLEnseignant(utilisateur.id, utilisateur.etablissementId);
    if (classes.length === 0) {
      return { conditions: ['o.AuteurId = ?'], params: [utilisateur.id] };
    }
    return {
      conditions: [
        `(COALESCE(o.ClasseId, pe.ClasseActuelleId) IN (${placeholders(classes)})
          OR o.AuteurId = ?)`,
      ],
      params: [...classes, utilisateur.id],
    };
  }
  return { conditions: [], params: [] };
}

async function restrictionInterventions(utilisateur) {
  if (utilisateur.role === ROLES.ELEVE) {
    return { conditions: ['i.EleveId = ?', 'i.PartageParent = 1'], params: [utilisateur.id] };
  }
  if (utilisateur.role === ROLES.PARENT) {
    return {
      conditions: [
        'i.PartageParent = 1',
        `EXISTS (SELECT 1 FROM dbo.ParentEleve lien
                 WHERE lien.EleveId = i.EleveId AND lien.ParentId = ?)`,
      ],
      params: [utilisateur.id],
    };
  }
  if (utilisateur.role === ROLES.ENSEIGNANT) {
    const classes = await classesDeLEnseignant(utilisateur.id, utilisateur.etablissementId);
    if (classes.length === 0) {
      return { conditions: ['i.AuteurId = ?'], params: [utilisateur.id] };
    }
    return {
      conditions: [`(pe.ClasseActuelleId IN (${placeholders(classes)}) OR i.AuteurId = ?)`],
      params: [...classes, utilisateur.id],
    };
  }
  return { conditions: [], params: [] };
}

/** Classes sur lesquelles porte un portrait : null = tout l'établissement. */
async function classesDuPortrait(utilisateur, classeIdDemandee) {
  const demandee = Number(classeIdDemandee) || null;
  if (utilisateur.role === ROLES.ENSEIGNANT) {
    const siennes = await classesDeLEnseignant(utilisateur.id, utilisateur.etablissementId);
    if (demandee) return siennes.filter((id) => id === demandee);
    return siennes;
  }
  return demandee ? [demandee] : null;
}

async function lireObservation(id, etablissementId) {
  const result = await query(
    `${selectObservations()} WHERE o.Id = ? AND eleve.EtablissementId = ?`,
    [id, etablissementId]
  );
  return result.recordset[0] || null;
}

async function lireEleve(eleveId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) u.Id, u.Prenom, u.Nom, u.Postnom, pe.Matricule, pe.ClasseActuelleId,
            cl.Nom AS ClasseNom, e.Nom AS EcoleNom
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
     LEFT JOIN dbo.Etablissement e ON e.Id = u.EtablissementId
     WHERE u.Id = ? AND u.EtablissementId = ?`,
    [eleveId, etablissementId]
  );
  return result.recordset[0] || null;
}

/* ------------------------------------------------------------------ */
/* Banque de descripteurs                                              */
/* ------------------------------------------------------------------ */

router.get(
  '/descripteurs',
  exigerPermissions(PERMISSIONS.SOI_READ, PERMISSIONS.SOI_READ_OWN, PERMISSIONS.SOI_WRITE),
  async (req, res, next) => {
    try {
      const lire = () =>
        query(
          `SELECT Id, EtablissementId, Categorie, Libelle, Gravite, Actif
           FROM dbo.DescripteurSOI
           WHERE Actif = 1 AND (EtablissementId = ? OR EtablissementId IS NULL)
           ORDER BY Gravite, Libelle`,
          [req.utilisateur.etablissementId]
        );

      let result = await lire();
      const aSaBanque = result.recordset.some((d) => d.EtablissementId != null);
      if (!aSaBanque) {
        await initialiserDescripteurs(req.utilisateur.etablissementId);
        result = await lire();
      }

      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/descripteurs',
  exigerPermissions(PERMISSIONS.SOI_MANAGE),
  async (req, res, next) => {
    try {
      const { categorie, libelle } = req.body || {};
      if (!categorie || !libelle) {
        return res.status(400).json({ message: 'categorie et libelle requis.' });
      }
      if (!CATEGORIES.includes(categorie)) {
        return res.status(400).json({ message: 'Catégorie inconnue.' });
      }

      const insere = await query(
        `INSERT INTO dbo.DescripteurSOI (EtablissementId, Categorie, Libelle, Gravite, Actif)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, 1)`,
        [
          req.utilisateur.etablissementId,
          categorie,
          String(libelle).trim().slice(0, 200),
          GRAVITE_CATEGORIE[categorie] || 1,
        ]
      );

      return res.status(201).json(insere.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

/* ------------------------------------------------------------------ */
/* Observations                                                        */
/* ------------------------------------------------------------------ */

router.get(
  '/observations',
  exigerPermissions(PERMISSIONS.SOI_READ, PERMISSIONS.SOI_READ_OWN, PERMISSIONS.SOI_WRITE),
  async (req, res, next) => {
    try {
      const limite = nombreOuDefaut(req.query.limite, 200, 500);
      const conditions = ['eleve.EtablissementId = ?'];
      const params = [req.utilisateur.etablissementId];

      const portee = await restrictionObservations(req.utilisateur);
      conditions.push(...portee.conditions);
      params.push(...portee.params);

      if (req.query.eleveId) {
        conditions.push('o.EleveId = ?');
        params.push(Number(req.query.eleveId));
      }
      if (req.query.classeId) {
        conditions.push('COALESCE(o.ClasseId, pe.ClasseActuelleId) = ?');
        params.push(Number(req.query.classeId));
      }
      if (req.query.categorie) {
        conditions.push('d.Categorie = ?');
        params.push(req.query.categorie);
      }
      if (req.query.depuis) {
        conditions.push('o.DateObservation >= ?');
        params.push(req.query.depuis);
      }

      const result = await query(
        `${selectObservations(true)}
         WHERE ${conditions.join(' AND ')}
         ORDER BY o.DateObservation DESC, o.Id DESC`,
        [limite, ...params]
      );

      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/observations', exigerPermissions(PERMISSIONS.SOI_WRITE), async (req, res, next) => {
  try {
    const {
      eleveId,
      descripteurId,
      classeId,
      dateObservation,
      lieu,
      commentaire,
      partageParent,
      partageEleve,
    } = req.body || {};

    if (!eleveId || !descripteurId) {
      return res.status(400).json({ message: 'eleveId et descripteurId requis.' });
    }

    const eleve = await lireEleve(eleveId, req.utilisateur.etablissementId);
    if (!eleve) {
      return res.status(404).json({ message: 'Élève introuvable dans cet établissement.' });
    }

    const descripteur = await query(
      `SELECT TOP (1) Id, Categorie, Libelle, Gravite
       FROM dbo.DescripteurSOI
       WHERE Id = ? AND Actif = 1 AND (EtablissementId = ? OR EtablissementId IS NULL)`,
      [descripteurId, req.utilisateur.etablissementId]
    );
    if (descripteur.recordset.length === 0) {
      return res.status(400).json({ message: 'Descripteur inconnu ou inactif.' });
    }

    const insere = await query(
      `INSERT INTO dbo.Observation
         (EleveId, DescripteurId, AuteurId, ClasseId, DateObservation, Lieu, Commentaire,
          PartageParent, PartageEleve)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eleve.Id,
        descripteurId,
        req.utilisateur.id,
        Number(classeId) || eleve.ClasseActuelleId || null,
        dateObservation || aujourdhui(),
        lieu ? String(lieu).slice(0, 80) : null,
        commentaire || null,
        partageParent ? 1 : 0,
        partageEleve ? 1 : 0,
      ]
    );

    const observationId = insere.recordset[0]?.Id;
    const observation = await lireObservation(observationId, req.utilisateur.etablissementId);

    const declenchements = await evaluerProtocoles({
      eleveId: eleve.Id,
      observationId,
      etablissementId: req.utilisateur.etablissementId,
    });

    if (partageParent) {
      await notifierTuteursEleve(eleve.Id, GABARITS.OBSERVATION_PARTAGEE, {
        eleve: [eleve.Prenom, eleve.Nom].filter(Boolean).join(' '),
        categorie: libelleCategorieSoi(descripteur.recordset[0].Categorie),
        ecole: eleve.EcoleNom || 'Eduram',
        lienAction: '/discipline',
      });
    }

    return res.status(201).json({ observation, declenchements });
  } catch (err) {
    return next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Interventions                                                       */
/* ------------------------------------------------------------------ */

router.get(
  '/interventions',
  exigerPermissions(PERMISSIONS.SOI_READ, PERMISSIONS.SOI_READ_OWN, PERMISSIONS.SOI_WRITE),
  async (req, res, next) => {
    try {
      const limite = nombreOuDefaut(req.query.limite, 200, 500);
      const conditions = ['eleve.EtablissementId = ?'];
      const params = [req.utilisateur.etablissementId];

      const portee = await restrictionInterventions(req.utilisateur);
      conditions.push(...portee.conditions);
      params.push(...portee.params);

      if (req.query.eleveId) {
        conditions.push('i.EleveId = ?');
        params.push(Number(req.query.eleveId));
      }
      if (req.query.observationId) {
        conditions.push('i.ObservationId = ?');
        params.push(Number(req.query.observationId));
      }

      const result = await query(
        `${selectInterventions(true)}
         WHERE ${conditions.join(' AND ')}
         ORDER BY i.DateIntervention DESC, i.Id DESC`,
        [limite, ...params]
      );

      return res.json(result.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.post('/interventions', exigerPermissions(PERMISSIONS.SOI_WRITE), async (req, res, next) => {
  try {
    const {
      eleveId,
      observationId,
      type,
      libelle,
      description,
      dateIntervention,
      resultat,
      partageParent,
    } = req.body || {};

    if (!eleveId || !type || !libelle) {
      return res.status(400).json({ message: 'eleveId, type et libelle requis.' });
    }
    if (!CLES_TYPES.includes(type)) {
      return res.status(400).json({ message: 'Type d’intervention inconnu.' });
    }
    if (resultat && !CLES_RESULTATS.includes(resultat)) {
      return res.status(400).json({ message: 'Résultat inconnu.' });
    }

    const eleve = await lireEleve(eleveId, req.utilisateur.etablissementId);
    if (!eleve) {
      return res.status(404).json({ message: 'Élève introuvable dans cet établissement.' });
    }

    if (observationId) {
      const rattachement = await query(
        `SELECT TOP (1) o.Id
         FROM dbo.Observation o
         JOIN dbo.Utilisateur u ON u.Id = o.EleveId
         WHERE o.Id = ? AND o.EleveId = ? AND u.EtablissementId = ?`,
        [observationId, eleve.Id, req.utilisateur.etablissementId]
      );
      if (rattachement.recordset.length === 0) {
        return res.status(400).json({ message: 'Observation introuvable pour cet élève.' });
      }
    }

    const insere = await query(
      `INSERT INTO dbo.Intervention
         (EleveId, ObservationId, AuteurId, Type, Libelle, Description, DateIntervention,
          Resultat, PartageParent)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        eleve.Id,
        Number(observationId) || null,
        req.utilisateur.id,
        type,
        String(libelle).slice(0, 200),
        description || null,
        dateIntervention || aujourdhui(),
        resultat || RESULTAT_EN_COURS,
        partageParent ? 1 : 0,
      ]
    );

    const relecture = await query(
      `${selectInterventions()} WHERE i.Id = ? AND eleve.EtablissementId = ?`,
      [insere.recordset[0]?.Id, req.utilisateur.etablissementId]
    );

    return res.status(201).json(relecture.recordset[0] || null);
  } catch (err) {
    return next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Portrait                                                            */
/* ------------------------------------------------------------------ */

router.get(
  '/tableau-de-bord',
  exigerPermissions(PERMISSIONS.SOI_READ),
  async (req, res, next) => {
    try {
      const depuis = req.query.depuis || dateIlYaJours(30);
      const classes = await classesDuPortrait(req.utilisateur, req.query.classeId);

      const vide = {
        parCategorie: CATEGORIES.map((categorie) => ({ categorie, nombre: 0 })),
        parClasse: [],
        elevesAsuivre: [],
        interventionsEnCours: 0,
        declenchementsNonTraites: 0,
      };
      if (classes && classes.length === 0) return res.json(vide);

      const filtreClasseObservation = classes
        ? ` AND COALESCE(o.ClasseId, pe.ClasseActuelleId) IN (${placeholders(classes)})`
        : '';
      const filtreClasseEleve = classes
        ? ` AND pe.ClasseActuelleId IN (${placeholders(classes)})`
        : '';
      const paramsClasses = classes || [];

      const baseObservations = `FROM dbo.Observation o
         JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
         JOIN dbo.Utilisateur eleve ON eleve.Id = o.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = o.EleveId
         WHERE eleve.EtablissementId = ? AND o.DateObservation >= ?${filtreClasseObservation}`;

      const parCategorie = await query(
        `SELECT d.Categorie AS Categorie, COUNT(*) AS Nombre
         ${baseObservations}
         GROUP BY d.Categorie`,
        [req.utilisateur.etablissementId, depuis, ...paramsClasses]
      );

      const parClasse = await query(
        `SELECT cl.Id AS ClasseId, cl.Nom AS ClasseNom,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS Positifs,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS ASurveiller,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS AModifier,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS Graves,
                COUNT(*) AS Total
         FROM dbo.Observation o
         JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
         JOIN dbo.Utilisateur eleve ON eleve.Id = o.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = o.EleveId
         JOIN dbo.Classe cl ON cl.Id = COALESCE(o.ClasseId, pe.ClasseActuelleId)
         WHERE eleve.EtablissementId = ? AND o.DateObservation >= ?${filtreClasseObservation}
         GROUP BY cl.Id, cl.Nom
         ORDER BY Graves DESC, Total DESC`,
        [
          CATEGORIES_SOI.POSITIF,
          CATEGORIES_SOI.A_SURVEILLER,
          CATEGORIES_SOI.A_MODIFIER,
          CATEGORIES_SOI.GRAVE,
          req.utilisateur.etablissementId,
          depuis,
          ...paramsClasses,
        ]
      );

      const elevesAsuivre = await query(
        `SELECT TOP (?) eleve.Id AS EleveId, eleve.Prenom AS ElevePrenom, eleve.Nom AS EleveNom,
                cl.Nom AS ClasseNom,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS Positifs,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS ASurveiller,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS AModifier,
                SUM(CASE WHEN d.Categorie = ? THEN 1 ELSE 0 END) AS Graves,
                SUM(CASE WHEN d.Gravite >= ? THEN 1 ELSE 0 END) AS Sensibles,
                COUNT(*) AS Total
         FROM dbo.Observation o
         JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
         JOIN dbo.Utilisateur eleve ON eleve.Id = o.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = o.EleveId
         LEFT JOIN dbo.Classe cl ON cl.Id = COALESCE(o.ClasseId, pe.ClasseActuelleId)
         WHERE eleve.EtablissementId = ? AND o.DateObservation >= ?${filtreClasseObservation}
         GROUP BY eleve.Id, eleve.Prenom, eleve.Nom, cl.Nom
         HAVING SUM(CASE WHEN d.Gravite >= ? THEN 1 ELSE 0 END) > 0
         ORDER BY Sensibles DESC, Total DESC`,
        [
          10,
          CATEGORIES_SOI.POSITIF,
          CATEGORIES_SOI.A_SURVEILLER,
          CATEGORIES_SOI.A_MODIFIER,
          CATEGORIES_SOI.GRAVE,
          GRAVITE_A_SUIVRE,
          req.utilisateur.etablissementId,
          depuis,
          ...paramsClasses,
          GRAVITE_A_SUIVRE,
        ]
      );

      const interventions = await query(
        `SELECT COUNT(*) AS Nombre
         FROM dbo.Intervention i
         JOIN dbo.Utilisateur eleve ON eleve.Id = i.EleveId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = i.EleveId
         WHERE eleve.EtablissementId = ? AND i.Resultat = ?${filtreClasseEleve}`,
        [req.utilisateur.etablissementId, RESULTAT_EN_COURS, ...paramsClasses]
      );

      const alertes = await query(
        `SELECT COUNT(*) AS Nombre
         FROM dbo.DeclenchementProtocole dp
         JOIN dbo.ProtocoleAlerte p ON p.Id = dp.ProtocoleId
         LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = dp.EleveId
         WHERE p.EtablissementId = ? AND dp.Traite = 0${filtreClasseEleve}`,
        [req.utilisateur.etablissementId, ...paramsClasses]
      );

      const comptesParCategorie = new Map(
        parCategorie.recordset.map((row) => [row.Categorie, Number(row.Nombre || 0)])
      );

      return res.json({
        parCategorie: CATEGORIES.map((categorie) => ({
          categorie,
          nombre: comptesParCategorie.get(categorie) || 0,
        })),
        parClasse: parClasse.recordset.map((row) => ({
          classeId: row.ClasseId,
          classeNom: row.ClasseNom,
          positifs: Number(row.Positifs || 0),
          aSurveiller: Number(row.ASurveiller || 0),
          aModifier: Number(row.AModifier || 0),
          graves: Number(row.Graves || 0),
          total: Number(row.Total || 0),
        })),
        elevesAsuivre: elevesAsuivre.recordset.map((row) => ({
          eleveId: row.EleveId,
          eleveNom: [row.ElevePrenom, row.EleveNom].filter(Boolean).join(' '),
          classeNom: row.ClasseNom,
          positifs: Number(row.Positifs || 0),
          aSurveiller: Number(row.ASurveiller || 0),
          aModifier: Number(row.AModifier || 0),
          graves: Number(row.Graves || 0),
          sensibles: Number(row.Sensibles || 0),
          total: Number(row.Total || 0),
        })),
        interventionsEnCours: Number(interventions.recordset[0]?.Nombre || 0),
        declenchementsNonTraites: Number(alertes.recordset[0]?.Nombre || 0),
        depuis,
      });
    } catch (err) {
      return next(err);
    }
  }
);

/* ------------------------------------------------------------------ */
/* Dossier de suivi d'un élève                                         */
/* ------------------------------------------------------------------ */

router.get(
  '/eleves/:eleveId',
  exigerPermissions(PERMISSIONS.SOI_READ, PERMISSIONS.SOI_READ_OWN, PERMISSIONS.SOI_WRITE),
  async (req, res, next) => {
    try {
      const eleveId = Number(req.params.eleveId);
      const eleve = await lireEleve(eleveId, req.utilisateur.etablissementId);
      if (!eleve) {
        return res.status(404).json({ message: 'Élève introuvable dans cet établissement.' });
      }

      const porteeObservations = await restrictionObservations(req.utilisateur);
      const observations = await query(
        `${selectObservations()}
         WHERE eleve.EtablissementId = ? AND o.EleveId = ?
           ${porteeObservations.conditions.map((c) => `AND ${c}`).join(' ')}
         ORDER BY o.DateObservation DESC, o.Id DESC`,
        [req.utilisateur.etablissementId, eleveId, ...porteeObservations.params]
      );

      const porteeInterventions = await restrictionInterventions(req.utilisateur);
      const interventions = await query(
        `${selectInterventions()}
         WHERE eleve.EtablissementId = ? AND i.EleveId = ?
           ${porteeInterventions.conditions.map((c) => `AND ${c}`).join(' ')}
         ORDER BY i.DateIntervention DESC, i.Id DESC`,
        [req.utilisateur.etablissementId, eleveId, ...porteeInterventions.params]
      );

      const comptes = observations.recordset.reduce((acc, row) => {
        acc[row.Categorie] = (acc[row.Categorie] || 0) + 1;
        return acc;
      }, {});

      return res.json({
        eleve: {
          id: eleve.Id,
          nom: [eleve.Prenom, eleve.Postnom, eleve.Nom].filter(Boolean).join(' '),
          matricule: eleve.Matricule,
          classeId: eleve.ClasseActuelleId,
          classeNom: eleve.ClasseNom,
        },
        observations: observations.recordset,
        interventions: interventions.recordset,
        compteurs: CATEGORIES.map((categorie) => ({
          categorie,
          nombre: comptes[categorie] || 0,
        })),
      });
    } catch (err) {
      return next(err);
    }
  }
);

/* ------------------------------------------------------------------ */
/* Protocoles d'alerte                                                 */
/* ------------------------------------------------------------------ */

router.get('/protocoles', exigerPermissions(PERMISSIONS.SOI_READ), async (req, res, next) => {
  try {
    const lire = () =>
      query(
        `SELECT Id, Nom, CategorieDeclencheur, GraviteMinimale, SeuilOccurrences, FenetreJours,
                RolesNotifies, NotifierTuteur, Actif
         FROM dbo.ProtocoleAlerte
         WHERE EtablissementId = ?
         ORDER BY GraviteMinimale DESC, Nom`,
        [req.utilisateur.etablissementId]
      );

    let result = await lire();
    if (result.recordset.length === 0) {
      await initialiserProtocoles(req.utilisateur.etablissementId, req.utilisateur.id);
      result = await lire();
    }

    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

router.post('/protocoles', exigerPermissions(PERMISSIONS.SOI_MANAGE), async (req, res, next) => {
  try {
    const {
      nom,
      categorieDeclencheur,
      graviteMinimale,
      seuilOccurrences,
      fenetreJours,
      rolesNotifies,
      notifierTuteur,
    } = req.body || {};

    if (!nom || !categorieDeclencheur) {
      return res.status(400).json({ message: 'nom et categorieDeclencheur requis.' });
    }
    if (!CATEGORIES.includes(categorieDeclencheur)) {
      return res.status(400).json({ message: 'Catégorie déclencheuse inconnue.' });
    }

    const roles = (Array.isArray(rolesNotifies) ? rolesNotifies : String(rolesNotifies || '').split(','))
      .map((r) => String(r).trim())
      .filter(Boolean);
    if (roles.length === 0) {
      return res.status(400).json({ message: 'Au moins un rôle à notifier est requis.' });
    }

    const insere = await query(
      `INSERT INTO dbo.ProtocoleAlerte
         (EtablissementId, Nom, CategorieDeclencheur, GraviteMinimale, SeuilOccurrences,
          FenetreJours, RolesNotifies, NotifierTuteur, Actif, CreeParId)
       OUTPUT INSERTED.*
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        req.utilisateur.etablissementId,
        String(nom).slice(0, 150),
        categorieDeclencheur,
        nombreOuDefaut(graviteMinimale, GRAVITE_CATEGORIE[categorieDeclencheur] || 2, 4),
        nombreOuDefaut(seuilOccurrences, 3, 50),
        nombreOuDefaut(fenetreJours, 30, 365),
        roles.join(',').slice(0, 200),
        notifierTuteur ? 1 : 0,
        req.utilisateur.id,
      ]
    );

    return res.status(201).json(insere.recordset[0]);
  } catch (err) {
    return next(err);
  }
});

router.put('/protocoles/:id', exigerPermissions(PERMISSIONS.SOI_MANAGE), async (req, res, next) => {
  try {
    const { actif } = req.body || {};
    if (actif === undefined) {
      return res.status(400).json({ message: 'actif requis.' });
    }

    const maj = await query(
      `UPDATE dbo.ProtocoleAlerte
       SET Actif = ?
       OUTPUT INSERTED.*
       WHERE Id = ? AND EtablissementId = ?`,
      [actif ? 1 : 0, Number(req.params.id), req.utilisateur.etablissementId]
    );

    if (maj.recordset.length === 0) {
      return res.status(404).json({ message: 'Protocole introuvable.' });
    }
    return res.json(maj.recordset[0]);
  } catch (err) {
    return next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Déclenchements                                                      */
/* ------------------------------------------------------------------ */

router.get('/declenchements', exigerPermissions(PERMISSIONS.SOI_READ), async (req, res, next) => {
  try {
    const conditions = ['p.EtablissementId = ?'];
    const params = [req.utilisateur.etablissementId];

    if (req.utilisateur.role === ROLES.ENSEIGNANT) {
      const classes = await classesDeLEnseignant(
        req.utilisateur.id,
        req.utilisateur.etablissementId
      );
      if (classes.length === 0) return res.json([]);
      conditions.push(`pe.ClasseActuelleId IN (${placeholders(classes)})`);
      params.push(...classes);
    }

    if (req.query.traite !== undefined && req.query.traite !== '') {
      const traite = req.query.traite === 'true' || req.query.traite === '1';
      conditions.push('dp.Traite = ?');
      params.push(traite ? 1 : 0);
    }
    if (req.query.eleveId) {
      conditions.push('dp.EleveId = ?');
      params.push(Number(req.query.eleveId));
    }

    const result = await query(
      `SELECT dp.Id, dp.ProtocoleId, dp.EleveId, dp.ObservationId, dp.NombreOccurrences,
              dp.DateDeclenchement, dp.Traite, dp.Commentaire, dp.DateTraitement,
              p.Nom AS ProtocoleNom, p.CategorieDeclencheur AS Categorie,
              eleve.Prenom AS ElevePrenom, eleve.Nom AS EleveNom,
              cl.Nom AS ClasseNom,
              traiteur.Prenom AS TraiteurPrenom, traiteur.Nom AS TraiteurNom
       FROM dbo.DeclenchementProtocole dp
       JOIN dbo.ProtocoleAlerte p ON p.Id = dp.ProtocoleId
       JOIN dbo.Utilisateur eleve ON eleve.Id = dp.EleveId
       LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = dp.EleveId
       LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
       LEFT JOIN dbo.Utilisateur traiteur ON traiteur.Id = dp.TraiteParId
       WHERE ${conditions.join(' AND ')}
       ORDER BY dp.Traite, dp.DateDeclenchement DESC`,
      params
    );

    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

router.put(
  '/declenchements/:id',
  exigerPermissions(PERMISSIONS.SOI_WRITE),
  async (req, res, next) => {
    try {
      const { traite, commentaire } = req.body || {};
      if (traite === undefined) {
        return res.status(400).json({ message: 'traite requis.' });
      }

      const estTraite = Boolean(traite);
      const maj = await query(
        `UPDATE dp
         SET dp.Traite = ?,
             dp.Commentaire = ?,
             dp.TraiteParId = ?,
             dp.DateTraitement = ${estTraite ? 'SYSUTCDATETIME()' : 'NULL'}
         OUTPUT INSERTED.*
         FROM dbo.DeclenchementProtocole dp
         JOIN dbo.ProtocoleAlerte p ON p.Id = dp.ProtocoleId
         WHERE dp.Id = ? AND p.EtablissementId = ?`,
        [
          estTraite ? 1 : 0,
          commentaire || null,
          estTraite ? req.utilisateur.id : null,
          Number(req.params.id),
          req.utilisateur.etablissementId,
        ]
      );

      if (maj.recordset.length === 0) {
        return res.status(404).json({ message: 'Déclenchement introuvable.' });
      }
      return res.json(maj.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
