import crypto from 'crypto';
import { query } from '../../db/pool.js';
import {
  CANAUX,
  FONCTIONS_RESPONSABLE,
  GABARITS,
  STATUTS_LEGAUX,
  TYPES_ETABLISSEMENT,
  normaliserTelephoneRdc,
} from '@eduram/shared';
import { creerEtablissement } from './creationEtablissement.js';
import { mettreEnFile } from '../../services/notificationsSortantes.js';

function erreur(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const texte = (valeur, max) => {
  const t = String(valeur ?? '').trim();
  return t ? t.slice(0, max) : null;
};

const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** DEM-2026-7K3QX : année, puis cinq caractères sans ambiguïté de lecture. */
function nouvelleReference() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const octets = crypto.randomBytes(5);
  const suffixe = [...octets].map((o) => alphabet[o % alphabet.length]).join('');
  return `DEM-${new Date().getFullYear()}-${suffixe}`;
}

async function verifierDisponibilite({ numeroMinistere, email, telephone }) {
  const etab = await query(
    `SELECT TOP 1 Id FROM dbo.Etablissement WHERE LOWER(NumeroMinistere) = LOWER(?)`,
    [numeroMinistere]
  );
  if (etab.recordset[0]) {
    throw erreur(
      409,
      'Un établissement portant ce numéro d’agrément utilise déjà Eduram. Adressez-vous à sa direction pour obtenir un accès.'
    );
  }
  const compte = await query(
    `SELECT TOP 1 Id FROM dbo.Utilisateur WHERE LOWER(Email) = LOWER(?) OR Telephone = ?`,
    [email, telephone]
  );
  if (compte.recordset[0]) {
    throw erreur(
      409,
      'Cette adresse e-mail ou ce numéro de téléphone est déjà associé à un compte Eduram.'
    );
  }
}

/** Valide et normalise une demande reçue du site public. */
function lireDemande(corps) {
  const e = corps?.etablissement || {};
  const r = corps?.responsable || {};
  const demande = {
    nom: texte(e.nom, 200),
    sigle: texte(e.sigle, 40)?.toUpperCase() || null,
    type: texte(e.type, 60),
    statutLegal: texte(e.statutLegal, 60),
    numeroMinistere: texte(e.numeroMinistere, 80),
    province: texte(e.province, 80),
    ville: texte(e.ville, 80),
    commune: texte(e.commune, 80),
    adresse: texte(e.adresse, 250),
    telephoneEcole: e.telephone ? normaliserTelephoneRdc(e.telephone) : null,
    emailEcole: texte(e.email, 150)?.toLowerCase() || null,
    effectif: e.effectif ? Number.parseInt(e.effectif, 10) : null,
    responsableNom: texte(r.nom, 80),
    responsablePostnom: texte(r.postnom, 80),
    responsablePrenom: texte(r.prenom, 80),
    fonction: texte(r.fonction, 40),
    email: texte(r.email, 150)?.toLowerCase() || null,
    telephone: normaliserTelephoneRdc(r.telephone),
    message: texte(corps?.message, 1000),
  };

  const manquants = [
    ['nom', 'le nom de l’établissement'],
    ['sigle', 'le sigle'],
    ['numeroMinistere', 'le numéro d’agrément'],
    ['province', 'la province'],
    ['ville', 'la ville'],
    ['commune', 'la commune'],
    ['adresse', 'l’adresse'],
    ['telephoneEcole', 'le téléphone de l’établissement'],
    ['emailEcole', 'l’e-mail de l’établissement'],
    ['responsableNom', 'le nom du responsable'],
    ['responsablePrenom', 'le prénom du responsable'],
    ['email', 'l’e-mail du responsable'],
    // Un numéro saisi mais invalide a son propre message, plus bas.
  ].filter(([cle]) => !(cle === 'telephoneEcole' ? texte(e.telephone, 40) : demande[cle]));
  if (manquants.length) {
    throw erreur(400, `Renseignez ${manquants.map(([, l]) => l).join(', ')}.`);
  }
  if (!TYPES_ETABLISSEMENT.some((t) => t.value === demande.type)) {
    throw erreur(400, 'Type d’établissement inconnu.');
  }
  if (!STATUTS_LEGAUX.some((s) => s.value === demande.statutLegal)) {
    throw erreur(400, 'Statut légal inconnu.');
  }
  if (!FONCTIONS_RESPONSABLE.some((f) => f.value === demande.fonction)) {
    throw erreur(400, 'Précisez la fonction du responsable.');
  }
  if (!EMAIL_VALIDE.test(demande.email)) {
    throw erreur(400, 'L’adresse e-mail du responsable n’est pas valide.');
  }
  if (!EMAIL_VALIDE.test(demande.emailEcole)) {
    throw erreur(400, 'L’adresse e-mail de l’établissement n’est pas valide.');
  }
  if (!demande.telephone) {
    throw erreur(400, 'Le téléphone du responsable doit être un numéro congolais valide.');
  }
  if (!demande.telephoneEcole) {
    throw erreur(400, 'Le téléphone de l’établissement doit être un numéro congolais valide.');
  }
  if (demande.effectif !== null && !(demande.effectif > 0 && demande.effectif < 100000)) {
    throw erreur(400, 'L’effectif d’élèves doit être un nombre positif.');
  }
  if (corps?.certification !== true) {
    throw erreur(400, 'Certifiez être habilité à représenter l’établissement.');
  }
  return demande;
}

export async function deposerDemande(corps) {
  const d = lireDemande(corps);
  await verifierDisponibilite({
    numeroMinistere: d.numeroMinistere,
    email: d.email,
    telephone: d.telephone,
  });
  const reference = nouvelleReference();
  await query(
    `INSERT INTO dbo.DemandeOuverture
      (Reference, Nom, Sigle, Type, StatutLegal, NumeroMinistere, Province, Ville, Commune,
       Adresse, TelephoneEcole, EmailEcole, EffectifEleves, ResponsableNom, ResponsablePostnom,
       ResponsablePrenom, ResponsableFonction, ResponsableEmail, ResponsableTelephone, Message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      reference,
      d.nom,
      d.sigle,
      d.type,
      d.statutLegal,
      d.numeroMinistere,
      d.province,
      d.ville,
      d.commune,
      d.adresse,
      d.telephoneEcole,
      d.emailEcole,
      d.effectif,
      d.responsableNom,
      d.responsablePostnom,
      d.responsablePrenom,
      d.fonction,
      d.email,
      d.telephone,
      d.message,
    ]
  );
  return { reference, email: d.email, telephone: d.telephone };
}

export async function listerDemandes() {
  const r = await query(
    `SELECT d.*, u.Prenom AS TraiteParPrenom, u.Nom AS TraiteParNom
     FROM dbo.DemandeOuverture d
     LEFT JOIN dbo.Utilisateur u ON u.Id = d.TraiteParId
     ORDER BY CASE WHEN d.Statut = N'en_attente' THEN 0 ELSE 1 END, d.DateDemande DESC`
  );
  return r.recordset;
}

/**
 * Valide une demande : l'établissement et le compte de son responsable sont
 * créés, et les identifiants provisoires lui sont envoyés par SMS et e-mail.
 * La demande est réservée avant la création pour qu'un double clic ne crée
 * pas deux établissements ; elle est rendue si la création échoue.
 */
export async function validerDemande(id, administrateurId) {
  const reservee = await query(
    `UPDATE dbo.DemandeOuverture
     SET Statut = N'validee', DateTraitement = SYSUTCDATETIME(), TraiteParId = ?
     OUTPUT INSERTED.*
     WHERE Id = ? AND Statut = N'en_attente'`,
    [administrateurId, id]
  );
  const demande = reservee.recordset[0];
  if (!demande) throw erreur(409, 'Cette demande a déjà été traitée ou n’existe pas.');

  let cree;
  try {
    await verifierDisponibilite({
      numeroMinistere: demande.NumeroMinistere,
      email: demande.ResponsableEmail,
      telephone: demande.ResponsableTelephone,
    });
    cree = await creerEtablissement(demande);
  } catch (err) {
    await query(
      `UPDATE dbo.DemandeOuverture
       SET Statut = N'en_attente', DateTraitement = NULL, TraiteParId = NULL
       WHERE Id = ?`,
      [id]
    );
    throw err;
  }

  await query(`UPDATE dbo.DemandeOuverture SET EtablissementId = ? WHERE Id = ?`, [
    cree.etablissementId,
    id,
  ]);

  const contexte = { identifiant: cree.identifiant, motDePasse: cree.motDePasse, ecole: demande.Sigle };
  for (const [canal, destinataire] of [
    [CANAUX.SMS, demande.ResponsableTelephone],
    [CANAUX.EMAIL, demande.ResponsableEmail],
  ]) {
    await mettreEnFile({
      etablissementId: cree.etablissementId,
      utilisateurId: cree.utilisateurId,
      destinataire,
      canal,
      gabarit: GABARITS.COMPTE_CREE,
      contexte,
    });
  }

  return {
    etablissementId: cree.etablissementId,
    identifiant: cree.identifiant,
    motDePasseTemporaire: cree.motDePasse,
  };
}

export async function refuserDemande(id, administrateurId, motif) {
  const raison = texte(motif, 500);
  if (!raison) throw erreur(400, 'Indiquez le motif du refus, il sera communiqué au demandeur.');
  const r = await query(
    `UPDATE dbo.DemandeOuverture
     SET Statut = N'refusee', MotifRefus = ?, DateTraitement = SYSUTCDATETIME(), TraiteParId = ?
     OUTPUT INSERTED.Id
     WHERE Id = ? AND Statut = N'en_attente'`,
    [raison, administrateurId, id]
  );
  if (!r.recordset[0]) throw erreur(409, 'Cette demande a déjà été traitée ou n’existe pas.');
}
