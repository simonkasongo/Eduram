import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { exigerModule } from '../../services/configurationModules.js';
import { MODULES, PERMISSIONS, ROLES } from '@eduram/shared';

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

/** Horaire de la semaine, avec devoirs à remettre et évaluations publiées. */
router.get('/semaine', exigerPermissions(...LECTURE_AGENDA), async (req, res, next) => {
  try {
    const { id, role, etablissementId } = req.utilisateur;
    const lundi = lundiDeLaSemaine(req.query.date);
    if (!lundi) {
      return res.status(400).json({ message: 'Date de semaine invalide.' });
    }

    const jours = joursDeLaSemaine(lundi);
    const debutSemaine = jours[0].date;
    const finSemaine = jours[jours.length - 1].date;
    const semaineVide = {
      debutSemaine,
      finSemaine,
      jours,
      eleveId: null,
      classeId: null,
      classeNom: null,
      creneaux: [],
      devoirs: [],
      evaluations: [],
    };

    const eleveDemande = req.query.eleveId ? Number(req.query.eleveId) : null;
    if (req.query.eleveId && !Number.isInteger(eleveDemande)) {
      return res.status(400).json({ message: 'Identifiant d’élève invalide.' });
    }

    let eleveId = null;
    if (role === ROLES.ELEVE) {
      if (eleveDemande && eleveDemande !== Number(id)) {
        return res.status(403).json({ message: 'Vous ne pouvez consulter que votre agenda.' });
      }
      eleveId = Number(id);
    } else if (role === ROLES.PARENT) {
      const enfants = await enfantsDuParent(id, etablissementId);
      if (enfants.length === 0) return res.json(semaineVide);
      if (eleveDemande && !enfants.includes(eleveDemande)) {
        return res
          .status(403)
          .json({ message: 'Cet élève n’est pas rattaché à votre compte.' });
      }
      eleveId = eleveDemande || enfants[0];
    } else {
      eleveId = eleveDemande;
    }

    let classeId = null;
    let classeNom = null;
    if (eleveId) {
      const profil = await classeDeLEleve(eleveId, etablissementId);
      if (!profil) return res.status(404).json({ message: 'Élève introuvable.' });
      classeId = profil.ClasseId == null ? null : Number(profil.ClasseId);
      classeNom = profil.ClasseNom || null;
    } else if (req.query.classeId && estPersonnel(role)) {
      const classe = await query(
        `SELECT TOP (1) Id, Nom FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
        [Number(req.query.classeId), etablissementId]
      );
      if (!classe.recordset[0]) {
        return res.status(404).json({ message: 'Classe introuvable.' });
      }
      classeId = Number(classe.recordset[0].Id);
      classeNom = classe.recordset[0].Nom;
    }

    if (!classeId) {
      return res.json({ ...semaineVide, eleveId, classeNom });
    }

    const creneaux = await query(
      `SELECT edt.Id, edt.JourSemaine, edt.Salle, edt.AttributionCoursId,
              CONVERT(varchar(5), edt.HeureDebut, 108) AS HeureDebut,
              CONVERT(varchar(5), edt.HeureFin, 108) AS HeureFin,
              co.Nom AS CoursNom, cl.Nom AS ClasseNom,
              ens.Nom AS EnseignantNom, ens.Prenom AS EnseignantPrenom
       FROM dbo.EmploiDuTemps edt
       JOIN dbo.AttributionCours ac ON ac.Id = edt.AttributionCoursId
       JOIN dbo.Cours co ON co.Id = ac.CoursId
       JOIN dbo.Classe cl ON cl.Id = edt.ClasseId
       JOIN dbo.Utilisateur ens ON ens.Id = ac.EnseignantId
       WHERE edt.ClasseId = ? AND cl.EtablissementId = ?
       ORDER BY CASE LOWER(edt.JourSemaine)
                  WHEN N'lundi' THEN 1
                  WHEN N'mardi' THEN 2
                  WHEN N'mercredi' THEN 3
                  WHEN N'jeudi' THEN 4
                  WHEN N'vendredi' THEN 5
                  WHEN N'samedi' THEN 6
                  ELSE 7
                END,
                edt.HeureDebut`,
      [classeId, etablissementId]
    );

    const devoirs = await query(
      `SELECT d.Id, d.Titre, d.Description, d.Type, d.DatePublication, d.DateLimite,
              d.NoteSur, d.AttributionCoursId,
              co.Nom AS CoursNom, cl.Nom AS ClasseNom
       FROM dbo.Devoir d
       JOIN dbo.AttributionCours ac ON ac.Id = d.AttributionCoursId
       JOIN dbo.Cours co ON co.Id = ac.CoursId
       JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
       WHERE ac.ClasseId = ? AND cl.EtablissementId = ?
         AND d.DateLimite >= ? AND d.DateLimite <= ?
       ORDER BY d.DateLimite, co.Nom`,
      [classeId, etablissementId, debutSemaine, finSemaine]
    );

    let evaluations = { recordset: [] };
    if (eleveId) {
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
        [eleveId, etablissementId, debutSemaine, finSemaine]
      );
    }

    return res.json({
      debutSemaine,
      finSemaine,
      jours,
      eleveId,
      classeId,
      classeNom,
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

export default router;
