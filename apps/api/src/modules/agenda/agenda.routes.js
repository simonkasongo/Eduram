import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { exigerModule, moduleActif } from '../../services/configurationModules.js';
import {
  MODULES,
  PERMISSIONS,
  PUBLICS_EVENEMENT,
  ROLES,
  estCategorieEvenement,
} from '@eduram/shared';

const router = Router();
router.use(authentifier);
router.use(exigerModule(MODULES.AGENDA));

const LECTURE_AGENDA = [
  PERMISSIONS.AGENDA_READ,
  PERMISSIONS.AGENDA_READ_OWN,
  PERMISSIONS.AGENDA_WRITE,
];

/* `EmploiDuTemps.JourSemaine` est stocké en toutes lettres : l'ordre du tableau
   fait foi pour rapprocher un jour de sa date. */
const JOURS_SEMAINE = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
];

const MS_PAR_JOUR = 86_400_000;

function dateIso(valeur) {
  if (!valeur) return null;
  if (valeur instanceof Date) return valeur.toISOString().slice(0, 10);
  return String(valeur).slice(0, 10);
}

/** Lundi de la semaine contenant `valeur` (aujourd'hui si absente). */
function lundiDeLaSemaine(valeur) {
  let reference;
  if (valeur) {
    const iso = String(valeur).slice(0, 10);
    const analyse = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(analyse.getTime())) return null;
    reference = analyse;
  } else {
    const maintenant = new Date();
    reference = new Date(
      Date.UTC(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate())
    );
  }
  const decalage = (reference.getUTCDay() + 6) % 7;
  reference.setUTCDate(reference.getUTCDate() - decalage);
  return reference;
}

function joursDeLaSemaine(lundi) {
  return JOURS_SEMAINE.map((jour, index) => {
    const date = new Date(lundi.getTime() + index * MS_PAR_JOUR);
    return { jour, date: date.toISOString().slice(0, 10) };
  });
}

/** Nom du jour correspondant à une date de la semaine, sinon `null`. */
function jourPourDate(valeur, debutSemaine) {
  const iso = dateIso(valeur);
  if (!iso) return null;
  const ecart = Math.round(
    (Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${debutSemaine}T00:00:00Z`)) / MS_PAR_JOUR
  );
  return ecart >= 0 && ecart < JOURS_SEMAINE.length ? JOURS_SEMAINE[ecart] : null;
}

function estPersonnel(role) {
  return role !== ROLES.ELEVE && role !== ROLES.PARENT;
}

async function classeDeLEleve(eleveId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) pe.UtilisateurId AS EleveId, pe.ClasseActuelleId AS ClasseId,
            cl.Nom AS ClasseNom
     FROM dbo.ProfilEleve pe
     JOIN dbo.Utilisateur u ON u.Id = pe.UtilisateurId
     LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
     WHERE pe.UtilisateurId = ? AND u.EtablissementId = ?`,
    [eleveId, etablissementId]
  );
  return result.recordset[0] || null;
}

async function enfantsDuParent(parentId, etablissementId) {
  const result = await query(
    `SELECT u.Id
     FROM dbo.ParentEleve lien
     JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
     WHERE lien.ParentId = ? AND u.EtablissementId = ?`,
    [parentId, etablissementId]
  );
  return result.recordset.map((r) => Number(r.Id));
}

/** Élèves dont l'utilisateur connecté peut consulter l'agenda. */
router.get('/eleves', exigerPermissions(...LECTURE_AGENDA), async (req, res, next) => {
  try {
    const { id, role, etablissementId } = req.utilisateur;
    const colonnes = `u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.StatutScolaire,
            pe.ClasseActuelleId AS ClasseId, cl.Nom AS ClasseNom, cl.Niveau`;

    let result;
    if (role === ROLES.ELEVE) {
      result = await query(
        `SELECT ${colonnes}
         FROM dbo.Utilisateur u
         JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
         LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
         WHERE u.Id = ? AND u.EtablissementId = ?`,
        [id, etablissementId]
      );
    } else if (role === ROLES.PARENT) {
      result = await query(
        `SELECT ${colonnes}, lien.LienParente
         FROM dbo.ParentEleve lien
         JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
         JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
         LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
         WHERE lien.ParentId = ? AND u.EtablissementId = ?
         ORDER BY u.Nom, u.Prenom`,
        [id, etablissementId]
      );
    } else {
      result = await query(
        `SELECT ${colonnes}
         FROM dbo.Utilisateur u
         JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
         LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
         WHERE u.EtablissementId = ? AND u.Role = ?
         ORDER BY cl.Nom, u.Nom, u.Prenom`,
        [etablissementId, ROLES.ELEVE]
      );
    }

    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

const COLONNES_CRENEAU = `edt.Id, edt.JourSemaine, edt.Salle, edt.AttributionCoursId, edt.ClasseId,
              CONVERT(varchar(5), edt.HeureDebut, 108) AS HeureDebut,
              CONVERT(varchar(5), edt.HeureFin, 108) AS HeureFin,
              co.Nom AS CoursNom, cl.Nom AS ClasseNom, cl.Niveau AS ClasseNiveau,
              ac.EnseignantId, ens.Nom AS EnseignantNom, ens.Prenom AS EnseignantPrenom`;
const JOINTURES_CRENEAU = `FROM dbo.EmploiDuTemps edt
       JOIN dbo.AttributionCours ac ON ac.Id = edt.AttributionCoursId
       JOIN dbo.Cours co ON co.Id = ac.CoursId
       JOIN dbo.Classe cl ON cl.Id = edt.ClasseId
       JOIN dbo.Utilisateur ens ON ens.Id = ac.EnseignantId`;
const ORDRE_CRENEAU = `ORDER BY CASE LOWER(edt.JourSemaine)
                  WHEN N'lundi' THEN 1
                  WHEN N'mardi' THEN 2
                  WHEN N'mercredi' THEN 3
                  WHEN N'jeudi' THEN 4
                  WHEN N'vendredi' THEN 5
                  WHEN N'samedi' THEN 6
                  ELSE 7
                END,
                edt.HeureDebut`;
const COLONNES_DEVOIR = `d.Id, d.Titre, d.Description, d.Type, d.DatePublication, d.DateLimite,
              d.NoteSur, d.AttributionCoursId, ac.ClasseId, ac.EnseignantId,
              co.Nom AS CoursNom, cl.Nom AS ClasseNom`;
const JOINTURES_DEVOIR = `FROM dbo.Devoir d
       JOIN dbo.AttributionCours ac ON ac.Id = d.AttributionCoursId
       JOIN dbo.Cours co ON co.Id = ac.CoursId
       JOIN dbo.Classe cl ON cl.Id = ac.ClasseId`;

const VUES = ['classe', 'enseignant', 'eleve', 'etablissement'];

function entier(valeur) {
  if (valeur === undefined || valeur === null || valeur === '') return null;
  const n = Number(valeur);
  return Number.isInteger(n) && n > 0 ? n : NaN;
}

function erreur(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/** Classes et enseignants de l'établissement, pour les filtres du personnel. */
router.get('/referentiel', exigerPermissions(...LECTURE_AGENDA), async (req, res, next) => {
  try {
    const { role, etablissementId } = req.utilisateur;
    if (!estPersonnel(role)) return res.json({ classes: [], enseignants: [] });
    const classes = await query(
      `SELECT cl.Id, cl.Nom, cl.Niveau,
              (SELECT COUNT(*) FROM dbo.ProfilEleve pe WHERE pe.ClasseActuelleId = cl.Id) AS Effectif
       FROM dbo.Classe cl
       JOIN dbo.AnneeScolaire an ON an.Id = cl.AnneeScolaireId
       WHERE cl.EtablissementId = ? AND an.Statut = N'en_cours'
       ORDER BY cl.Nom`,
      [etablissementId]
    );
    const enseignants = await query(
      `SELECT u.Id, u.Nom, u.Postnom, u.Prenom
       FROM dbo.Utilisateur u
       WHERE u.EtablissementId = ? AND u.Role = ?
       ORDER BY u.Nom, u.Prenom`,
      [etablissementId, ROLES.ENSEIGNANT]
    );
    return res.json({ classes: classes.recordset, enseignants: enseignants.recordset });
  } catch (err) {
    return next(err);
  }
});

/** Choisit la vue demandée en respectant ce que le rôle peut consulter. */
async function resoudreVue(utilisateur, demande) {
  const { id, role, etablissementId } = utilisateur;
  const eleveDemande = entier(demande.eleveId);
  const classeDemandee = entier(demande.classeId);
  const enseignantDemande = entier(demande.enseignantId);
  if ([eleveDemande, classeDemandee, enseignantDemande].some((v) => Number.isNaN(v))) {
    throw erreur(400, 'Identifiant invalide.');
  }

  if (role === ROLES.ELEVE) {
    if (eleveDemande && eleveDemande !== Number(id)) {
      throw erreur(403, 'Vous ne pouvez consulter que votre agenda.');
    }
    return { vue: 'eleve', eleveId: Number(id) };
  }
  if (role === ROLES.PARENT) {
    const enfants = await enfantsDuParent(id, etablissementId);
    if (enfants.length === 0) return { vue: 'aucune' };
    if (eleveDemande && !enfants.includes(eleveDemande)) {
      throw erreur(403, 'Cet élève n’est pas rattaché à votre compte.');
    }
    return { vue: 'eleve', eleveId: eleveDemande || enfants[0] };
  }

  // Personnel : la vue est explicite, sinon déduite des identifiants reçus.
  let vue = VUES.includes(demande.vue) ? demande.vue : null;
  if (!vue) {
    if (eleveDemande) vue = 'eleve';
    else if (classeDemandee) vue = 'classe';
    else if (enseignantDemande) vue = 'enseignant';
    else vue = role === ROLES.ENSEIGNANT ? 'enseignant' : 'etablissement';
  }
  if (vue === 'eleve') {
    if (!eleveDemande) throw erreur(400, 'Choisissez un élève.');
    return { vue, eleveId: eleveDemande };
  }
  if (vue === 'classe') {
    if (!classeDemandee) throw erreur(400, 'Choisissez une classe.');
    return { vue, classeId: classeDemandee };
  }
  if (vue === 'enseignant') {
    const enseignantId = enseignantDemande || (role === ROLES.ENSEIGNANT ? Number(id) : null);
    if (!enseignantId) throw erreur(400, 'Choisissez un enseignant.');
    return { vue, enseignantId };
  }
  return { vue: 'etablissement' };
}

/**
 * Semaine de cours, avec les devoirs à remettre et les évaluations publiées.
 * Vues : une classe, un élève (sa classe et ses évaluations), un enseignant
 * (tous ses cours) ou tout l'établissement (réservée au personnel).
 */
router.get('/semaine', exigerPermissions(...LECTURE_AGENDA), async (req, res, next) => {
  try {
    const { etablissementId } = req.utilisateur;
    const lundi = lundiDeLaSemaine(req.query.date);
    if (!lundi) return res.status(400).json({ message: 'Date de semaine invalide.' });

    const jours = joursDeLaSemaine(lundi);
    const debutSemaine = jours[0].date;
    const finSemaine = jours[jours.length - 1].date;
    const reponse = {
      debutSemaine,
      finSemaine,
      jours,
      vue: null,
      eleveId: null,
      classeId: null,
      classeNom: null,
      enseignantId: null,
      creneaux: [],
      devoirs: [],
      evaluations: [],
      // `null` : l'assiduité n'est pas affichée (autre rôle ou module fermé).
      presences: null,
    };

    const cible = await resoudreVue(req.utilisateur, req.query);
    reponse.vue = cible.vue;
    if (cible.vue === 'aucune') return res.json(reponse);

    let filtre = null;
    if (cible.vue === 'eleve') {
      const profil = await classeDeLEleve(cible.eleveId, etablissementId);
      if (!profil) return res.status(404).json({ message: 'Élève introuvable.' });
      reponse.eleveId = cible.eleveId;
      reponse.classeId = profil.ClasseId == null ? null : Number(profil.ClasseId);
      reponse.classeNom = profil.ClasseNom || null;
      if (!reponse.classeId) return res.json(reponse);
      filtre = { sql: 'edt.ClasseId = ?', devoir: 'ac.ClasseId = ?', valeur: reponse.classeId };
    } else if (cible.vue === 'classe') {
      const classe = await query(
        `SELECT TOP (1) Id, Nom FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
        [cible.classeId, etablissementId]
      );
      if (!classe.recordset[0]) return res.status(404).json({ message: 'Classe introuvable.' });
      reponse.classeId = Number(classe.recordset[0].Id);
      reponse.classeNom = classe.recordset[0].Nom;
      filtre = { sql: 'edt.ClasseId = ?', devoir: 'ac.ClasseId = ?', valeur: reponse.classeId };
    } else if (cible.vue === 'enseignant') {
      const ens = await query(
        `SELECT TOP (1) Id FROM dbo.Utilisateur WHERE Id = ? AND EtablissementId = ? AND Role = ?`,
        [cible.enseignantId, etablissementId, ROLES.ENSEIGNANT]
      );
      if (!ens.recordset[0]) return res.status(404).json({ message: 'Enseignant introuvable.' });
      reponse.enseignantId = cible.enseignantId;
      filtre = {
        sql: 'ac.EnseignantId = ?',
        devoir: 'ac.EnseignantId = ?',
        valeur: cible.enseignantId,
      };
    }

    const condition = filtre ? `AND ${filtre.sql}` : '';
    const parametres = filtre ? [etablissementId, filtre.valeur] : [etablissementId];
    const creneaux = await query(
      `SELECT ${COLONNES_CRENEAU}
       ${JOINTURES_CRENEAU}
       WHERE cl.EtablissementId = ? ${condition}
       ${ORDRE_CRENEAU}`,
      parametres
    );

    const devoirs = await query(
      `SELECT ${COLONNES_DEVOIR}
       ${JOINTURES_DEVOIR}
       WHERE cl.EtablissementId = ? ${filtre ? `AND ${filtre.devoir}` : ''}
         AND d.DateLimite >= ? AND d.DateLimite <= ?
       ORDER BY d.DateLimite, co.Nom`,
      [...parametres, debutSemaine, finSemaine]
    );

    let evaluations = { recordset: [] };
    if (reponse.eleveId) {
      evaluations = await query(
        `SELECT ev.Id, ev.EleveId, ev.AttributionCoursId, ev.PeriodeId, ev.Type, ev.Intitule,
                ev.PointsObtenus, ev.PointsMax, ev.DateEvaluation,
                co.Nom AS CoursNom, el.Nom AS EleveNom, el.Prenom AS ElevePrenom
         FROM dbo.Evaluation ev
         JOIN dbo.AttributionCours ac ON ac.Id = ev.AttributionCoursId
         JOIN dbo.Cours co ON co.Id = ac.CoursId
         JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
         JOIN dbo.Utilisateur el ON el.Id = ev.EleveId
         WHERE ev.EleveId = ? AND cl.EtablissementId = ? AND ev.Publie = 1
           AND ev.DateEvaluation >= ? AND ev.DateEvaluation <= ?
         ORDER BY ev.DateEvaluation, co.Nom`,
        [reponse.eleveId, etablissementId, debutSemaine, finSemaine]
      );
    }

    // Pour un parent, l'assiduité se lit dans l'agenda, sur chaque cours.
    if (
      req.utilisateur.role === ROLES.PARENT &&
      (await moduleActif(etablissementId, MODULES.PRESENCES))
    ) {
      const presences = await query(
        `SELECT DatePresence, AttributionCoursId, Statut FROM dbo.Presence
         WHERE EleveId = ? AND DatePresence >= ? AND DatePresence <= ?`,
        [reponse.eleveId, debutSemaine, finSemaine]
      );
      reponse.presences = presences.recordset;
    }

    return res.json({
      ...reponse,
      creneaux: creneaux.recordset,
      devoirs: devoirs.recordset.map((row) => ({
        ...row,
        JourSemaine: jourPourDate(row.DateLimite, debutSemaine),
      })),
      evaluations: evaluations.recordset.map((row) => ({
        ...row,
        JourSemaine: jourPourDate(row.DateEvaluation, debutSemaine),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

/* ---------- Dates importantes ---------- */

const COLONNES_EVENEMENT = `e.Id, e.Titre, e.Message, e.Categorie, e.DateDebut, e.DateFin,
       e.PublicCible, e.ClasseId, cl.Nom AS ClasseNom, e.CreeParId,
       u.Prenom AS AuteurPrenom, u.Nom AS AuteurNom, e.DateCreation`;
const JOINTURES_EVENEMENT = `FROM dbo.EvenementCalendrier e
     LEFT JOIN dbo.Classe cl ON cl.Id = e.ClasseId
     LEFT JOIN dbo.Utilisateur u ON u.Id = e.CreeParId`;

function jourValide(valeur) {
  const iso = String(valeur || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(`${iso}T00:00:00Z`))
    ? iso
    : null;
}

/** Classes dont un élève ou un parent voit les dates « une classe ». */
async function classesVisibles(utilisateur) {
  const { id, role, etablissementId } = utilisateur;
  if (role === ROLES.ELEVE) {
    const profil = await classeDeLEleve(id, etablissementId);
    return profil?.ClasseId ? [Number(profil.ClasseId)] : [];
  }
  const enfants = await enfantsDuParent(id, etablissementId);
  const classes = [];
  for (const enfant of enfants) {
    const profil = await classeDeLEleve(enfant, etablissementId);
    if (profil?.ClasseId) classes.push(Number(profil.ClasseId));
  }
  return classes;
}

router.get('/evenements', exigerPermissions(...LECTURE_AGENDA), async (req, res, next) => {
  try {
    const { role, etablissementId } = req.utilisateur;
    const debut = jourValide(req.query.debut);
    const fin = jourValide(req.query.fin);
    if (!debut || !fin || fin < debut) {
      return res.status(400).json({ message: 'Période invalide.' });
    }
    const result = await query(
      `SELECT ${COLONNES_EVENEMENT}
       ${JOINTURES_EVENEMENT}
       WHERE e.EtablissementId = ? AND e.DateFin >= ? AND e.DateDebut <= ?
       ORDER BY e.DateDebut, e.Titre`,
      [etablissementId, debut, fin]
    );
    let lignes = result.recordset;
    if (!estPersonnel(role)) {
      const classes = await classesVisibles(req.utilisateur);
      lignes = lignes.filter(
        (e) =>
          e.PublicCible === 'tous' ||
          (e.PublicCible === 'classe' && classes.includes(Number(e.ClasseId)))
      );
    }
    return res.json(lignes);
  } catch (err) {
    return next(err);
  }
});

async function lireEvenement(corps, etablissementId) {
  const titre = String(corps?.titre || '').trim().slice(0, 150);
  const message = String(corps?.message || '').trim().slice(0, 2000) || null;
  const categorie = String(corps?.categorie || '');
  const publicCible = String(corps?.publicCible || 'tous');
  const dateDebut = jourValide(corps?.dateDebut);
  const dateFin = jourValide(corps?.dateFin) || dateDebut;
  if (!titre) throw erreur(400, 'Donnez un titre à cette date.');
  if (!estCategorieEvenement(categorie)) throw erreur(400, 'Catégorie inconnue.');
  if (!PUBLICS_EVENEMENT.some((p) => p.value === publicCible)) {
    throw erreur(400, 'Public visé inconnu.');
  }
  if (!dateDebut) throw erreur(400, 'Indiquez la date.');
  if (dateFin < dateDebut) throw erreur(400, 'La date de fin précède la date de début.');
  let classeId = null;
  if (publicCible === 'classe') {
    classeId = entier(corps?.classeId);
    if (!classeId) throw erreur(400, 'Choisissez la classe concernée.');
    const classe = await query(
      `SELECT TOP (1) Id FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
      [classeId, etablissementId]
    );
    if (!classe.recordset[0]) throw erreur(404, 'Classe introuvable.');
  }
  return { titre, message, categorie, publicCible, dateDebut, dateFin, classeId };
}

async function evenementParId(id, etablissementId) {
  const r = await query(
    `SELECT ${COLONNES_EVENEMENT} ${JOINTURES_EVENEMENT}
     WHERE e.Id = ? AND e.EtablissementId = ?`,
    [id, etablissementId]
  );
  return r.recordset[0] || null;
}

router.post('/evenements', exigerPermissions(PERMISSIONS.AGENDA_WRITE), async (req, res, next) => {
  try {
    const { id, etablissementId } = req.utilisateur;
    const e = await lireEvenement(req.body, etablissementId);
    const cree = await query(
      `INSERT INTO dbo.EvenementCalendrier
        (EtablissementId, Titre, Message, Categorie, DateDebut, DateFin, PublicCible, ClasseId, CreeParId)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [etablissementId, e.titre, e.message, e.categorie, e.dateDebut, e.dateFin, e.publicCible, e.classeId, id]
    );
    return res.status(201).json(await evenementParId(cree.recordset[0].Id, etablissementId));
  } catch (err) {
    return next(err);
  }
});

router.put('/evenements/:id', exigerPermissions(PERMISSIONS.AGENDA_WRITE), async (req, res, next) => {
  try {
    const { etablissementId } = req.utilisateur;
    const id = entier(req.params.id);
    if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
    const e = await lireEvenement(req.body, etablissementId);
    const maj = await query(
      `UPDATE dbo.EvenementCalendrier
       SET Titre = ?, Message = ?, Categorie = ?, DateDebut = ?, DateFin = ?, PublicCible = ?, ClasseId = ?
       OUTPUT INSERTED.Id
       WHERE Id = ? AND EtablissementId = ?`,
      [e.titre, e.message, e.categorie, e.dateDebut, e.dateFin, e.publicCible, e.classeId, id, etablissementId]
    );
    if (!maj.recordset[0]) return res.status(404).json({ message: 'Date introuvable.' });
    return res.json(await evenementParId(id, etablissementId));
  } catch (err) {
    return next(err);
  }
});

router.delete('/evenements/:id', exigerPermissions(PERMISSIONS.AGENDA_WRITE), async (req, res, next) => {
  try {
    const id = entier(req.params.id);
    if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
    if (!(await evenementParId(id, req.utilisateur.etablissementId))) {
      return res.status(404).json({ message: 'Date introuvable.' });
    }
    await query(`DELETE FROM dbo.EvenementCalendrier WHERE Id = ? AND EtablissementId = ?`, [
      id,
      req.utilisateur.etablissementId,
    ]);
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

export default router;
