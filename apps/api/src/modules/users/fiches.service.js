import { query } from '../../db/pool.js';
import { ROLES, normaliserTelephoneRdc } from '@eduram/shared';

/*
 * Fiches élève et parent modifiables par l'administration. Tout est contrôlé
 * avant la première écriture : une fiche refusée n'est jamais à moitié
 * enregistrée.
 */

const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STATUTS_COMPTE = ['actif', 'inactif'];

function erreur(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function texte(valeur, max, libelle) {
  const t = String(valeur ?? '').trim();
  if (t.length > max) throw erreur(400, `${libelle} : ${max} caractères au plus.`);
  return t || null;
}

function jourIso(valeur) {
  if (!valeur) return null;
  if (valeur instanceof Date) {
    const mois = String(valeur.getMonth() + 1).padStart(2, '0');
    return `${valeur.getFullYear()}-${mois}-${String(valeur.getDate()).padStart(2, '0')}`;
  }
  return String(valeur).slice(0, 10);
}

function lireDateNaissance(valeur) {
  const jour = jourIso(valeur);
  if (!jour) return null;
  const date = new Date(`${jour}T00:00:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour) || Number.isNaN(date.getTime()) || jourIso(date) !== jour) {
    throw erreur(400, 'Date de naissance invalide.');
  }
  if (jour > jourIso(new Date())) {
    throw erreur(400, 'La date de naissance ne peut pas être dans le futur.');
  }
  return jour;
}

function lireEmail(valeur, libelle) {
  const email = texte(valeur, 150, libelle)?.toLowerCase() || null;
  if (email && !EMAIL_VALIDE.test(email)) throw erreur(400, `${libelle} : adresse invalide.`);
  return email;
}

/** Numéro normalisé ; l'écriture déjà enregistrée est gardée si le numéro ne change pas. */
function lireTelephone(valeur, actuel, libelle) {
  const saisie = String(valeur ?? '').trim();
  if (!saisie || saisie === actuel) return saisie || null;
  const normalise = normaliserTelephoneRdc(saisie);
  if (!normalise) throw erreur(400, `${libelle} : numéro congolais invalide.`);
  return normalise === normaliserTelephoneRdc(actuel) ? actuel : normalise;
}

/** Nom, contact et statut du compte, communs aux deux fiches. */
function lireIdentite(data, actuel) {
  const statutCompte = data.statutCompte || actuel.StatutCompte;
  if (statutCompte !== actuel.StatutCompte && !STATUTS_COMPTE.includes(statutCompte)) {
    throw erreur(400, 'Statut de compte inconnu.');
  }
  const identite = {
    nom: texte(data.nom, 80, 'Nom'),
    postnom: texte(data.postnom, 80, 'Post-nom'),
    prenom: texte(data.prenom, 80, 'Prénom'),
    email: lireEmail(data.email, 'E-mail de connexion'),
    telephone: lireTelephone(data.telephone, actuel.Telephone, 'Téléphone'),
    statutCompte,
  };
  if (!identite.nom || !identite.prenom) throw erreur(400, 'Le nom et le prénom sont obligatoires.');
  return identite;
}

async function verifierIdentifiantsLibres(id, { email, telephone }) {
  if (email) {
    const r = await query(
      `SELECT TOP (1) Id FROM dbo.Utilisateur WHERE LOWER(Email) = LOWER(?) AND Id <> ?`,
      [email, id]
    );
    if (r.recordset[0]) throw erreur(409, 'Cette adresse e-mail est déjà utilisée.');
  }
  const normalise = normaliserTelephoneRdc(telephone);
  if (normalise) {
    // Les numéros anciens peuvent contenir des espaces ou être au format local.
    const r = await query(
      `SELECT TOP (1) Id FROM dbo.Utilisateur
       WHERE REPLACE(REPLACE(Telephone, ' ', ''), '-', '') IN (?, ?) AND Id <> ?`,
      [normalise, `0${normalise.slice(4)}`, id]
    );
    if (r.recordset[0]) throw erreur(409, 'Ce numéro de téléphone est déjà utilisé.');
  }
}

async function enregistrerIdentite(id, i) {
  await query(
    `UPDATE dbo.Utilisateur
     SET Nom = ?, Postnom = ?, Prenom = ?, Email = ?, Telephone = ?, StatutCompte = ?
     WHERE Id = ?`,
    [i.nom, i.postnom, i.prenom, i.email, i.telephone, i.statutCompte, id]
  );
}

async function journaliser(auteurId, action, cibleType, id) {
  await query(
    `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId) VALUES (?, ?, ?, ?)`,
    [auteurId, action, cibleType, String(id)]
  );
}

function lireId(id, message) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw erreur(404, message);
  return n;
}

/* ------------------------------------------------------------------ */
/* Élève                                                               */
/* ------------------------------------------------------------------ */

async function lireEleve(etablissementId, id) {
  const eleveId = lireId(id, 'Élève introuvable.');
  const r = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, u.Email, u.Telephone, u.StatutCompte,
            pe.Matricule, pe.DateNaissance, pe.LieuNaissance, pe.Sexe, pe.Adresse,
            pe.OptionScolaire, pe.ClasseActuelleId, pe.TuteurNom, pe.TuteurPostnom,
            pe.TuteurPrenom, pe.TuteurTelephone, pe.TuteurEmail, pe.TuteurProfession,
            pe.TuteurAdresse, pe.TuteurLienParente
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     WHERE u.Id = ? AND u.EtablissementId = ? AND u.Role = ?`,
    [eleveId, etablissementId, ROLES.ELEVE]
  );
  if (!r.recordset[0]) throw erreur(404, 'Élève introuvable.');
  return r.recordset[0];
}

/** Classes de l'année en cours, seules proposées pour un changement de classe. */
async function classesEnCours(etablissementId) {
  const r = await query(
    `SELECT c.Id, c.Nom, c.Niveau, c.AnneeScolaireId
     FROM dbo.Classe c
     JOIN dbo.AnneeScolaire an ON an.Id = c.AnneeScolaireId
     WHERE c.EtablissementId = ? AND an.Statut = N'en_cours'
     ORDER BY c.Nom`,
    [etablissementId]
  );
  return r.recordset;
}

export async function ficheEleve(etablissementId, id) {
  const eleve = await lireEleve(etablissementId, id);
  const parents = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, lien.LienParente
     FROM dbo.ParentEleve lien
     JOIN dbo.Utilisateur u ON u.Id = lien.ParentId
     WHERE lien.EleveId = ? AND u.EtablissementId = ?
     ORDER BY u.Nom, u.Prenom`,
    [eleve.Id, etablissementId]
  );
  return {
    ...eleve,
    DateNaissance: jourIso(eleve.DateNaissance),
    Parents: parents.recordset,
    Classes: await classesEnCours(etablissementId),
  };
}

export async function modifierEleve(etablissementId, id, data, auteurId) {
  const actuel = await lireEleve(etablissementId, id);
  const identite = lireIdentite(data, actuel);
  if (!identite.email) throw erreur(400, 'L’e-mail de connexion de l’élève est obligatoire.');

  const matricule = texte(data.matricule, 40, 'Matricule');
  if (!matricule) throw erreur(400, 'Le matricule est obligatoire.');
  const sexe = data.sexe || null;
  if (sexe && !['M', 'F'].includes(sexe)) throw erreur(400, 'Genre inconnu.');

  const t = data.tuteur || {};
  const profil = {
    dateNaissance: lireDateNaissance(data.dateNaissance),
    lieuNaissance: texte(data.lieuNaissance, 100, 'Lieu de naissance'),
    adresse: texte(data.adresse, 250, 'Adresse'),
    option: texte(data.optionScolaire, 100, 'Option'),
    tuteurNom: texte(t.nom, 80, 'Nom du tuteur'),
    tuteurPostnom: texte(t.postnom, 80, 'Post-nom du tuteur'),
    tuteurPrenom: texte(t.prenom, 80, 'Prénom du tuteur'),
    tuteurTelephone: lireTelephone(t.telephone, actuel.TuteurTelephone, 'Téléphone du tuteur'),
    tuteurEmail: lireEmail(t.email, 'E-mail du tuteur'),
    tuteurProfession: texte(t.profession, 100, 'Profession du tuteur'),
    tuteurAdresse: texte(t.adresse, 250, 'Adresse du tuteur'),
    tuteurLien: texte(t.lienParente, 60, 'Lien de parenté'),
  };
  if (!profil.tuteurNom || !profil.tuteurPrenom || !profil.tuteurTelephone) {
    throw erreur(400, 'Les coordonnées du tuteur (nom, prénom, téléphone) sont requises.');
  }

  const classeId = Number(data.classeId) || null;
  const changeClasse = classeId !== (actuel.ClasseActuelleId ?? null);
  let classe = null;
  if (changeClasse) {
    classe = (await classesEnCours(etablissementId)).find((c) => c.Id === classeId);
    if (!classe) throw erreur(400, 'Choisissez une classe de l’année en cours.');
  }

  const doublon = await query(
    `SELECT TOP (1) UtilisateurId FROM dbo.ProfilEleve
     WHERE EtablissementId = ? AND Matricule = ? AND UtilisateurId <> ?`,
    [etablissementId, matricule, actuel.Id]
  );
  if (doublon.recordset[0]) throw erreur(409, 'Un élève de l’école a déjà ce matricule.');
  await verifierIdentifiantsLibres(actuel.Id, identite);

  await enregistrerIdentite(actuel.Id, identite);
  await query(
    `UPDATE dbo.ProfilEleve
     SET Matricule = ?, DateNaissance = ?, LieuNaissance = ?, Sexe = ?, Adresse = ?,
         OptionScolaire = ?, ClasseActuelleId = ?, TuteurNom = ?, TuteurPostnom = ?,
         TuteurPrenom = ?, TuteurTelephone = ?, TuteurEmail = ?, TuteurProfession = ?,
         TuteurAdresse = ?, TuteurLienParente = ?
     WHERE UtilisateurId = ?`,
    [
      matricule,
      profil.dateNaissance,
      profil.lieuNaissance,
      sexe,
      profil.adresse,
      profil.option,
      classeId,
      profil.tuteurNom,
      profil.tuteurPostnom,
      profil.tuteurPrenom,
      profil.tuteurTelephone,
      profil.tuteurEmail,
      profil.tuteurProfession,
      profil.tuteurAdresse,
      profil.tuteurLien,
      actuel.Id,
    ]
  );

  if (classe) {
    // L'inscription de l'année suit la classe, sinon les deux se contrediraient.
    const inscription = await query(
      `SELECT TOP (1) Id FROM dbo.Inscription WHERE EleveId = ? AND AnneeScolaireId = ?`,
      [actuel.Id, classe.AnneeScolaireId]
    );
    if (inscription.recordset[0]) {
      await query(`UPDATE dbo.Inscription SET ClasseId = ? WHERE Id = ?`, [
        classe.Id,
        inscription.recordset[0].Id,
      ]);
    } else {
      await query(
        `INSERT INTO dbo.Inscription (EleveId, ClasseId, AnneeScolaireId, DateInscription, Statut)
         VALUES (?, ?, ?, CONVERT(date, GETDATE()), N'inscrit')`,
        [actuel.Id, classe.Id, classe.AnneeScolaireId]
      );
    }
  }

  await journaliser(auteurId, 'modification_fiche_eleve', 'eleve', actuel.Id);
  return ficheEleve(etablissementId, actuel.Id);
}

/* ------------------------------------------------------------------ */
/* Parent                                                              */
/* ------------------------------------------------------------------ */

async function lireParent(etablissementId, id) {
  const parentId = lireId(id, 'Parent introuvable.');
  const r = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, u.Email, u.Telephone, u.StatutCompte,
            pp.UtilisateurId AS ProfilId, pp.Profession, pp.Adresse
     FROM dbo.Utilisateur u
     LEFT JOIN dbo.ProfilParent pp ON pp.UtilisateurId = u.Id
     WHERE u.Id = ? AND u.EtablissementId = ? AND u.Role = ?`,
    [parentId, etablissementId, ROLES.PARENT]
  );
  if (!r.recordset[0]) throw erreur(404, 'Parent introuvable.');
  return r.recordset[0];
}

async function enfantsDuParent(etablissementId, parentId) {
  const r = await query(
    `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, c.Nom AS ClasseNom, lien.LienParente,
            pe.TuteurEmail, pe.TuteurTelephone
     FROM dbo.ParentEleve lien
     JOIN dbo.Utilisateur u ON u.Id = lien.EleveId
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     LEFT JOIN dbo.Classe c ON c.Id = pe.ClasseActuelleId
     WHERE lien.ParentId = ? AND u.EtablissementId = ?
     ORDER BY u.Nom, u.Prenom`,
    [parentId, etablissementId]
  );
  return r.recordset;
}

/** Ce parent est-il le tuteur inscrit sur la fiche de l'enfant ? */
function estTuteurInscrit(parent, enfant) {
  const memeEmail =
    parent.Email && parent.Email.toLowerCase() === String(enfant.TuteurEmail || '').toLowerCase();
  const telephone = normaliserTelephoneRdc(parent.Telephone);
  return Boolean(
    memeEmail || (telephone && telephone === normaliserTelephoneRdc(enfant.TuteurTelephone))
  );
}

export async function ficheParent(etablissementId, id) {
  const { ProfilId, ...parent } = await lireParent(etablissementId, id);
  const enfants = await enfantsDuParent(etablissementId, parent.Id);
  return {
    ...parent,
    Enfants: enfants.map(({ TuteurEmail, TuteurTelephone, ...enfant }) => enfant),
  };
}

export async function modifierParent(etablissementId, id, data, auteurId) {
  const actuel = await lireParent(etablissementId, id);
  const identite = lireIdentite(data, actuel);
  if (!identite.telephone) throw erreur(400, 'Le téléphone du parent est obligatoire.');
  const profession = texte(data.profession, 100, 'Profession');
  const adresse = texte(data.adresse, 250, 'Adresse');

  const enfants = await enfantsDuParent(etablissementId, actuel.Id);
  const liens = new Map();
  for (const e of Array.isArray(data.enfants) ? data.enfants : []) {
    const eleveId = Number(e?.eleveId);
    if (!enfants.some((x) => x.Id === eleveId)) {
      throw erreur(400, 'Un des élèves n’est pas rattaché à ce parent.');
    }
    liens.set(eleveId, texte(e.lienParente, 60, 'Lien de parenté'));
  }
  await verifierIdentifiantsLibres(actuel.Id, identite);

  await enregistrerIdentite(actuel.Id, identite);
  if (actuel.ProfilId) {
    await query(`UPDATE dbo.ProfilParent SET Profession = ?, Adresse = ? WHERE UtilisateurId = ?`, [
      profession,
      adresse,
      actuel.Id,
    ]);
  } else {
    await query(`INSERT INTO dbo.ProfilParent (UtilisateurId, Profession, Adresse) VALUES (?, ?, ?)`, [
      actuel.Id,
      profession,
      adresse,
    ]);
  }

  for (const enfant of enfants) {
    const lien = liens.has(enfant.Id) ? liens.get(enfant.Id) : enfant.LienParente;
    if (lien !== enfant.LienParente) {
      await query(`UPDATE dbo.ParentEleve SET LienParente = ? WHERE ParentId = ? AND EleveId = ?`, [
        lien,
        actuel.Id,
        enfant.Id,
      ]);
    }
    // Les coordonnées du tuteur recopiées sur la fiche de l'élève suivent.
    if (estTuteurInscrit(actuel, enfant)) {
      await query(
        `UPDATE dbo.ProfilEleve
         SET TuteurNom = ?, TuteurPostnom = ?, TuteurPrenom = ?, TuteurTelephone = ?,
             TuteurEmail = ?, TuteurProfession = ?, TuteurAdresse = ?, TuteurLienParente = ?
         WHERE UtilisateurId = ?`,
        [
          identite.nom,
          identite.postnom,
          identite.prenom,
          identite.telephone,
          identite.email,
          profession,
          adresse,
          lien,
          enfant.Id,
        ]
      );
    }
  }

  await journaliser(auteurId, 'modification_fiche_parent', 'parent', actuel.Id);
  return ficheParent(etablissementId, actuel.Id);
}
