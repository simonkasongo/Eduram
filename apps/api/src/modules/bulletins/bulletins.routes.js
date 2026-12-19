import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { exigerModule } from '../../services/configurationModules.js';
import { notifierTuteursEleve } from '../../services/notificationsSortantes.js';
import {
  agregerBulletin,
  agregerBulletinAnnuel,
  calculerPlaces,
  mentionPour,
  pourcentage,
  CATEGORIES_BRANCHES,
  LIBELLES_CATEGORIES_BRANCHES,
  SEUIL_REUSSITE,
  GABARITS,
  MODULES,
  PERMISSIONS,
  ROLES,
} from '@eduram/shared';

const router = Router();
router.use(authentifier);
router.use(exigerModule(MODULES.BULLETINS));

const LECTURE_BULLETINS = [
  PERMISSIONS.BULLETINS_READ,
  PERMISSIONS.BULLETINS_READ_OWN,
  PERMISSIONS.BULLETINS_GENERER,
];

const ORDRE_CATEGORIES = [
  CATEGORIES_BRANCHES.PRINCIPALE,
  CATEGORIES_BRANCHES.SECONDAIRE,
  CATEGORIES_BRANCHES.PRATIQUE,
  CATEGORIES_BRANCHES.CONDUITE,
];

/* Genre du nom pour accorder l'ordinal : « 1re période », « 1er trimestre ». */
const TYPES_PERIODE = {
  periode: { nom: 'période', feminin: true },
  trimestre: { nom: 'trimestre', feminin: false },
  semestre: { nom: 'semestre', feminin: false },
  examen: { nom: 'examen', feminin: false },
  session: { nom: 'session', feminin: true },
};

const COLONNES_BULLETIN = `
    b.Id, b.EleveId, b.AnneeScolaireId, b.PeriodeId, b.ClasseId,
    b.TotalPoints, b.MaximaPoints, b.Pourcentage, b.Place, b.EffectifClasse,
    b.Mention, b.Publie, b.DateGeneration,
    u.Nom AS EleveNom, u.Postnom AS ElevePostnom, u.Prenom AS ElevePrenom,
    pe.Matricule, c.Nom AS ClasseNom, c.Niveau AS ClasseNiveau,
    a.Libelle AS AnneeLibelle, p.Type AS PeriodeType, p.Numero AS PeriodeNumero`;

const JOINTURES_BULLETIN = `
   FROM dbo.Bulletin b
   JOIN dbo.Utilisateur u ON u.Id = b.EleveId
   LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = b.EleveId
   JOIN dbo.Classe c ON c.Id = b.ClasseId
   JOIN dbo.AnneeScolaire a ON a.Id = b.AnneeScolaireId
   LEFT JOIN dbo.Periode p ON p.Id = b.PeriodeId`;

export function libellePeriode(type, numero) {
  const modele = TYPES_PERIODE[String(type || '').toLowerCase()] || TYPES_PERIODE.periode;
  const rang = Number(numero || 0);
  if (!rang) return modele.nom.charAt(0).toUpperCase() + modele.nom.slice(1);
  const ordinal = rang === 1 ? (modele.feminin ? '1re' : '1er') : `${rang}e`;
  return `${ordinal} ${modele.nom}`;
}

/** Ajoute le libellé lisible attendu par `mapBulletin`. */
function avecLibellePeriode(row) {
  return {
    ...row,
    PeriodeLibelle: row.PeriodeId
      ? libellePeriode(row.PeriodeType, row.PeriodeNumero)
      : 'Année complète',
  };
}

function estLectureRestreinte(utilisateur) {
  return utilisateur.role === ROLES.ELEVE || utilisateur.role === ROLES.PARENT;
}

/** Élèves qu'un élève ou un parent peut consulter ; `null` pour le personnel. */
async function elevesVisibles(utilisateur) {
  if (utilisateur.role === ROLES.ELEVE) return [utilisateur.id];
  if (utilisateur.role === ROLES.PARENT) {
    const liens = await query(
      `SELECT lien.EleveId
       FROM dbo.ParentEleve lien
       JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
       WHERE lien.ParentId = ? AND u.EtablissementId = ?`,
      [utilisateur.id, utilisateur.etablissementId]
    );
    return liens.recordset.map((r) => r.EleveId);
  }
  return null;
}

async function peutConsulterEleve(utilisateur, eleveId) {
  const visibles = await elevesVisibles(utilisateur);
  if (!visibles) return true;
  return visibles.some((id) => String(id) === String(eleveId));
}

async function lireEleve(eleveId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) u.Id, u.Nom, u.Postnom, u.Prenom,
            pe.Matricule, pe.Sexe, pe.DateNaissance, pe.LieuNaissance, pe.ClasseActuelleId
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     WHERE u.Id = ? AND u.EtablissementId = ?`,
    [eleveId, etablissementId]
  );
  return result.recordset[0] || null;
}

async function lireClasse(classeId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) c.Id, c.Nom, c.Niveau, c.AnneeScolaireId, c.TitulaireId,
            t.Nom AS TitulaireNom, t.Postnom AS TitulairePostnom, t.Prenom AS TitulairePrenom
     FROM dbo.Classe c
     LEFT JOIN dbo.Utilisateur t ON t.Id = c.TitulaireId
     WHERE c.Id = ? AND c.EtablissementId = ?`,
    [classeId, etablissementId]
  );
  return result.recordset[0] || null;
}

async function lirePeriode(periodeId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) p.Id, p.AnneeScolaireId, p.Type, p.Numero, p.DateDebut, p.DateFin,
            p.DateProclamation, p.MaximaTotal, p.Cloturee, a.Libelle AS AnneeLibelle
     FROM dbo.Periode p
     JOIN dbo.AnneeScolaire a ON a.Id = p.AnneeScolaireId
     WHERE p.Id = ? AND a.EtablissementId = ?`,
    [periodeId, etablissementId]
  );
  return result.recordset[0] || null;
}

/** Période en cours de l'année active, à défaut la dernière ouverte. */
async function periodeParDefaut(etablissementId) {
  const result = await query(
    `SELECT TOP (1) p.Id, p.AnneeScolaireId, p.Type, p.Numero, p.DateDebut, p.DateFin,
            p.DateProclamation, p.MaximaTotal, p.Cloturee, a.Libelle AS AnneeLibelle
     FROM dbo.Periode p
     JOIN dbo.AnneeScolaire a ON a.Id = p.AnneeScolaireId
     WHERE a.EtablissementId = ? AND a.Statut = N'en_cours'
     ORDER BY
       CASE WHEN CONVERT(date, GETDATE()) BETWEEN p.DateDebut AND p.DateFin THEN 0 ELSE 1 END,
       p.Numero DESC`,
    [etablissementId]
  );
  return result.recordset[0] || null;
}

function periodePourReponse(periode) {
  if (!periode) return null;
  return {
    id: periode.Id,
    anneeScolaireId: periode.AnneeScolaireId,
    type: periode.Type,
    numero: periode.Numero,
    libelle: libellePeriode(periode.Type, periode.Numero),
    anneeLibelle: periode.AnneeLibelle,
    dateDebut: periode.DateDebut,
    dateFin: periode.DateFin,
    dateProclamation: periode.DateProclamation,
    maximaTotal: periode.MaximaTotal == null ? null : Number(periode.MaximaTotal),
    cloturee: Boolean(periode.Cloturee),
  };
}

function elevePourReponse(eleve) {
  if (!eleve) return null;
  return {
    id: eleve.Id,
    nom: eleve.Nom,
    postnom: eleve.Postnom,
    prenom: eleve.Prenom,
    nomComplet: [eleve.Prenom, eleve.Postnom, eleve.Nom].filter(Boolean).join(' '),
    matricule: eleve.Matricule,
    sexe: eleve.Sexe,
    dateNaissance: eleve.DateNaissance,
    lieuNaissance: eleve.LieuNaissance,
  };
}

function classePourReponse(classe) {
  if (!classe) return null;
  return {
    id: classe.Id,
    nom: classe.Nom,
    niveau: classe.Niveau,
    anneeScolaireId: classe.AnneeScolaireId,
    titulaireNom: [classe.TitulairePrenom, classe.TitulaireNom].filter(Boolean).join(' ') || null,
  };
}

/** Classe de rattachement de l'élève, avec repli sur l'inscription de l'année. */
async function classeDeLEleve(eleve, anneeScolaireId, etablissementId) {
  if (eleve.ClasseActuelleId) {
    const classe = await lireClasse(eleve.ClasseActuelleId, etablissementId);
    if (classe) return classe;
  }
  const inscription = await query(
    `SELECT TOP (1) i.ClasseId
     FROM dbo.Inscription i
     JOIN dbo.Classe c ON c.Id = i.ClasseId
     WHERE i.EleveId = ? AND i.AnneeScolaireId = ? AND c.EtablissementId = ?
     ORDER BY i.DateInscription DESC`,
    [eleve.Id, anneeScolaireId, etablissementId]
  );
  const classeId = inscription.recordset[0]?.ClasseId;
  return classeId ? lireClasse(classeId, etablissementId) : null;
}

async function elevesDeLaClasse(classeId, etablissementId) {
  const result = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom,
            pe.Matricule, pe.Sexe, pe.DateNaissance, pe.LieuNaissance, pe.ClasseActuelleId
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     WHERE pe.ClasseActuelleId = ? AND u.EtablissementId = ? AND u.Role = N'eleve'
     ORDER BY u.Nom, u.Prenom`,
    [classeId, etablissementId]
  );
  return result.recordset;
}

/** Cotes publiées de la classe pour la période, toutes branches confondues. */
async function evaluationsDeLaClasse(classeId, periodeId, etablissementId) {
  const result = await query(
    `SELECT e.EleveId, e.PointsObtenus, e.PointsMax, e.Publie,
            co.Id AS CoursId, co.Nom AS CoursNom, co.Categorie,
            co.MaximaPeriode, co.OrdreBulletin
     FROM dbo.Evaluation e
     JOIN dbo.AttributionCours ac ON ac.Id = e.AttributionCoursId
     JOIN dbo.Cours co ON co.Id = ac.CoursId
     JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
     WHERE ac.ClasseId = ? AND e.PeriodeId = ? AND cl.EtablissementId = ? AND e.Publie = 1
     ORDER BY co.OrdreBulletin, co.Nom`,
    [classeId, periodeId, etablissementId]
  );
  return result.recordset;
}

function versEvaluationPartagee(row) {
  return {
    coursId: row.CoursId,
    coursNom: row.CoursNom,
    categorie: row.Categorie || CATEGORIES_BRANCHES.PRINCIPALE,
    maximaPeriode: Number(row.MaximaPeriode || 20),
    pointsObtenus: Number(row.PointsObtenus || 0),
    pointsMax: Number(row.PointsMax || 0),
    publie: Boolean(row.Publie),
  };
}

/**
 * Bulletin de chaque élève de la classe, classement inclus.
 * Sert aussi bien à l'aperçu d'un seul élève qu'à la génération de masse :
 * la place n'a de sens que calculée sur toute la classe.
 */
async function bulletinsDeLaClasse(classeId, periodeId, etablissementId) {
  const [eleves, evaluations] = await Promise.all([
    elevesDeLaClasse(classeId, etablissementId),
    evaluationsDeLaClasse(classeId, periodeId, etablissementId),
  ]);

  const parEleve = new Map();
  const ordreParCours = new Map();
  evaluations.forEach((row) => {
    if (!parEleve.has(row.EleveId)) parEleve.set(row.EleveId, []);
    parEleve.get(row.EleveId).push(versEvaluationPartagee(row));
    if (row.OrdreBulletin != null && !ordreParCours.has(row.CoursId)) {
      ordreParCours.set(row.CoursId, Number(row.OrdreBulletin));
    }
  });

  const resultats = eleves.map((eleve) => ({
    eleve,
    eleveId: eleve.Id,
    ...agregerBulletin(parEleve.get(eleve.Id) || []),
  }));

  return { resultats: calculerPlaces(resultats), ordreParCours };
}

function trierLignes(lignes, ordreParCours = new Map()) {
  return [...lignes].sort((a, b) => {
    const ordreA = ordreParCours.get(a.coursId) ?? Number.MAX_SAFE_INTEGER;
    const ordreB = ordreParCours.get(b.coursId) ?? Number.MAX_SAFE_INTEGER;
    if (ordreA !== ordreB) return ordreA - ordreB;
    return String(a.coursNom).localeCompare(String(b.coursNom), 'fr');
  });
}

function grouperParCategorie(lignes, ordreParCours = new Map()) {
  return ORDRE_CATEGORIES.map((categorie) => {
    const lignesCategorie = trierLignes(
      lignes.filter((l) => (l.categorie || CATEGORIES_BRANCHES.PRINCIPALE) === categorie),
      ordreParCours
    );
    const total = lignesCategorie.reduce((s, l) => s + Number(l.points || 0), 0);
    const maxima = lignesCategorie.reduce((s, l) => s + Number(l.maxima || 0), 0);
    return {
      categorie,
      libelle: LIBELLES_CATEGORIES_BRANCHES[categorie],
      lignes: lignesCategorie,
      total: Math.round(total * 100) / 100,
      maxima,
      pourcentage: pourcentage(total, maxima),
    };
  }).filter((groupe) => groupe.lignes.length > 0);
}

async function lireEtablissement(etablissementId) {
  const result = await query(
    `SELECT TOP (1) Id, Nom, Sigle, Type, NumeroMinistere, Province, Ville, Commune
     FROM dbo.Etablissement WHERE Id = ?`,
    [etablissementId]
  );
  return result.recordset[0] || null;
}

function etablissementPourReponse(etab) {
  if (!etab) return null;
  return {
    nom: etab.Nom,
    sigle: etab.Sigle,
    type: etab.Type,
    numeroMinistere: etab.NumeroMinistere,
    province: etab.Province,
    ville: etab.Ville,
    commune: etab.Commune,
  };
}

function periodePourGrille(periode) {
  return {
    id: periode.Id,
    type: periode.Type,
    numero: periode.Numero,
    libelle: libellePeriode(periode.Type, periode.Numero),
    dateDebut: periode.DateDebut,
    dateFin: periode.DateFin,
    cloturee: Boolean(periode.Cloturee),
  };
}

async function periodesDeLAnnee(anneeScolaireId, etablissementId) {
  const result = await query(
    `SELECT p.Id, p.AnneeScolaireId, p.Type, p.Numero, p.DateDebut, p.DateFin,
            p.DateProclamation, p.MaximaTotal, p.Cloturee, a.Libelle AS AnneeLibelle
     FROM dbo.Periode p
     JOIN dbo.AnneeScolaire a ON a.Id = p.AnneeScolaireId
     WHERE p.AnneeScolaireId = ? AND a.EtablissementId = ?
     ORDER BY p.Numero`,
    [anneeScolaireId, etablissementId]
  );
  return result.recordset;
}

async function evaluationsAnnuelles(classeId, periodeIds, etablissementId) {
  if (!periodeIds.length) return [];
  const result = await query(
    `SELECT e.EleveId, e.PeriodeId, e.PointsObtenus, e.PointsMax, e.Publie,
            co.Id AS CoursId, co.Nom AS CoursNom, co.Categorie,
            co.MaximaPeriode, co.OrdreBulletin
     FROM dbo.Evaluation e
     JOIN dbo.AttributionCours ac ON ac.Id = e.AttributionCoursId
     JOIN dbo.Cours co ON co.Id = ac.CoursId
     JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
     WHERE ac.ClasseId = ? AND cl.EtablissementId = ? AND e.Publie = 1
       AND e.PeriodeId IN (${periodeIds.map(() => '?').join(',')})
     ORDER BY co.OrdreBulletin, co.Nom`,
    [classeId, etablissementId, ...periodeIds]
  );
  return result.recordset;
}

async function bulletinsAnnuelsDeLaClasse(classeId, periodes, etablissementId) {
  const periodeIds = periodes.map((p) => p.Id);
  const [eleves, evaluations] = await Promise.all([
    elevesDeLaClasse(classeId, etablissementId),
    evaluationsAnnuelles(classeId, periodeIds, etablissementId),
  ]);

  const parEleve = new Map();
  const ordreParCours = new Map();
  evaluations.forEach((row) => {
    if (!parEleve.has(row.EleveId)) parEleve.set(row.EleveId, {});
    const parPeriode = parEleve.get(row.EleveId);
    if (!parPeriode[row.PeriodeId]) parPeriode[row.PeriodeId] = [];
    parPeriode[row.PeriodeId].push(versEvaluationPartagee(row));
    if (row.OrdreBulletin != null && !ordreParCours.has(row.CoursId)) {
      ordreParCours.set(row.CoursId, Number(row.OrdreBulletin));
    }
  });

  const periodesGrille = periodes.map(periodePourGrille);
  const resultats = eleves.map((eleve) => {
    const annuel = agregerBulletinAnnuel({
      periodes: periodesGrille,
      evaluationsParPeriode: parEleve.get(eleve.Id) || {},
    });
    return { eleve, eleveId: eleve.Id, ...annuel };
  });

  return { resultats: calculerPlaces(resultats), ordreParCours, periodesGrille };
}

function grouperLignesAnnuelles(lignes, ordreParCours = new Map()) {
  return ORDRE_CATEGORIES.map((categorie) => {
    const lignesCategorie = trierLignes(
      lignes.filter((l) => (l.categorie || CATEGORIES_BRANCHES.PRINCIPALE) === categorie),
      ordreParCours
    );
    return {
      categorie,
      libelle: LIBELLES_CATEGORIES_BRANCHES[categorie],
      lignes: lignesCategorie,
    };
  }).filter((groupe) => groupe.lignes.length > 0);
}

function payloadBulletinAnnuel({
  etablissement,
  eleve,
  classe,
  periodes,
  resultat,
  ordreParCours,
  anneeLibelle,
}) {
  const lignes = trierLignes(resultat?.lignes || [], ordreParCours);
  return {
    etablissement: etablissementPourReponse(etablissement),
    eleve: elevePourReponse(eleve),
    classe: classePourReponse(classe),
    anneeLibelle,
    periodes: (resultat?.grille?.periodes || periodes.map(periodePourGrille)).map((p) => ({
      ...p,
      libelle: p.libelle || libellePeriode(p.type, p.numero),
    })),
    semestres: resultat?.grille?.semestres || [],
    periodesConcernees: resultat?.periodesConcernees || [],
    groupes: grouperLignesAnnuelles(lignes, ordreParCours),
    lignes,
    total: resultat?.total ?? 0,
    maxima: resultat?.maxima ?? 0,
    pourcentage: resultat?.pourcentage ?? 0,
    mention: resultat?.mention ?? mentionPour(0).libelle,
    reussi: Boolean(resultat?.reussi),
    place: resultat?.place ?? null,
    effectif: resultat?.effectif ?? 0,
  };
}

/* ------------------------------------------------------------------ */
/* Périodes                                                            */
/* ------------------------------------------------------------------ */

router.get('/periodes', exigerPermissions(...LECTURE_BULLETINS), async (req, res, next) => {
  try {
    const result = await query(
      `SELECT p.Id, p.AnneeScolaireId, p.Type, p.Numero, p.DateDebut, p.DateFin,
              p.DateProclamation, p.MaximaTotal, p.Cloturee, a.Libelle AS AnneeLibelle
       FROM dbo.Periode p
       JOIN dbo.AnneeScolaire a ON a.Id = p.AnneeScolaireId
       WHERE a.EtablissementId = ? AND a.Statut = N'en_cours'
       ORDER BY p.Numero`,
      [req.utilisateur.etablissementId]
    );
    return res.json(result.recordset.map(periodePourReponse));
  } catch (err) {
    return next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Bulletins archivés                                                  */
/* ------------------------------------------------------------------ */

router.get('/', exigerPermissions(...LECTURE_BULLETINS), async (req, res, next) => {
  try {
    const { anneeScolaireId, periodeId, classeId, eleveId } = req.query;
    const conditions = ['c.EtablissementId = ?'];
    const params = [req.utilisateur.etablissementId];

    if (estLectureRestreinte(req.utilisateur)) {
      const visibles = await elevesVisibles(req.utilisateur);
      if (visibles.length === 0) return res.json([]);
      conditions.push(`b.EleveId IN (${visibles.map(() => '?').join(',')})`);
      params.push(...visibles);
      conditions.push('b.Publie = 1');
    }

    if (anneeScolaireId) {
      conditions.push('b.AnneeScolaireId = ?');
      params.push(anneeScolaireId);
    }
    if (periodeId) {
      conditions.push('b.PeriodeId = ?');
      params.push(periodeId);
    }
    if (classeId) {
      conditions.push('b.ClasseId = ?');
      params.push(classeId);
    }
    if (eleveId) {
      conditions.push('b.EleveId = ?');
      params.push(eleveId);
    }

    const result = await query(
      `SELECT ${COLONNES_BULLETIN}
       ${JOINTURES_BULLETIN}
       WHERE ${conditions.join(' AND ')}
       ORDER BY b.Place, u.Nom, u.Prenom`,
      params
    );

    return res.json(result.recordset.map(avecLibellePeriode));
  } catch (err) {
    return next(err);
  }
});

/* ------------------------------------------------------------------ */
/* Bulletin calculé à la volée                                         */
/* ------------------------------------------------------------------ */

router.get('/eleve/:eleveId', exigerPermissions(...LECTURE_BULLETINS), async (req, res, next) => {
  try {
    const { eleveId } = req.params;

    if (!(await peutConsulterEleve(req.utilisateur, eleveId))) {
      return res.status(403).json({ message: 'Bulletin non accessible pour cet élève.' });
    }

    const eleve = await lireEleve(eleveId, req.utilisateur.etablissementId);
    if (!eleve) return res.status(404).json({ message: 'Élève introuvable.' });

    const periode = req.query.periodeId
      ? await lirePeriode(req.query.periodeId, req.utilisateur.etablissementId)
      : await periodeParDefaut(req.utilisateur.etablissementId);
    if (!periode) return res.status(404).json({ message: 'Période introuvable.' });

    const classe = await classeDeLEleve(
      eleve,
      periode.AnneeScolaireId,
      req.utilisateur.etablissementId
    );
    if (!classe) {
      return res.status(404).json({ message: 'Aucune classe rattachée à cet élève.' });
    }

    const { resultats, ordreParCours } = await bulletinsDeLaClasse(
      classe.Id,
      periode.Id,
      req.utilisateur.etablissementId
    );
    const resultat = resultats.find((r) => String(r.eleveId) === String(eleve.Id));

    const archive = await query(
      `SELECT TOP (1) b.Id, b.Publie
       FROM dbo.Bulletin b
       JOIN dbo.Classe c ON c.Id = b.ClasseId
       WHERE b.EleveId = ? AND b.PeriodeId = ? AND b.AnneeScolaireId = ?
         AND c.EtablissementId = ?
       ORDER BY b.DateGeneration DESC`,
      [eleve.Id, periode.Id, periode.AnneeScolaireId, req.utilisateur.etablissementId]
    );

    const lignes = trierLignes(resultat?.lignes || [], ordreParCours);
    const archivee = archive.recordset[0] || null;
    // L'élève et le parent ne peuvent imprimer qu'un bulletin publié : on ne
    // leur expose l'identifiant du document archivé que dans ce cas.
    const documentAccessible =
      !estLectureRestreinte(req.utilisateur) || Boolean(archivee?.Publie);

    return res.json({
      bulletinId: documentAccessible ? (archivee?.Id ?? null) : null,
      publie: Boolean(archivee?.Publie),
      eleve: elevePourReponse(eleve),
      classe: classePourReponse(classe),
      periode: periodePourReponse(periode),
      lignes,
      total: resultat?.total ?? 0,
      maxima: resultat?.maxima ?? 0,
      pourcentage: resultat?.pourcentage ?? 0,
      mention: resultat?.mention ?? mentionPour(0).libelle,
      reussi: Boolean(resultat?.reussi),
      place: resultat?.place ?? null,
      effectif: resultat?.effectif ?? 0,
    });
  } catch (err) {
    return next(err);
  }
});

async function chargerBulletinAnnuel(utilisateur, eleveId) {
  if (!(await peutConsulterEleve(utilisateur, eleveId))) {
    const erreur = new Error('Bulletin non accessible pour cet élève.');
    erreur.status = 403;
    throw erreur;
  }

  const eleve = await lireEleve(eleveId, utilisateur.etablissementId);
  if (!eleve) {
    const erreur = new Error('Élève introuvable.');
    erreur.status = 404;
    throw erreur;
  }

  const etablissement = await lireEtablissement(utilisateur.etablissementId);
  const annee =
    (
      await query(
        `SELECT TOP (1) Id, Libelle FROM dbo.AnneeScolaire
         WHERE EtablissementId = ? AND Statut = N'en_cours'`,
        [utilisateur.etablissementId]
      )
    ).recordset[0] || null;

  const anneeId = annee?.Id;
  if (!anneeId) {
    const erreur = new Error('Aucune année scolaire en cours.');
    erreur.status = 404;
    throw erreur;
  }

  const classe = await classeDeLEleve(eleve, anneeId, utilisateur.etablissementId);
  if (!classe) {
    const erreur = new Error('Aucune classe rattachée à cet élève.');
    erreur.status = 404;
    throw erreur;
  }

  const periodes = await periodesDeLAnnee(anneeId, utilisateur.etablissementId);
  const { resultats, ordreParCours, periodesGrille } = await bulletinsAnnuelsDeLaClasse(
    classe.Id,
    periodes,
    utilisateur.etablissementId
  );
  const resultat = resultats.find((r) => String(r.eleveId) === String(eleve.Id));

  return payloadBulletinAnnuel({
    etablissement,
    eleve,
    classe,
    periodes: periodesGrille,
    resultat,
    ordreParCours,
    anneeLibelle: annee?.Libelle || periodes[0]?.AnneeLibelle,
  });
}

router.get('/eleve/:eleveId/annuel', exigerPermissions(...LECTURE_BULLETINS), async (req, res, next) => {
  try {
    return res.json(await chargerBulletinAnnuel(req.utilisateur, req.params.eleveId));
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    return next(err);
  }
});

router.get(
  '/eleve/:eleveId/document-annuel',
  exigerPermissions(...LECTURE_BULLETINS),
  async (req, res, next) => {
    try {
      const payload = await chargerBulletinAnnuel(req.utilisateur, req.params.eleveId);
      return res.type('html').send(rendreDocumentAnnuel(payload));
    } catch (err) {
      if (err.status) return res.status(err.status).json({ message: err.message });
      return next(err);
    }
  }
);

/* ------------------------------------------------------------------ */
/* Génération et publication                                           */
/* ------------------------------------------------------------------ */

router.post(
  '/generation',
  exigerPermissions(PERMISSIONS.BULLETINS_GENERER),
  async (req, res, next) => {
    try {
      const { classeId, periodeId } = req.body || {};
      if (!classeId || !periodeId) {
        return res.status(400).json({ message: 'Classe et période obligatoires.' });
      }

      const classe = await lireClasse(classeId, req.utilisateur.etablissementId);
      if (!classe) return res.status(404).json({ message: 'Classe introuvable.' });

      const periode = await lirePeriode(periodeId, req.utilisateur.etablissementId);
      if (!periode) return res.status(404).json({ message: 'Période introuvable.' });

      const { resultats } = await bulletinsDeLaClasse(
        classe.Id,
        periode.Id,
        req.utilisateur.etablissementId
      );

      let generes = 0;
      for (const resultat of resultats) {
        const valeurs = [
          resultat.total,
          resultat.maxima,
          resultat.pourcentage,
          resultat.place,
          resultat.effectif,
          mentionPour(resultat.pourcentage).libelle,
        ];

        const existant = await query(
          `SELECT TOP (1) b.Id
           FROM dbo.Bulletin b
           JOIN dbo.Classe c ON c.Id = b.ClasseId
           WHERE b.EleveId = ? AND b.PeriodeId = ? AND b.AnneeScolaireId = ?
             AND c.EtablissementId = ?`,
          [
            resultat.eleveId,
            periode.Id,
            periode.AnneeScolaireId,
            req.utilisateur.etablissementId,
          ]
        );

        if (existant.recordset[0]) {
          // Une régénération invalide la publication précédente : l'école
          // revalide les chiffres avant de les rendre visibles à nouveau.
          await query(
            `UPDATE dbo.Bulletin
             SET ClasseId = ?, TotalPoints = ?, MaximaPoints = ?, Pourcentage = ?,
                 Place = ?, EffectifClasse = ?, Mention = ?, Publie = 0,
                 GenereParId = ?, DateGeneration = SYSUTCDATETIME()
             WHERE Id = ?`,
            [classe.Id, ...valeurs, req.utilisateur.id, existant.recordset[0].Id]
          );
        } else {
          await query(
            `INSERT INTO dbo.Bulletin
               (EleveId, AnneeScolaireId, PeriodeId, ClasseId, TotalPoints, MaximaPoints,
                Pourcentage, Place, EffectifClasse, Mention, Format, Publie, GenereParId)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, N'epst', 0, ?)`,
            [
              resultat.eleveId,
              periode.AnneeScolaireId,
              periode.Id,
              classe.Id,
              ...valeurs,
              req.utilisateur.id,
            ]
          );
        }
        generes += 1;
      }

      return res.status(201).json({
        generes,
        classeId: classe.Id,
        periodeId: periode.Id,
        periodeLibelle: libellePeriode(periode.Type, periode.Numero),
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.put(
  '/:id/publication',
  exigerPermissions(PERMISSIONS.BULLETINS_GENERER),
  async (req, res, next) => {
    try {
      const publie = Boolean(req.body?.publie);

      const existant = await query(
        `SELECT TOP (1) ${COLONNES_BULLETIN}, e.Nom AS EtablissementNom
         ${JOINTURES_BULLETIN}
         JOIN dbo.Etablissement e ON e.Id = c.EtablissementId
         WHERE b.Id = ? AND c.EtablissementId = ?`,
        [req.params.id, req.utilisateur.etablissementId]
      );
      const bulletin = existant.recordset[0];
      if (!bulletin) return res.status(404).json({ message: 'Bulletin introuvable.' });

      await query(`UPDATE dbo.Bulletin SET Publie = ? WHERE Id = ?`, [publie ? 1 : 0, bulletin.Id]);

      if (publie) {
        await notifierTuteursEleve(bulletin.EleveId, GABARITS.BULLETIN_DISPONIBLE, {
          eleve: [bulletin.ElevePrenom, bulletin.EleveNom].filter(Boolean).join(' '),
          periode: bulletin.PeriodeId
            ? libellePeriode(bulletin.PeriodeType, bulletin.PeriodeNumero)
            : 'année complète',
          ecole: bulletin.EtablissementNom,
          lienAction: '/bulletins',
        });
      }

      return res.json(avecLibellePeriode({ ...bulletin, Publie: publie ? 1 : 0 }));
    } catch (err) {
      return next(err);
    }
  }
);

/* ------------------------------------------------------------------ */
/* Document imprimable                                                 */
/* ------------------------------------------------------------------ */

function echapper(valeur) {
  return String(valeur ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formaterNombre(valeur, decimales = 2) {
  return Number(valeur || 0)
    .toFixed(decimales)
    .replace('.', ',');
}

function formaterDate(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return String(valeur).slice(0, 10);
  const jour = String(date.getDate()).padStart(2, '0');
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  return `${jour}/${mois}/${date.getFullYear()}`;
}

function libelleSexe(sexe) {
  const valeur = String(sexe || '').toUpperCase();
  if (valeur === 'M') return 'Masculin';
  if (valeur === 'F') return 'Féminin';
  return '—';
}

function champ(libelle, valeur) {
  return `<div class="champ"><span class="champ-libelle">${echapper(libelle)}</span><span class="champ-valeur">${echapper(valeur || '—')}</span></div>`;
}

function coteOuVide(valeur, decimales = 2) {
  if (valeur == null || valeur === '') return '';
  return formaterNombre(valeur, decimales);
}

function rendreDocumentAnnuel(payload) {
  const {
    etablissement,
    eleve,
    classe,
    anneeLibelle,
    periodes = [],
    semestres = [],
    groupes = [],
    total,
    maxima,
    pourcentage: pct,
    mention,
    place,
    effectif,
    reussi,
  } = payload;

  const localisation = [etablissement?.province, etablissement?.ville, etablissement?.commune]
    .filter(Boolean)
    .join(' — ');

  const nbPeriodesSemestre = (semestre) => semestre.periodeIds.length + 1;
  const colspanSemestres = semestres.reduce((s, sem) => s + nbPeriodesSemestre(sem), 0);
  const colspanTotal = 2 + colspanSemestres + 2;

  const enTetePeriodes = semestres
    .map((semestre) =>
      periodes
        .filter((p) => semestre.periodeIds.includes(p.id))
        .map((p) => `<th class="nombre">${echapper(p.libelle)}</th>`)
        .join('') + `<th class="nombre">Total ${echapper(semestre.libelle)}</th>`
    )
    .join('');

  const cellulesLigne = (ligne) =>
    semestres
      .map((semestre) => {
        const periodesSem = periodes.filter((p) => semestre.periodeIds.includes(p.id));
        const cellules = periodesSem
          .map((p) => `<td class="nombre">${coteOuVide(ligne.parPeriode?.[p.id])}</td>`)
          .join('');
        const tot = ligne.totauxSemestre?.[semestre.cle];
        return `${cellules}<td class="nombre sem">${tot ? coteOuVide(tot.points) : ''}</td>`;
      })
      .join('');

  const corps = groupes
    .map((groupe) => {
      const branches = groupe.lignes
        .map(
          (ligne) => `
          <tr>
            <td class="branche">${echapper(ligne.coursNom)}</td>
            <td class="nombre">${formaterNombre(ligne.maximaPeriode, 0)}</td>
            ${cellulesLigne(ligne)}
            <td class="nombre">${ligne.maxima ? coteOuVide(ligne.total) : ''}</td>
            <td class="nombre">${ligne.maxima ? `${coteOuVide(ligne.pourcentage, 1)} %` : ''}</td>
          </tr>`
        )
        .join('');
      return `
          <tr class="categorie">
            <th colspan="${colspanTotal}">${echapper(groupe.libelle)}</th>
          </tr>${branches}`;
    })
    .join('');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Bulletin — ${echapper(eleve.nomComplet)} — ${echapper(anneeLibelle)}</title>
<style>
  @page { size: A4 landscape; margin: 8mm }
  * { box-sizing: border-box }
  body { margin: 0; font-family: 'Times New Roman', Times, serif; font-size: 11px; color: #111; }
  .entete { text-align: center; border-bottom: 2px solid #0a3a6b; padding-bottom: 6px }
  .republique { margin: 0; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; font-size: 12px }
  .devise { margin: 2px 0 0; font-size: 9px; font-style: italic }
  .ministere { margin: 4px 0 0; text-transform: uppercase; font-size: 10.5px }
  .ecole { margin: 8px 0 0; font-size: 15px; font-weight: 700; color: #0a3a6b }
  .ecole-details { margin: 2px 0 0; font-size: 10px }
  .titre { margin: 10px 0 8px; text-align: center; font-size: 14px; letter-spacing: 0.12em; text-transform: uppercase }
  .identite { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 3px 16px; border: 1px solid #1d3348; padding: 7px 9px; margin-bottom: 8px }
  .champ { display: flex; gap: 6px }
  .champ-libelle { color: #445; min-width: 88px }
  .champ-valeur { font-weight: 700 }
  table { width: 100%; border-collapse: collapse }
  th, td { border: 1px solid #1d3348; padding: 3px 5px }
  thead th { background: #0a3a6b; color: #fff; font-size: 9px; text-transform: uppercase }
  thead th.semestre { background: #124e86 }
  tr.categorie th { background: #e8eef4; color: #0a3a6b; text-align: left; font-size: 9.5px; text-transform: uppercase }
  td.nombre, th.nombre { text-align: center; white-space: nowrap }
  td.sem { font-weight: 700; background: #f4f7fa }
  tfoot td { background: #e8eef4; font-weight: 700 }
  .synthese { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 10px }
  .case { border: 1px solid #1d3348; padding: 6px; text-align: center }
  .valeur { display: block; font-size: 14px; font-weight: 700; color: #0a3a6b }
  .libelle { font-size: 9px; text-transform: uppercase }
  .verdict { margin-top: 8px; text-align: center; font-weight: 700; text-transform: uppercase; padding: 5px; border: 1px solid }
  .verdict-reussi { color: #0f7a4c; border-color: #0f7a4c }
  .verdict-echec { color: #b42318; border-color: #b42318 }
  .note { margin: 6px 0 0; font-size: 9px; font-style: italic; color: #445 }
  .signatures { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-top: 22px }
  .signature { text-align: center }
  .trait { margin-top: 28px; border-top: 1px solid #111 }
  .pied { margin-top: 12px; font-size: 8.5px; text-align: center; color: #445 }
</style>
</head>
<body>
  <header class="entete">
    <p class="republique">République Démocratique du Congo</p>
    <p class="devise">Justice — Paix — Travail</p>
    <p class="ministere">Ministère de l'Enseignement Primaire, Secondaire et Technique</p>
    <p class="ecole">${echapper(etablissement?.nom || '')}</p>
    <p class="ecole-details">
      N° d'identification ministériel : ${echapper(etablissement?.numeroMinistere || 'non renseigné')}
      ${localisation ? ` &middot; ${echapper(localisation)}` : ''}
    </p>
  </header>

  <h1 class="titre">Bulletin scolaire — Année ${echapper(anneeLibelle || '')}</h1>

  <section class="identite">
    ${champ('Nom', eleve.nom)}
    ${champ('Post-nom', eleve.postnom)}
    ${champ('Prénom', eleve.prenom)}
    ${champ('Sexe', libelleSexe(eleve.sexe))}
    ${champ('Né(e) le', formaterDate(eleve.dateNaissance))}
    ${champ('Lieu de naissance', eleve.lieuNaissance)}
    ${champ('Classe', classe.nom)}
    ${champ('Niveau', classe.niveau)}
    ${champ('Matricule', eleve.matricule)}
  </section>

  <table>
    <thead>
      <tr>
        <th rowspan="2">Branches d'études</th>
        <th rowspan="2" class="nombre">Maxima</th>
        ${semestres
          .map(
            (s) =>
              `<th class="semestre" colspan="${nbPeriodesSemestre(s)}">${echapper(s.libelle)}</th>`
          )
          .join('')}
        <th rowspan="2" class="nombre">Total</th>
        <th rowspan="2" class="nombre">%</th>
      </tr>
      <tr>${enTetePeriodes}</tr>
    </thead>
    <tbody>${corps}
    </tbody>
    <tfoot>
      <tr>
        <td>Total général</td>
        <td class="nombre"></td>
        ${semestres
          .flatMap((s) => [
            ...periodes.filter((p) => s.periodeIds.includes(p.id)).map(() => '<td></td>'),
            '<td class="nombre sem"></td>',
          ])
          .join('')}
        <td class="nombre">${maxima ? coteOuVide(total) : ''}</td>
        <td class="nombre">${maxima ? `${coteOuVide(pct, 1)} %` : ''}</td>
      </tr>
    </tfoot>
  </table>

  <p class="note">Les cases des périodes ou semestres non encore cotés restent vides. Seules les périodes commencées sont concernées.</p>

  <section class="synthese">
    <div class="case"><span class="valeur">${maxima ? `${coteOuVide(total)} / ${coteOuVide(maxima, 0)}` : '—'}</span><span class="libelle">Total des points</span></div>
    <div class="case"><span class="valeur">${maxima ? `${coteOuVide(pct, 1)} %` : '—'}</span><span class="libelle">Pourcentage</span></div>
    <div class="case"><span class="valeur">${place ? `${place} / ${effectif}` : '—'}</span><span class="libelle">Place</span></div>
    <div class="case"><span class="valeur">${echapper(mention || '—')}</span><span class="libelle">Mention</span></div>
  </section>

  <p class="verdict ${reussi ? 'verdict-reussi' : 'verdict-echec'}">
    ${reussi ? 'Réussi' : 'Échec'} — seuil de réussite ${SEUIL_REUSSITE} %
  </p>

  <section class="signatures">
    <div class="signature"><div class="trait"></div><p>Le titulaire${classe.titulaireNom ? ` — ${echapper(classe.titulaireNom)}` : ''}</p></div>
    <div class="signature"><div class="trait"></div><p>Le chef d'établissement</p></div>
    <div class="signature"><div class="trait"></div><p>Le parent / tuteur</p></div>
  </section>
  <p class="pied">Document généré par Eduram le ${formaterDate(new Date())} — sceau et signatures obligatoires pour toute valeur officielle.</p>
</body>
</html>`;
}

function lignesGroupe(groupe) {
  const branches = groupe.lignes
    .map(
      (ligne) => `
          <tr>
            <td class="branche">${echapper(ligne.coursNom)}</td>
            <td class="nombre">${formaterNombre(ligne.points)}</td>
            <td class="nombre">${formaterNombre(ligne.maxima, 0)}</td>
            <td class="nombre">${formaterNombre(ligne.pourcentage, 1)} %</td>
          </tr>`
    )
    .join('');

  return `
          <tr class="categorie">
            <th colspan="4">${echapper(groupe.libelle)}</th>
          </tr>${branches}
          <tr class="sous-total">
            <td>Sous-total</td>
            <td class="nombre">${formaterNombre(groupe.total)}</td>
            <td class="nombre">${formaterNombre(groupe.maxima, 0)}</td>
            <td class="nombre">${formaterNombre(groupe.pourcentage, 1)} %</td>
          </tr>`;
}

function rendreDocument({ etablissement, eleve, classe, periode, resultat, groupes }) {
  const localisation = [etablissement?.Province, etablissement?.Ville, etablissement?.Commune]
    .filter(Boolean)
    .join(' — ');
  const pct = Number(resultat.pourcentage || 0);
  const reussi = pct >= SEUIL_REUSSITE;

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Bulletin — ${echapper(eleve.nomComplet)} — ${echapper(periode.libelle)}</title>
<style>
  @page { size: A4; margin: 12mm }
  * { box-sizing: border-box }
  body {
    margin: 0;
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 11px;
    color: #121826;
    line-height: 1.4;
  }
  .entete { text-align: center; border-bottom: 2px solid #0a3a6b; padding-bottom: 8px }
  .entete .republique { font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em }
  .entete .ministere { font-size: 10.5px; text-transform: uppercase }
  .entete .ecole { margin-top: 6px; font-size: 14px; font-weight: 700; color: #0a3a6b }
  .entete .ecole-details { font-size: 10px; color: #5c6678 }
  .titre {
    margin: 12px 0;
    text-align: center;
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .identite {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px 24px;
    border: 1px solid #b8c4cf;
    padding: 8px 10px;
    margin-bottom: 12px;
  }
  .champ { display: flex; gap: 6px }
  .champ-libelle { color: #5c6678; min-width: 92px }
  .champ-valeur { font-weight: 600 }
  table { width: 100%; border-collapse: collapse }
  th, td { border: 1px solid #b8c4cf; padding: 4px 7px; text-align: left }
  thead th {
    background: #0a3a6b;
    color: #fff;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  tr.categorie th {
    background: #eef3f7;
    color: #0a3a6b;
    font-size: 10px;
    text-transform: uppercase;
  }
  tr.sous-total td { background: #f7f9fb; font-weight: 600 }
  td.nombre, th.nombre { text-align: right; white-space: nowrap }
  td.branche { padding-left: 14px }
  tfoot td { background: #eef3f7; font-weight: 700 }
  .synthese {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin-top: 12px;
  }
  .synthese .case { border: 1px solid #b8c4cf; padding: 6px 8px; text-align: center }
  .synthese .valeur { display: block; font-size: 15px; font-weight: 700; color: #0a3a6b }
  .synthese .libelle { font-size: 9.5px; text-transform: uppercase; color: #5c6678 }
  .verdict {
    margin-top: 10px;
    padding: 6px 10px;
    text-align: center;
    font-weight: 700;
    text-transform: uppercase;
    border: 1px solid;
  }
  .verdict-reussi { color: #0f7a4c; border-color: #0f7a4c }
  .verdict-echec { color: #b42318; border-color: #b42318 }
  .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 28px }
  .signature { text-align: center }
  .signature .trait { margin-top: 34px; border-top: 1px solid #121826 }
  .signature .role { font-size: 10px; color: #5c6678 }
  .pied { margin-top: 18px; font-size: 9px; color: #5c6678; text-align: center }
</style>
</head>
<body>
  <header class="entete">
    <p class="republique">République Démocratique du Congo</p>
    <p class="ministere">Ministère de l'Enseignement Primaire, Secondaire et Technique</p>
    <p class="ecole">${echapper(etablissement?.Nom)}</p>
    <p class="ecole-details">
      N° d'identification ministériel : ${echapper(etablissement?.NumeroMinistere || 'non renseigné')}
      ${localisation ? ` &middot; ${echapper(localisation)}` : ''}
    </p>
  </header>

  <h1 class="titre">Bulletin de la ${echapper(periode.libelle)} — Année scolaire ${echapper(periode.anneeLibelle)}</h1>

  <section class="identite">
    ${champ('Nom', eleve.nom)}
    ${champ('Classe', classe.nom)}
    ${champ('Post-nom', eleve.postnom)}
    ${champ('Niveau', classe.niveau)}
    ${champ('Prénom', eleve.prenom)}
    ${champ('Matricule', eleve.matricule)}
    ${champ('Sexe', libelleSexe(eleve.sexe))}
    ${champ('Né(e) le', formaterDate(eleve.dateNaissance))}
    ${champ('Lieu de naissance', eleve.lieuNaissance)}
    ${champ('Année scolaire', periode.anneeLibelle)}
  </section>

  <table>
    <thead>
      <tr>
        <th>Branche</th>
        <th class="nombre">Points obtenus</th>
        <th class="nombre">Maximum</th>
        <th class="nombre">Pourcentage</th>
      </tr>
    </thead>
    <tbody>${groupes.map(lignesGroupe).join('')}
    </tbody>
    <tfoot>
      <tr>
        <td>Total général</td>
        <td class="nombre">${formaterNombre(resultat.total)}</td>
        <td class="nombre">${formaterNombre(resultat.maxima, 0)}</td>
        <td class="nombre">${formaterNombre(pct, 1)} %</td>
      </tr>
    </tfoot>
  </table>

  <section class="synthese">
    <div class="case">
      <span class="valeur">${formaterNombre(resultat.total)} / ${formaterNombre(resultat.maxima, 0)}</span>
      <span class="libelle">Total des points</span>
    </div>
    <div class="case">
      <span class="valeur">${formaterNombre(pct, 1)} %</span>
      <span class="libelle">Pourcentage général</span>
    </div>
    <div class="case">
      <span class="valeur">${resultat.place ? `${resultat.place} / ${resultat.effectif}` : '—'}</span>
      <span class="libelle">Place dans la classe</span>
    </div>
    <div class="case">
      <span class="valeur">${echapper(resultat.mention)}</span>
      <span class="libelle">Mention</span>
    </div>
  </section>

  <p class="verdict ${reussi ? 'verdict-reussi' : 'verdict-echec'}">
    ${reussi ? 'Réussi' : 'Échec'} — seuil de réussite fixé à ${SEUIL_REUSSITE} %
  </p>

  <section class="signatures">
    <div class="signature">
      <div class="trait"></div>
      <p class="role">Le titulaire de classe${classe.titulaireNom ? ` — ${echapper(classe.titulaireNom)}` : ''}</p>
    </div>
    <div class="signature">
      <div class="trait"></div>
      <p class="role">Le chef d'établissement</p>
    </div>
  </section>

  <p class="pied">
    Document généré par Eduram le ${formaterDate(new Date())} — sceau et signatures obligatoires pour toute valeur officielle.
  </p>
</body>
</html>`;
}

router.get('/:id/document', exigerPermissions(...LECTURE_BULLETINS), async (req, res, next) => {
  try {
    const result = await query(
      `SELECT TOP (1) ${COLONNES_BULLETIN}
       ${JOINTURES_BULLETIN}
       WHERE b.Id = ? AND c.EtablissementId = ?`,
      [req.params.id, req.utilisateur.etablissementId]
    );
    const bulletin = result.recordset[0];
    if (!bulletin) return res.status(404).json({ message: 'Bulletin introuvable.' });

    if (estLectureRestreinte(req.utilisateur)) {
      if (!(await peutConsulterEleve(req.utilisateur, bulletin.EleveId))) {
        return res.status(403).json({ message: 'Bulletin non accessible pour cet élève.' });
      }
      if (!bulletin.Publie) {
        return res.status(403).json({ message: 'Ce bulletin n’est pas encore publié.' });
      }
    }

    const etablissement = await query(
      `SELECT TOP (1) Nom, Sigle, NumeroMinistere, Province, Ville, Commune
       FROM dbo.Etablissement WHERE Id = ?`,
      [req.utilisateur.etablissementId]
    );

    const eleve = await lireEleve(bulletin.EleveId, req.utilisateur.etablissementId);
    const classe = await lireClasse(bulletin.ClasseId, req.utilisateur.etablissementId);
    const periode = bulletin.PeriodeId
      ? await lirePeriode(bulletin.PeriodeId, req.utilisateur.etablissementId)
      : null;

    if (!eleve || !classe || !periode) {
      return res.status(404).json({ message: 'Données du bulletin incomplètes.' });
    }

    const { resultats, ordreParCours } = await bulletinsDeLaClasse(
      classe.Id,
      periode.Id,
      req.utilisateur.etablissementId
    );
    const calcule = resultats.find((r) => String(r.eleveId) === String(bulletin.EleveId));

    // Les chiffres archivés font foi : le recalcul ne sert qu'au détail par branche.
    const resultat = {
      total: bulletin.TotalPoints == null ? (calcule?.total ?? 0) : Number(bulletin.TotalPoints),
      maxima: bulletin.MaximaPoints == null ? (calcule?.maxima ?? 0) : Number(bulletin.MaximaPoints),
      pourcentage:
        bulletin.Pourcentage == null ? (calcule?.pourcentage ?? 0) : Number(bulletin.Pourcentage),
      place: bulletin.Place == null ? (calcule?.place ?? null) : Number(bulletin.Place),
      effectif:
        bulletin.EffectifClasse == null
          ? (calcule?.effectif ?? 0)
          : Number(bulletin.EffectifClasse),
      mention: bulletin.Mention || mentionPour(calcule?.pourcentage ?? 0).libelle,
    };

    const html = rendreDocument({
      etablissement: etablissement.recordset[0] || null,
      eleve: elevePourReponse(eleve),
      classe: classePourReponse(classe),
      periode: periodePourReponse(periode),
      resultat,
      groupes: grouperParCategorie(calcule?.lignes || [], ordreParCours),
    });

    return res.type('html').send(html);
  } catch (err) {
    return next(err);
  }
});

export default router;
