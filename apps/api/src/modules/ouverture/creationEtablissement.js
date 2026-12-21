import bcrypt from 'bcryptjs';
import { query } from '../../db/pool.js';
import {
  ROLES,
  CATALOGUE_COURS,
  FONCTIONS_RESPONSABLE,
  OPERATEURS_MOBILE_MONEY,
  TAUX_USD_CDF_PAR_DEFAUT,
} from '@eduram/shared';
import { genererMotDePasse } from '../users/users.service.js';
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
 * Crée l'établissement d'une demande validée, avec son année scolaire, ses
 * classes et cours de départ, son paramétrage, et le compte administrateur
 * de son responsable. Le mot de passe est provisoire : le responsable le
 * remplace à sa première connexion.
 */
export async function creerEtablissement(demande) {
  const etabRes = await query(
    `INSERT INTO dbo.Etablissement
      (Nom, Sigle, Type, StatutLegal, NumeroMinistere, Province, Ville, Commune, Adresse, Telephone, Email, CouleurMarque, PlanAbonnement, Statut)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, N'#0a3a6b', N'essai', N'actif')`,
    [
      demande.Nom,
      demande.Sigle,
      demande.Type,
      demande.StatutLegal,
      demande.NumeroMinistere,
      demande.Province,
      demande.Ville,
      demande.Commune,
      demande.Adresse,
      demande.TelephoneEcole || demande.ResponsableTelephone,
      demande.EmailEcole || demande.ResponsableEmail,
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

  const role =
    FONCTIONS_RESPONSABLE.find((f) => f.value === demande.ResponsableFonction)?.role ||
    ROLES.PREFET_ETUDES;
  const motDePasse = genererMotDePasse();
  const hash = await bcrypt.hash(motDePasse, 10);
  const compte = await query(
    `INSERT INTO dbo.Utilisateur
      (EtablissementId, Role, Email, MotDePasseHash, Nom, Postnom, Prenom, Telephone,
       DoitChangerMotDePasse)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      etablissementId,
      role,
      demande.ResponsableEmail,
      hash,
      demande.ResponsableNom,
      demande.ResponsablePostnom,
      demande.ResponsablePrenom,
      demande.ResponsableTelephone,
    ]
  );

  await amorcerParametrage(etablissementId);

  return {
    etablissementId: Number(etablissementId),
    utilisateurId: Number(compte.recordset[0].Id),
    identifiant: demande.ResponsableEmail,
    motDePasse,
  };
}
