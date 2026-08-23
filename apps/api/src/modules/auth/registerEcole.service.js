import bcrypt from 'bcryptjs';
import { query } from '../../db/pool.js';
import {
  ROLES,
  CATALOGUE_COURS,
  OPERATEURS_MOBILE_MONEY,
  TAUX_USD_CDF_PAR_DEFAUT,
  normaliserTelephoneRdc,
} from '@eduram/shared';
import { authentifier } from './auth.service.js';
import { initialiserConfiguration } from '../../services/configurationModules.js';
import {
  initialiserDescripteurs,
  initialiserProtocoles,
} from '../soi/protocoles.service.js';

function anneeCouranteLibelle() {
  const now = new Date();
  const y = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}-${y + 1}`;
}

/**
 * Paramétrage livré avec chaque nouvelle école : modules activés, banque de
 * descripteurs de discipline, protocoles d'alerte, moyens de paiement et taux
 * de change indicatif. Une école doit pouvoir travailler dès la première
 * connexion, sans passer par un écran de réglages.
 */
async function amorcerParametrage(etablissementId) {
  await initialiserConfiguration(etablissementId);
  await initialiserDescripteurs(etablissementId);
  await initialiserProtocoles(etablissementId);

  for (const [index, operateur] of OPERATEURS_MOBILE_MONEY.entries()) {
    await query(
      `INSERT INTO dbo.OperateurPaiement (EtablissementId, Cle, Libelle, Devises, Actif, Ordre)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [etablissementId, operateur.cle, operateur.libelle, operateur.devises.join(','), index]
    );
  }

  await query(
    `INSERT INTO dbo.TauxChange (EtablissementId, DeviseSource, DeviseCible, Taux, DateEffet)
     VALUES (?, N'USD', N'CDF', ?, CONVERT(date, GETDATE()))`,
    [etablissementId, TAUX_USD_CDF_PAR_DEFAUT]
  );
}

/**
 * Inscription publique : établissement + compte du préfet (directeur des études).
 * Gratuit (plan essai).
 */
export async function inscrireEcole(payload) {
  const { etablissement, prefet } = payload || {};
  const responsable = prefet || payload?.directeur;

  if (
    !etablissement?.nom ||
    !etablissement?.sigle ||
    !etablissement?.ville ||
    !etablissement?.numeroMinistere ||
    !etablissement?.statutLegal ||
    !etablissement?.type
  ) {
    return { succes: false, erreur: 'Informations de l’établissement incomplètes.' };
  }
  if (
    !responsable?.email ||
    !responsable?.motDePasse ||
    !responsable?.nom ||
    !responsable?.prenom ||
    !responsable?.telephone
  ) {
    return {
      succes: false,
      erreur: 'Informations du préfet incomplètes (nom, prénom, téléphone, e-mail, mot de passe).',
    };
  }
  if (String(responsable.motDePasse).length < 8) {
    return { succes: false, erreur: 'Le mot de passe doit contenir au moins 8 caractères.' };
  }

  const email = responsable.email.trim().toLowerCase();
  const existant = await query(
    `SELECT TOP 1 Id FROM dbo.Utilisateur WHERE LOWER(Email) = LOWER(?)`,
    [email]
  );
  if (existant.recordset[0]) {
    return { succes: false, erreur: 'Cette adresse e-mail est déjà utilisée.' };
  }

  const numMin = String(etablissement.numeroMinistere).trim();
  const numExistant = await query(
    `SELECT TOP 1 Id FROM dbo.Etablissement WHERE LOWER(NumeroMinistere) = LOWER(?)`,
    [numMin]
  );
  if (numExistant.recordset[0]) {
    return {
      succes: false,
      erreur: 'Ce numéro d’établissement du ministère est déjà enregistré.',
    };
  }

  const emailEcole = (etablissement.email || email).trim().toLowerCase();

  const etabRes = await query(
    `INSERT INTO dbo.Etablissement
      (Nom, Sigle, Type, StatutLegal, NumeroMinistere, Province, Ville, Commune, Adresse, Telephone, Email, CouleurMarque, PlanAbonnement, Statut)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, N'#0a3a6b', N'essai', N'actif')`,
    [
      etablissement.nom.trim(),
      etablissement.sigle.trim().toUpperCase(),
      etablissement.type,
      etablissement.statutLegal,
      numMin,
      etablissement.province || 'Kinshasa',
      etablissement.ville.trim(),
      etablissement.commune || null,
      etablissement.adresse || null,
      etablissement.telephone || responsable.telephone || null,
      emailEcole,
    ]
  );
  const etablissementId = etabRes.recordset[0].Id;

  const libelle = anneeCouranteLibelle();
  const [y1, y2] = libelle.split('-').map(Number);
  const anneeRes = await query(
    `INSERT INTO dbo.AnneeScolaire (EtablissementId, Libelle, DateDebut, DateFin, Statut)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, N'en_cours')`,
    [etablissementId, libelle, `${y1}-09-01`, `${y2}-07-15`]
  );
  const anneeId = anneeRes.recordset[0].Id;

  const classesDefaut = [
    { niveau: '1ère maternelle', nom: '1ère maternelle A' },
    { niveau: '1ère primaire', nom: '1ère primaire A' },
    { niveau: '6ème primaire', nom: '6ème primaire A' },
    { niveau: '1ère secondaire', nom: '1ère secondaire A' },
    { niveau: '4ème secondaire', nom: '4ème Scientifique A' },
    { niveau: '6ème secondaire', nom: '6ème Scientifique A' },
  ];
  for (const c of classesDefaut) {
    await query(
      `INSERT INTO dbo.Classe (EtablissementId, AnneeScolaireId, Niveau, Nom, CapaciteMax)
       VALUES (?, ?, ?, ?, 40)`,
      [etablissementId, anneeId, c.niveau, c.nom]
    );
  }

  // Trois périodes par année, conformément au découpage EPST.
  const periodes = [
    { numero: 1, debut: `${y1}-09-01`, fin: `${y1}-12-20` },
    { numero: 2, debut: `${y2}-01-06`, fin: `${y2}-03-31` },
    { numero: 3, debut: `${y2}-04-07`, fin: `${y2}-07-15` },
  ];
  for (const periode of periodes) {
    await query(
      `INSERT INTO dbo.Periode (AnneeScolaireId, Type, Numero, DateDebut, DateFin)
       VALUES (?, N'trimestre', ?, ?, ?)`,
      [anneeId, periode.numero, periode.debut, periode.fin]
    );
  }

  for (const cours of CATALOGUE_COURS) {
    await query(
      `INSERT INTO dbo.Cours (EtablissementId, Nom, Code, Categorie, MaximaPeriode, OrdreBulletin)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        etablissementId,
        cours.nom,
        cours.code,
        cours.categorie || 'principale',
        cours.maxima || 20,
        CATALOGUE_COURS.indexOf(cours),
      ]
    );
  }

  const hash = await bcrypt.hash(responsable.motDePasse, 10);
  const telephoneResponsable =
    normaliserTelephoneRdc(responsable.telephone) || responsable.telephone.trim();
  await query(
    `INSERT INTO dbo.Utilisateur
      (EtablissementId, Role, Email, MotDePasseHash, Nom, Postnom, Prenom, Telephone)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      etablissementId,
      ROLES.PREFET_ETUDES,
      email,
      hash,
      responsable.nom.trim(),
      responsable.postnom?.trim() || null,
      responsable.prenom.trim(),
      telephoneResponsable,
    ]
  );

  await amorcerParametrage(etablissementId);

  const login = await authentifier(email, responsable.motDePasse);
  if (!login.succes) {
    return {
      succes: false,
      erreur:
        login.erreur ||
        'École créée, mais la connexion automatique a échoué. Connectez-vous manuellement.',
    };
  }

  return {
    succes: true,
    etablissementId: Number(etablissementId),
    token: login.token,
    utilisateur: login.utilisateur,
  };
}
