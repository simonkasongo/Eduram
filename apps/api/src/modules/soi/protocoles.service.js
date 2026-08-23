import { query } from '../../db/pool.js';
import {
  DESCRIPTEURS_SOI,
  GABARITS,
  GRAVITE_CATEGORIE,
  PROTOCOLES_PAR_DEFAUT,
} from '@eduram/shared';
import { notifierRoles, notifierTuteursEleve } from '../../services/notificationsSortantes.js';

/**
 * Automatisation du suivi disciplinaire.
 *
 * Chaque observation est confrontée aux protocoles de l'école : au-delà de N
 * faits d'une même catégorie sur une fenêtre glissante, l'encadrement et le
 * tuteur sont prévenus sans qu'un membre du personnel ait à compter lui-même.
 */

/** Coordonnées d'affichage et de notification de l'élève concerné. */
async function contexteEleve(eleveId, etablissementId) {
  const result = await query(
    `SELECT TOP (1) u.Prenom, u.Nom, e.Nom AS EcoleNom, cl.Id AS ClasseId, cl.Nom AS ClasseNom
     FROM dbo.Utilisateur u
     LEFT JOIN dbo.Etablissement e ON e.Id = u.EtablissementId
     LEFT JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     LEFT JOIN dbo.Classe cl ON cl.Id = pe.ClasseActuelleId
     WHERE u.Id = ? AND u.EtablissementId = ?`,
    [eleveId, etablissementId]
  );
  return result.recordset[0] || null;
}

/**
 * Confronte les observations de l'élève à chaque protocole actif.
 * Retourne les déclenchements créés, enrichis pour l'affichage.
 */
export async function evaluerProtocoles({ eleveId, observationId = null, etablissementId }) {
  if (!eleveId || !etablissementId) return [];

  const protocoles = await query(
    `SELECT Id, Nom, CategorieDeclencheur, GraviteMinimale, SeuilOccurrences, FenetreJours,
            RolesNotifies, NotifierTuteur
     FROM dbo.ProtocoleAlerte
     WHERE EtablissementId = ? AND Actif = 1
     ORDER BY GraviteMinimale DESC, Nom`,
    [etablissementId]
  );

  if (protocoles.recordset.length === 0) return [];

  const eleve = await contexteEleve(eleveId, etablissementId);
  if (!eleve) return [];

  const nomEleve = [eleve.Prenom, eleve.Nom].filter(Boolean).join(' ');
  const declenchements = [];

  for (const protocole of protocoles.recordset) {
    const fenetre = Number(protocole.FenetreJours) || 30;

    const compte = await query(
      `SELECT COUNT(*) AS Nombre
       FROM dbo.Observation o
       JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
       JOIN dbo.Utilisateur u ON u.Id = o.EleveId
       WHERE o.EleveId = ?
         AND u.EtablissementId = ?
         AND d.Categorie = ?
         AND d.Gravite >= ?
         AND o.DateObservation >= DATEADD(day, -?, CONVERT(date, GETDATE()))`,
      [
        eleveId,
        etablissementId,
        protocole.CategorieDeclencheur,
        Number(protocole.GraviteMinimale) || 1,
        fenetre,
      ]
    );

    const occurrences = Number(compte.recordset[0]?.Nombre || 0);
    if (occurrences < (Number(protocole.SeuilOccurrences) || 1)) continue;

    // Un protocole ne se redéclenche pas tant que l'alerte précédente de la
    // fenêtre n'a pas été traitée : sinon chaque nouveau fait rouvrirait une
    // alerte identique et l'encadrement finirait par les ignorer.
    const enCours = await query(
      `SELECT TOP (1) Id
       FROM dbo.DeclenchementProtocole
       WHERE ProtocoleId = ?
         AND EleveId = ?
         AND Traite = 0
         AND DateDeclenchement >= DATEADD(day, -?, CONVERT(date, GETDATE()))`,
      [protocole.Id, eleveId, fenetre]
    );
    if (enCours.recordset.length > 0) continue;

    const insere = await query(
      `INSERT INTO dbo.DeclenchementProtocole (ProtocoleId, EleveId, ObservationId, NombreOccurrences)
       OUTPUT INSERTED.*
       VALUES (?, ?, ?, ?)`,
      [protocole.Id, eleveId, observationId, occurrences]
    );

    const ligne = insere.recordset[0];
    if (!ligne) continue;

    const contexte = {
      eleve: nomEleve,
      protocole: protocole.Nom,
      occurrences,
      ecole: eleve.EcoleNom || 'Eduram',
      lienAction: '/discipline',
    };

    await notifierRoles(
      etablissementId,
      protocole.RolesNotifies,
      GABARITS.ALERTE_PROTOCOLE,
      contexte
    );

    if (protocole.NotifierTuteur) {
      await notifierTuteursEleve(eleveId, GABARITS.ALERTE_PROTOCOLE, contexte);
    }

    declenchements.push({
      ...ligne,
      ProtocoleNom: protocole.Nom,
      ElevePrenom: eleve.Prenom,
      EleveNom: eleve.Nom,
      ClasseNom: eleve.ClasseNom,
    });
  }

  return declenchements;
}

/** Recopie la banque commune de descripteurs pour une école qui n'en a aucun. */
export async function initialiserDescripteurs(etablissementId) {
  if (!etablissementId) return 0;

  const existants = await query(
    `SELECT COUNT(*) AS Nombre FROM dbo.DescripteurSOI WHERE EtablissementId = ?`,
    [etablissementId]
  );
  if (Number(existants.recordset[0]?.Nombre || 0) > 0) return 0;

  let crees = 0;
  for (const descripteur of DESCRIPTEURS_SOI) {
    await query(
      `INSERT INTO dbo.DescripteurSOI (EtablissementId, Categorie, Libelle, Gravite, Actif)
       SELECT ?, ?, ?, ?, 1
       WHERE NOT EXISTS (
         SELECT 1 FROM dbo.DescripteurSOI WHERE EtablissementId = ? AND Libelle = ?
       )`,
      [
        etablissementId,
        descripteur.categorie,
        descripteur.libelle,
        GRAVITE_CATEGORIE[descripteur.categorie] || 1,
        etablissementId,
        descripteur.libelle,
      ]
    );
    crees += 1;
  }
  return crees;
}

/** Installe les protocoles proposés par la plateforme si l'école n'en a aucun. */
export async function initialiserProtocoles(etablissementId, creeParId = null) {
  if (!etablissementId) return 0;

  const existants = await query(
    `SELECT COUNT(*) AS Nombre FROM dbo.ProtocoleAlerte WHERE EtablissementId = ?`,
    [etablissementId]
  );
  if (Number(existants.recordset[0]?.Nombre || 0) > 0) return 0;

  let crees = 0;
  for (const protocole of PROTOCOLES_PAR_DEFAUT) {
    await query(
      `INSERT INTO dbo.ProtocoleAlerte
         (EtablissementId, Nom, CategorieDeclencheur, GraviteMinimale, SeuilOccurrences,
          FenetreJours, RolesNotifies, NotifierTuteur, Actif, CreeParId)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, 1, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM dbo.ProtocoleAlerte WHERE EtablissementId = ? AND Nom = ?
       )`,
      [
        etablissementId,
        protocole.nom,
        protocole.categorieDeclencheur,
        protocole.graviteMinimale,
        protocole.seuilOccurrences,
        protocole.fenetreJours,
        protocole.rolesNotifies,
        protocole.notifierTuteur ? 1 : 0,
        creeParId,
        etablissementId,
        protocole.nom,
      ]
    );
    crees += 1;
  }
  return crees;
}
