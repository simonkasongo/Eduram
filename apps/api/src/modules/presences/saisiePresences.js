import { query } from '../../db/pool.js';
import { ROLES, estStatutPresenceAppel } from '@eduram/shared';
import { ErreurSaisie } from '../notes/saisieNotes.js';

export const MAX_ELEVES_PAR_APPEL = 200;

function nomComplet(ligne) {
  return [ligne.Prenom, ligne.Postnom, ligne.Nom].filter(Boolean).join(' ');
}

function jourIso(valeur) {
  if (!valeur) return null;
  if (valeur instanceof Date) {
    if (Number.isNaN(valeur.getTime())) return null;
    const mois = String(valeur.getMonth() + 1).padStart(2, '0');
    const jour = String(valeur.getDate()).padStart(2, '0');
    return `${valeur.getFullYear()}-${mois}-${jour}`;
  }
  const texte = String(valeur).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texte)) return null;
  return Number.isNaN(new Date(`${texte}T00:00:00`).getTime()) ? null : texte;
}

/**
 * Classes dont l'utilisateur peut faire l'appel cette année : pour un
 * enseignant, celles dont il est titulaire ou où il donne cours ; pour la
 * direction de discipline, toutes celles de l'école.
 */
export async function classesAutorisees(utilisateur) {
  const params = [utilisateur.etablissementId];
  let filtre = '';
  if (utilisateur.role === ROLES.ENSEIGNANT) {
    filtre = ` AND (cl.TitulaireId = ? OR EXISTS (
      SELECT 1 FROM dbo.AttributionCours a
      WHERE a.ClasseId = cl.Id AND a.EnseignantId = ? AND a.AnneeScolaireId = cl.AnneeScolaireId))`;
    params.push(utilisateur.id, utilisateur.id);
  }
  const result = await query(
    `SELECT cl.Id, cl.Nom, cl.Niveau, cl.TitulaireId
     FROM dbo.Classe cl
     JOIN dbo.AnneeScolaire an ON an.Id = cl.AnneeScolaireId
     WHERE cl.EtablissementId = ? AND an.Statut = N'en_cours'${filtre}
     ORDER BY cl.Niveau, cl.Nom`,
    params
  );
  return result.recordset;
}

export async function contexteAppel(utilisateur) {
  const classes = await classesAutorisees(utilisateur);
  let eleves = [];
  if (classes.length) {
    const ids = classes.map((c) => c.Id);
    const result = await query(
      `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.ClasseActuelleId
       FROM dbo.Utilisateur u
       JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
       WHERE u.EtablissementId = ? AND u.Role = N'eleve'
         AND pe.ClasseActuelleId IN (${ids.map(() => '?').join(',')})
       ORDER BY u.Nom, u.Postnom, u.Prenom`,
      [utilisateur.etablissementId, ...ids]
    );
    eleves = result.recordset;
  }
  return {
    classes: classes.map((c) => ({
      id: c.Id,
      nom: c.Nom,
      titulaire: c.TitulaireId === utilisateur.id,
    })),
    eleves: eleves.map((e) => ({
      id: e.Id,
      nom: nomComplet(e),
      matricule: e.Matricule || null,
      classeId: e.ClasseActuelleId,
    })),
  };
}

async function exigerClasse(utilisateur, classeId) {
  const classes = await classesAutorisees(utilisateur);
  const classe = classes.find((c) => c.Id === Number(classeId));
  if (!classe) {
    throw new ErreurSaisie('Vous ne pouvez pas faire l’appel de cette classe.', 403);
  }
  return classe;
}

function lireDate(datePresence) {
  const date = jourIso(datePresence);
  if (!date) throw new ErreurSaisie('Date de l’appel invalide.');
  const aujourdhui = jourIso(new Date());
  if (date > aujourdhui) throw new ErreurSaisie('L’appel ne peut pas porter sur une date future.');
  return date;
}

/** Appel déjà enregistré pour une classe et un jour (journée entière). */
export async function appelExistant(utilisateur, classeId, datePresence) {
  await exigerClasse(utilisateur, classeId);
  const date = lireDate(datePresence);
  const result = await query(
    `SELECT EleveId, Statut, Justificatif, StatutJustification
     FROM dbo.Presence
     WHERE ClasseId = ? AND DatePresence = ? AND AttributionCoursId IS NULL`,
    [Number(classeId), date]
  );
  // Une entrée par élève, même si d'anciennes saisies ont créé des doublons ;
  // une absence justifiée l'emporte.
  const parEleve = new Map();
  result.recordset.forEach((p) => {
    const entree = {
      eleveId: p.EleveId,
      statut: p.Statut,
      justificatif: p.Justificatif || '',
      justifiee: Boolean(p.StatutJustification) || p.Statut === 'absent_justifie',
    };
    const deja = parEleve.get(p.EleveId);
    if (!deja || (entree.justifiee && !deja.justifiee)) parEleve.set(p.EleveId, entree);
  });
  return [...parEleve.values()];
}

/**
 * Enregistre l'appel d'une classe pour une journée. Un second appel le même
 * jour corrige le premier au lieu de créer des doublons ; une absence déjà
 * justifiée par le secrétariat n'est pas modifiée.
 */
export async function enregistrerAppel(utilisateur, { classeId, datePresence, lignes }) {
  if (!classeId) throw new ErreurSaisie('Choisissez la classe.');
  const classe = await exigerClasse(utilisateur, classeId);
  const date = lireDate(datePresence);

  if (!Array.isArray(lignes) || lignes.length === 0) {
    throw new ErreurSaisie('Aucun élève dans l’appel.');
  }
  if (lignes.length > MAX_ELEVES_PAR_APPEL) {
    throw new ErreurSaisie(`${MAX_ELEVES_PAR_APPEL} élèves au plus par appel.`);
  }

  const elevesRes = await query(
    `SELECT u.Id FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     WHERE u.EtablissementId = ? AND u.Role = N'eleve' AND pe.ClasseActuelleId = ?`,
    [utilisateur.etablissementId, classe.Id]
  );
  const elevesClasse = new Set(elevesRes.recordset.map((e) => e.Id));

  const vus = new Set();
  const saisies = lignes.map((ligne) => {
    const eleveId = Number(ligne?.eleveId);
    if (!elevesClasse.has(eleveId)) {
      throw new ErreurSaisie(`Un des élèves n’est pas inscrit en ${classe.Nom}.`);
    }
    if (vus.has(eleveId)) throw new ErreurSaisie('Un élève apparaît deux fois dans l’appel.');
    vus.add(eleveId);
    const statut = ligne.statut || 'present';
    if (!estStatutPresenceAppel(statut)) throw new ErreurSaisie('Statut de présence inconnu.');
    const justificatif = String(ligne.justificatif || '').trim().slice(0, 300);
    return { eleveId, statut, justificatif };
  });

  const existantsRes = await query(
    `SELECT Id, EleveId, Statut, Justificatif, StatutJustification
     FROM dbo.Presence
     WHERE ClasseId = ? AND DatePresence = ? AND AttributionCoursId IS NULL`,
    [classe.Id, date]
  );
  // D'anciennes saisies peuvent compter plusieurs lignes pour un élève et un
  // jour : toutes sont corrigées ensemble.
  const existants = new Map();
  existantsRes.recordset.forEach((p) => {
    existants.set(p.EleveId, [...(existants.get(p.EleveId) || []), p]);
  });
  const estJustifiee = (p) => Boolean(p.StatutJustification) || p.Statut === 'absent_justifie';

  const bilan = { crees: 0, modifies: 0, inchanges: 0, justifiesConserves: 0 };
  for (const saisie of saisies) {
    const lignesEleve = existants.get(saisie.eleveId) || [];
    if (lignesEleve.length === 0) {
      await query(
        `INSERT INTO dbo.Presence (EleveId, ClasseId, DatePresence, Statut, Justificatif, SaisiParId)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [saisie.eleveId, classe.Id, date, saisie.statut, saisie.justificatif || null, utilisateur.id]
      );
      bilan.crees += 1;
      continue;
    }
    if (lignesEleve.some(estJustifiee)) {
      bilan.justifiesConserves += 1;
      continue;
    }
    const aModifier = lignesEleve.filter(
      (p) => p.Statut !== saisie.statut || (p.Justificatif || '') !== saisie.justificatif
    );
    if (aModifier.length === 0) {
      bilan.inchanges += 1;
      continue;
    }
    for (const ligne of aModifier) {
      await query(
        `UPDATE dbo.Presence SET Statut = ?, Justificatif = ?, SaisiParId = ? WHERE Id = ?`,
        [saisie.statut, saisie.justificatif || null, utilisateur.id, ligne.Id]
      );
    }
    bilan.modifies += 1;
  }
  return bilan;
}
