import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query } from '../../db/pool.js';
import { ROLES, ROLES_ADMIN_ECOLE } from '@eduram/shared';

export function genererMotDePasse() {
  const raw = crypto.randomBytes(9).toString('base64url');
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}A1`;
}

async function emailDisponible(email) {
  const r = await query(`SELECT TOP 1 Id FROM dbo.Utilisateur WHERE LOWER(Email) = LOWER(?)`, [
    email.trim(),
  ]);
  return !r.recordset[0];
}

async function anneeEnCours(etablissementId) {
  const r = await query(
    `SELECT TOP 1 Id FROM dbo.AnneeScolaire WHERE EtablissementId = ? AND Statut = N'en_cours'`,
    [etablissementId]
  );
  return r.recordset[0]?.Id || null;
}

export async function listerUtilisateurs(etablissementId, roleFiltre) {
  const params = [etablissementId];
  let sql = `
    SELECT u.Id, u.Role, u.Email, u.Nom, u.Postnom, u.Prenom, u.Telephone, u.StatutCompte, u.DateCreation,
           pe.Matricule AS MatriculeEleve, pe.ClasseActuelleId, c.Nom AS ClasseNom, pe.OptionScolaire,
           pe.TuteurNom, pe.TuteurPrenom, pe.TuteurEmail, pe.TuteurTelephone,
           pen.Matricule AS MatriculeEnseignant
    FROM dbo.Utilisateur u
    LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
    LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
    LEFT JOIN dbo.ProfilEnseignant pen ON pen.UtilisateurId = u.Id
    WHERE u.EtablissementId = ?`;
  if (roleFiltre) {
    sql += ` AND u.Role = ?`;
    params.push(roleFiltre);
  }
  sql += ` ORDER BY u.Role, u.Nom, u.Prenom`;
  const r = await query(sql, params);
  return r.recordset;
}

/** Élèves dont le tuteur n’a pas encore de compte parent lié. */
export async function listerElevesSansCompteParent(etablissementId) {
  const r = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, u.Email,
            pe.Matricule, pe.TuteurNom, pe.TuteurPostnom, pe.TuteurPrenom,
            pe.TuteurTelephone, pe.TuteurEmail, pe.TuteurProfession, pe.TuteurAdresse,
            pe.TuteurLienParente, c.Nom AS ClasseNom, pe.OptionScolaire
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
     WHERE u.EtablissementId = ? AND u.Role = N'eleve'
       AND pe.TuteurEmail IS NOT NULL AND LTRIM(RTRIM(pe.TuteurEmail)) <> N''
       AND NOT EXISTS (
         SELECT 1 FROM dbo.ParentEleve lien WHERE lien.EleveId = u.Id
       )
     ORDER BY u.Nom, u.Prenom`,
    [etablissementId]
  );
  return r.recordset;
}

async function creerCompteBase({
  etablissementId,
  role,
  email,
  motDePasse,
  nom,
  postnom,
  prenom,
  telephone,
}) {
  if (!(await emailDisponible(email))) {
    const err = new Error('Cette adresse e-mail est déjà utilisée.');
    err.status = 409;
    throw err;
  }
  // Le mot de passe est choisi ou généré par l'école : son titulaire devra le
  // remplacer à sa première connexion.
  const mdp = motDePasse || genererMotDePasse();
  const hash = await bcrypt.hash(mdp, 10);
  const inserted = await query(
    `INSERT INTO dbo.Utilisateur
      (EtablissementId, Role, Email, MotDePasseHash, Nom, Postnom, Prenom, Telephone,
       DoitChangerMotDePasse)
     OUTPUT INSERTED.Id, INSERTED.Email, INSERTED.Role, INSERTED.Nom, INSERTED.Prenom, INSERTED.Postnom
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      etablissementId,
      role,
      email.trim().toLowerCase(),
      hash,
      nom.trim(),
      postnom?.trim() || null,
      prenom?.trim() || null,
      telephone || null,
    ]
  );
  return { utilisateur: inserted.recordset[0], motDePasseTemporaire: mdp };
}

export async function creerEleve(etablissementId, data) {
  const {
    matricule,
    nom,
    postnom,
    prenom,
    email,
    telephone,
    dateNaissance,
    lieuNaissance,
    sexe,
    adresse,
    optionScolaire,
    classeId,
    motDePasse,
    tuteur,
  } = data;

  if (!matricule || !nom || !prenom || !email || !classeId) {
    const err = new Error('Matricule, nom, prénom, e-mail et classe sont requis.');
    err.status = 400;
    throw err;
  }
  if (!tuteur?.nom || !tuteur?.prenom || !tuteur?.telephone) {
    const err = new Error('Les coordonnées du tuteur (nom, prénom, téléphone) sont requises.');
    err.status = 400;
    throw err;
  }

  const classe = await query(
    `SELECT Id FROM dbo.Classe WHERE Id = ? AND EtablissementId = ?`,
    [classeId, etablissementId]
  );
  if (!classe.recordset[0]) {
    const err = new Error('Classe introuvable dans cet établissement.');
    err.status = 400;
    throw err;
  }

  const { utilisateur, motDePasseTemporaire } = await creerCompteBase({
    etablissementId,
    role: ROLES.ELEVE,
    email,
    motDePasse,
    nom,
    postnom,
    prenom,
    telephone,
  });

  await query(
    `INSERT INTO dbo.ProfilEleve
      (UtilisateurId, EtablissementId, Matricule, DateNaissance, LieuNaissance, Sexe, Adresse,
       OptionScolaire, ClasseActuelleId, StatutScolaire, TuteurNom, TuteurPostnom, TuteurPrenom,
       TuteurTelephone, TuteurEmail, TuteurProfession, TuteurAdresse, TuteurLienParente)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, N'actif', ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      utilisateur.Id,
      etablissementId,
      matricule.trim(),
      dateNaissance || null,
      lieuNaissance || null,
      sexe || null,
      adresse || null,
      optionScolaire || null,
      classeId,
      tuteur.nom.trim(),
      tuteur.postnom?.trim() || null,
      tuteur.prenom.trim(),
      tuteur.telephone.trim(),
      tuteur.email?.trim()?.toLowerCase() || null,
      tuteur.profession || null,
      tuteur.adresse || null,
      tuteur.lienParente || 'Père/Mère',
    ]
  );

  const anneeId = await anneeEnCours(etablissementId);
  if (anneeId) {
    await query(
      `INSERT INTO dbo.Inscription (EleveId, ClasseId, AnneeScolaireId, DateInscription, Statut)
       VALUES (?, ?, ?, CONVERT(date, GETDATE()), N'inscrit')`,
      [utilisateur.Id, classeId, anneeId]
    );
  }

  return { utilisateur, motDePasseTemporaire, role: ROLES.ELEVE };
}

export async function creerEnseignant(etablissementId, data) {
  const {
    matricule,
    nom,
    postnom,
    prenom,
    email,
    telephone,
    diplome,
    specialite,
    dateEmbauche,
    motDePasse,
    coursIds,
  } = data;

  if (!matricule || !nom || !prenom || !email) {
    const err = new Error('Matricule, nom, prénom et e-mail sont requis.');
    err.status = 400;
    throw err;
  }

  const { utilisateur, motDePasseTemporaire } = await creerCompteBase({
    etablissementId,
    role: ROLES.ENSEIGNANT,
    email,
    motDePasse,
    nom,
    postnom,
    prenom,
    telephone,
  });

  await query(
    `INSERT INTO dbo.ProfilEnseignant
      (UtilisateurId, EtablissementId, Matricule, Diplome, Specialite, DateEmbauche, StatutEmploi)
     VALUES (?, ?, ?, ?, ?, ?, N'actif')`,
    [
      utilisateur.Id,
      etablissementId,
      matricule.trim(),
      diplome || null,
      specialite || null,
      dateEmbauche || null,
    ]
  );

  const anneeId = await anneeEnCours(etablissementId);
  const ids = Array.isArray(coursIds) ? coursIds.map(Number).filter(Boolean) : [];
  if (anneeId && ids.length) {
    const classes = await query(
      `SELECT TOP 1 Id FROM dbo.Classe WHERE EtablissementId = ? AND AnneeScolaireId = ?`,
      [etablissementId, anneeId]
    );
    const classeId = classes.recordset[0]?.Id;
    if (classeId) {
      for (const coursId of ids) {
        const ok = await query(
          `SELECT Id FROM dbo.Cours WHERE Id = ? AND EtablissementId = ?`,
          [coursId, etablissementId]
        );
        if (ok.recordset[0]) {
          await query(
            `INSERT INTO dbo.AttributionCours
              (EnseignantId, CoursId, ClasseId, AnneeScolaireId, Coefficient, VolumeHoraireHebdo)
             VALUES (?, ?, ?, ?, 1, 4)`,
            [utilisateur.Id, coursId, classeId, anneeId]
          );
        }
      }
    }
  }

  return { utilisateur, motDePasseTemporaire, role: ROLES.ENSEIGNANT, coursIds: ids };
}

/**
 * Crée le compte parent à partir des données tuteur déjà saisies sur l’élève.
 * Body: { eleveId } - optionnel emailParent pour override.
 */
export async function creerParentDepuisEleve(etablissementId, data) {
  const eleveId = Number(data.eleveId);
  if (!eleveId) {
    const err = new Error('Sélectionnez un élève.');
    err.status = 400;
    throw err;
  }

  const eleves = await query(
    `SELECT u.Id, pe.*
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     WHERE u.Id = ? AND u.EtablissementId = ? AND u.Role = N'eleve'`,
    [eleveId, etablissementId]
  );
  const pe = eleves.recordset[0];
  if (!pe) {
    const err = new Error('Élève introuvable.');
    err.status = 404;
    throw err;
  }
  if (!pe.TuteurNom || !pe.TuteurPrenom) {
    const err = new Error('Aucun tuteur renseigné pour cet élève.');
    err.status = 400;
    throw err;
  }

  const email =
    (data.email || pe.TuteurEmail || '').trim().toLowerCase() ||
    `tuteur.${eleveId}@eduram.local`;

  const dejaLie = await query(`SELECT ParentId FROM dbo.ParentEleve WHERE EleveId = ?`, [eleveId]);
  if (dejaLie.recordset[0]) {
    const err = new Error('Un compte parent est déjà lié à cet élève.');
    err.status = 409;
    throw err;
  }

  // Réutiliser un parent existant avec le même e-mail
  const existant = await query(
    `SELECT Id FROM dbo.Utilisateur WHERE LOWER(Email) = LOWER(?) AND EtablissementId = ? AND Role = N'parent'`,
    [email, etablissementId]
  );
  if (existant.recordset[0]) {
    await query(
      `INSERT INTO dbo.ParentEleve (ParentId, EleveId, LienParente) VALUES (?, ?, ?)`,
      [existant.recordset[0].Id, eleveId, pe.TuteurLienParente || null]
    );
    return {
      utilisateur: { Id: existant.recordset[0].Id, Email: email, Role: ROLES.PARENT },
      motDePasseTemporaire: null,
      message:
        'Parent existant rattaché à l’élève. Les identifiants déjà remis restent valables.',
      role: ROLES.PARENT,
    };
  }

  const { utilisateur, motDePasseTemporaire } = await creerCompteBase({
    etablissementId,
    role: ROLES.PARENT,
    email,
    motDePasse: data.motDePasse,
    nom: pe.TuteurNom,
    postnom: pe.TuteurPostnom,
    prenom: pe.TuteurPrenom,
    telephone: pe.TuteurTelephone,
  });

  await query(
    `INSERT INTO dbo.ProfilParent (UtilisateurId, Profession, Adresse, CanalPrefere)
     VALUES (?, ?, ?, N'email')`,
    [utilisateur.Id, pe.TuteurProfession || null, pe.TuteurAdresse || null]
  );

  await query(
    `INSERT INTO dbo.ParentEleve (ParentId, EleveId, LienParente) VALUES (?, ?, ?)`,
    [utilisateur.Id, eleveId, pe.TuteurLienParente || null]
  );

  return { utilisateur, motDePasseTemporaire, role: ROLES.PARENT };
}

export async function creerStaff(etablissementId, data) {
  const { role, nom, postnom, prenom, email, telephone, motDePasse } = data;

  if (!ROLES_ADMIN_ECOLE.includes(role)) {
    const err = new Error(
      'Rôle invalide. Choisissez : secrétaire, économe, directeur des études ou directeur de discipline.'
    );
    err.status = 400;
    throw err;
  }
  if (!nom || !prenom || !email) {
    const err = new Error('Nom, prénom et e-mail sont requis.');
    err.status = 400;
    throw err;
  }

  const { utilisateur, motDePasseTemporaire } = await creerCompteBase({
    etablissementId,
    role,
    email,
    motDePasse,
    nom,
    postnom,
    prenom,
    telephone,
  });

  return { utilisateur, motDePasseTemporaire, role };
}
