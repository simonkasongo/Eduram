import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../../db/pool.js';
import { env } from '../../config/env.js';
import {
  permissionsDuRole,
  LIBELLES_ROLES,
  normaliserTelephoneRdc,
} from '@eduram/shared';

function mapUtilisateur(row) {
  return {
    id: Number(row.Id),
    email: row.Email,
    role: row.Role,
    libelleRole: LIBELLES_ROLES[row.Role] || row.Role,
    etablissementId:
      row.EtablissementId == null || row.EtablissementId === ''
        ? null
        : Number(row.EtablissementId),
    nom: row.Nom,
    postnom: row.Postnom,
    prenom: row.Prenom,
    telephone: row.Telephone,
    canalPrefere: row.CanalPrefere || 'sms',
    statutCompte: row.StatutCompte,
    doitChangerMotDePasse: Boolean(row.DoitChangerMotDePasse),
    permissions: permissionsDuRole(row.Role),
  };
}

/**
 * Retrouve un compte à partir d'un e-mail ou d'un numéro de téléphone.
 * Beaucoup de tuteurs congolais n'ont pas d'adresse e-mail : le numéro
 * mobile est alors leur seul identifiant.
 */
async function trouverParIdentifiant(identifiant) {
  const saisie = String(identifiant || '').trim();
  if (!saisie) return null;

  if (saisie.includes('@')) {
    const parEmail = await query(
      `SELECT TOP 1 * FROM dbo.Utilisateur WHERE LOWER(Email) = LOWER(?)`,
      [saisie]
    );
    return parEmail.recordset[0] || null;
  }

  const telephone = normaliserTelephoneRdc(saisie);
  if (!telephone) return null;

  // Les numéros historiques peuvent avoir été saisis en format local.
  const local = `0${telephone.slice(4)}`;
  const parTelephone = await query(
    `SELECT TOP 1 * FROM dbo.Utilisateur
     WHERE REPLACE(REPLACE(Telephone, ' ', ''), '-', '') IN (?, ?)`,
    [telephone, local]
  );
  return parTelephone.recordset[0] || null;
}

export async function authentifier(identifiant, motDePasse) {
  const row = await trouverParIdentifiant(identifiant);
  if (!row) {
    return { succes: false, erreur: 'Identifiant ou mot de passe incorrect.' };
  }
  if (row.StatutCompte !== 'actif') {
    return { succes: false, erreur: 'Compte suspendu ou inactif.' };
  }

  // Un copier-coller ou la saisie automatique d'un téléphone ajoute souvent
  // un espace en fin de mot de passe : on retente sans les espaces autour.
  const saisie = String(motDePasse ?? '');
  const ok =
    (await bcrypt.compare(saisie, row.MotDePasseHash)) ||
    (saisie !== saisie.trim() && (await bcrypt.compare(saisie.trim(), row.MotDePasseHash)));
  if (!ok) {
    return { succes: false, erreur: 'Identifiant ou mot de passe incorrect.' };
  }

  const utilisateur = mapUtilisateur(row);
  const token = jwt.sign(
    {
      email: utilisateur.email,
      role: utilisateur.role,
      etablissementId: utilisateur.etablissementId,
      nom: utilisateur.nom,
      prenom: utilisateur.prenom,
    },
    env.jwtSecret,
    { subject: String(utilisateur.id), expiresIn: env.jwtExpiresIn }
  );

  await query(
    `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId)
     VALUES (?, N'connexion', N'utilisateur', ?)`,
    [utilisateur.id, String(utilisateur.id)]
  );

  await query(`UPDATE dbo.Utilisateur SET DerniereConnexion = SYSUTCDATETIME() WHERE Id = ?`, [
    utilisateur.id,
  ]);

  return { succes: true, token, utilisateur };
}

export async function obtenirProfil(userId) {
  const result = await query(`SELECT TOP 1 * FROM dbo.Utilisateur WHERE Id = ?`, [userId]);
  const row = result.recordset[0];
  if (!row) return null;
  return mapUtilisateur(row);
}

/**
 * Changement de mot de passe. Obligatoire après la remise d'un accès temporaire
 * par l'école, d'où la remise à zéro de DoitChangerMotDePasse.
 */
export async function changerMotDePasse(userId, motDePasseActuel, nouveauMotDePasse) {
  if (!nouveauMotDePasse || String(nouveauMotDePasse).length < 8) {
    return { succes: false, erreur: 'Le nouveau mot de passe doit faire au moins 8 caractères.' };
  }

  const result = await query(`SELECT TOP 1 * FROM dbo.Utilisateur WHERE Id = ?`, [userId]);
  const row = result.recordset[0];
  if (!row) return { succes: false, erreur: 'Utilisateur introuvable.' };

  const ok = await bcrypt.compare(motDePasseActuel || '', row.MotDePasseHash);
  if (!ok) return { succes: false, erreur: 'Mot de passe actuel incorrect.' };
  if (nouveauMotDePasse === motDePasseActuel) {
    return { succes: false, erreur: 'Choisissez un mot de passe différent de l’actuel.' };
  }

  const hash = await bcrypt.hash(nouveauMotDePasse, 10);
  await query(
    `UPDATE dbo.Utilisateur
     SET MotDePasseHash = ?, DoitChangerMotDePasse = 0
     WHERE Id = ?`,
    [hash, userId]
  );

  await query(
    `INSERT INTO dbo.JournalActivite (UtilisateurId, Action, CibleType, CibleId)
     VALUES (?, N'changement_mot_de_passe', N'utilisateur', ?)`,
    [userId, String(userId)]
  );

  return { succes: true };
}
