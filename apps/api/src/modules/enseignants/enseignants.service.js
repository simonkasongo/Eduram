import { query } from '../../db/pool.js';
import { ROLES } from '@eduram/shared';

export async function listerCours(etablissementId) {
  const r = await query(
    `SELECT Id, Nom, Code FROM dbo.Cours WHERE EtablissementId = ? ORDER BY Nom`,
    [etablissementId]
  );
  return r.recordset;
}

export async function listerEnseignants(etablissementId) {
  const r = await query(
    `SELECT u.Id, u.Email, u.Nom, u.Postnom, u.Prenom, u.Telephone, u.StatutCompte,
            p.Matricule, p.Diplome, p.Specialite, p.DateEmbauche, p.StatutEmploi
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEnseignant p ON p.UtilisateurId = u.Id
     WHERE u.EtablissementId = ? AND u.Role = ?
     ORDER BY u.Nom, u.Prenom`,
    [etablissementId, ROLES.ENSEIGNANT]
  );

  const attributions = await query(
    `SELECT a.Id, a.EnseignantId, a.CoursId, a.ClasseId, a.Coefficient, a.VolumeHoraireHebdo,
            c.Nom AS CoursNom, c.Code AS CoursCode, cl.Nom AS ClasseNom, cl.Niveau
     FROM dbo.AttributionCours a
     JOIN dbo.Cours c ON c.Id = a.CoursId
     JOIN dbo.Classe cl ON cl.Id = a.ClasseId
     WHERE cl.EtablissementId = ?`,
    [etablissementId]
  );

  const byEns = new Map();
  for (const a of attributions.recordset) {
    if (!byEns.has(a.EnseignantId)) byEns.set(a.EnseignantId, []);
    byEns.get(a.EnseignantId).push(a);
  }

  return r.recordset.map((e) => ({
    ...e,
    attributions: byEns.get(e.Id) || [],
    coursEnseignes: [...new Set((byEns.get(e.Id) || []).map((a) => a.CoursNom))],
  }));
}

export async function detailEnseignant(etablissementId, enseignantId) {
  const liste = await listerEnseignants(etablissementId);
  return liste.find((e) => e.Id === Number(enseignantId)) || null;
}

export async function mettreAJourEnseignant(etablissementId, enseignantId, data) {
  const exist = await query(
    `SELECT u.Id FROM dbo.Utilisateur u
     WHERE u.Id = ? AND u.EtablissementId = ? AND u.Role = ?`,
    [enseignantId, etablissementId, ROLES.ENSEIGNANT]
  );
  if (!exist.recordset[0]) {
    const err = new Error('Enseignant introuvable.');
    err.status = 404;
    throw err;
  }

  await query(
    `UPDATE dbo.Utilisateur
     SET Nom = ?, Postnom = ?, Prenom = ?, Telephone = ?, StatutCompte = ?
     WHERE Id = ?`,
    [
      data.nom,
      data.postnom || null,
      data.prenom,
      data.telephone || null,
      data.statutCompte || 'actif',
      enseignantId,
    ]
  );

  await query(
    `UPDATE dbo.ProfilEnseignant
     SET Matricule = ?, Diplome = ?, Specialite = ?, DateEmbauche = ?, StatutEmploi = ?
     WHERE UtilisateurId = ?`,
    [
      data.matricule,
      data.diplome || null,
      data.specialite || null,
      data.dateEmbauche || null,
      data.statutEmploi || 'actif',
      enseignantId,
    ]
  );

  return detailEnseignant(etablissementId, enseignantId);
}

export async function attribuerCours(etablissementId, enseignantId, data) {
  const { coursId, classeId, coefficient, volumeHoraireHebdo } = data;
  if (!coursId || !classeId) {
    const err = new Error('Cours et classe sont requis.');
    err.status = 400;
    throw err;
  }

  const ens = await query(
    `SELECT Id FROM dbo.Utilisateur WHERE Id = ? AND EtablissementId = ? AND Role = ?`,
    [enseignantId, etablissementId, ROLES.ENSEIGNANT]
  );
  if (!ens.recordset[0]) {
    const err = new Error('Enseignant introuvable.');
    err.status = 404;
    throw err;
  }

  const annee = await query(
    `SELECT TOP 1 Id FROM dbo.AnneeScolaire WHERE EtablissementId = ? AND Statut = N'en_cours'`,
    [etablissementId]
  );
  const anneeId = annee.recordset[0]?.Id;
  if (!anneeId) {
    const err = new Error('Aucune année scolaire en cours.');
    err.status = 400;
    throw err;
  }

  const inserted = await query(
    `INSERT INTO dbo.AttributionCours
      (EnseignantId, CoursId, ClasseId, AnneeScolaireId, Coefficient, VolumeHoraireHebdo)
     OUTPUT INSERTED.*
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      enseignantId,
      coursId,
      classeId,
      anneeId,
      coefficient ?? 1,
      volumeHoraireHebdo ?? 4,
    ]
  );
  return inserted.recordset[0];
}

export async function retirerAttribution(etablissementId, attributionId) {
  const ok = await query(
    `SELECT a.Id FROM dbo.AttributionCours a
     JOIN dbo.Classe cl ON cl.Id = a.ClasseId
     WHERE a.Id = ? AND cl.EtablissementId = ?`,
    [attributionId, etablissementId]
  );
  if (!ok.recordset[0]) {
    const err = new Error('Attribution introuvable.');
    err.status = 404;
    throw err;
  }

  // Cotes, devoirs, présences et ressources font partie de l'historique de
  // l'élève : un cours déjà utilisé ne peut pas disparaître avec eux.
  const usage = await query(
    `SELECT
       (SELECT COUNT(*) FROM dbo.Evaluation WHERE AttributionCoursId = ?) AS Cotes,
       (SELECT COUNT(*) FROM dbo.Devoir WHERE AttributionCoursId = ?) AS Devoirs,
       (SELECT COUNT(*) FROM dbo.Presence WHERE AttributionCoursId = ?) AS Presences,
       (SELECT COUNT(*) FROM dbo.Ressource WHERE AttributionCoursId = ?) AS Ressources`,
    [attributionId, attributionId, attributionId, attributionId]
  );
  const { Cotes, Devoirs, Presences, Ressources } = usage.recordset[0];
  const elements = [
    Number(Cotes) && `${Cotes} cote${Cotes > 1 ? 's' : ''}`,
    Number(Devoirs) && `${Devoirs} devoir${Devoirs > 1 ? 's' : ''}`,
    Number(Presences) && `${Presences} présence${Presences > 1 ? 's' : ''}`,
    Number(Ressources) && `${Ressources} ressource${Ressources > 1 ? 's' : ''}`,
  ].filter(Boolean);
  if (elements.length) {
    const err = new Error(
      `Ce cours ne peut pas être retiré : il compte déjà ${elements.join(', ')}. ` +
        'Ces données font partie du dossier des élèves.'
    );
    err.status = 409;
    throw err;
  }

  // Les créneaux d'emploi du temps n'ont pas de sens sans le cours.
  await query(`DELETE FROM dbo.EmploiDuTemps WHERE AttributionCoursId = ?`, [attributionId]);
  await query(`DELETE FROM dbo.AttributionCours WHERE Id = ?`, [attributionId]);
  return { succes: true };
}
