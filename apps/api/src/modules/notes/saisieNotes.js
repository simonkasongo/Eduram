import { query } from '../../db/pool.js';
import { ROLES, estTypeEvaluation } from '@eduram/shared';
import { libellePeriode } from '../bulletins/bulletins.routes.js';

/** Erreur de saisie : message destiné à l'utilisateur, statut HTTP associé. */
export class ErreurSaisie extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const MAX_NOTES_PAR_LOT = 200;

function nomComplet(ligne, prefixe = '') {
  return [ligne[`${prefixe}Prenom`], ligne[`${prefixe}Postnom`], ligne[`${prefixe}Nom`]]
    .filter(Boolean)
    .join(' ');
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
  return /^\d{4}-\d{2}-\d{2}$/.test(texte) ? texte : null;
}

/**
 * Cours que l'utilisateur peut coter cette année : les siens pour un
 * enseignant, tous ceux de l'école pour le préfet des études.
 */
export async function attributionsAutorisees(utilisateur) {
  const params = [utilisateur.etablissementId];
  let filtreEnseignant = '';
  if (utilisateur.role === ROLES.ENSEIGNANT) {
    filtreEnseignant = ' AND a.EnseignantId = ?';
    params.push(utilisateur.id);
  }

  const result = await query(
    `SELECT a.Id, a.ClasseId, a.AnneeScolaireId, co.Nom AS CoursNom, cl.Nom AS ClasseNom,
            cl.Niveau AS ClasseNiveau, ens.Nom AS EnseignantNom, ens.Prenom AS EnseignantPrenom
     FROM dbo.AttributionCours a
     JOIN dbo.Cours co ON co.Id = a.CoursId
     JOIN dbo.Classe cl ON cl.Id = a.ClasseId
     JOIN dbo.AnneeScolaire an ON an.Id = a.AnneeScolaireId
     JOIN dbo.Utilisateur ens ON ens.Id = a.EnseignantId
     WHERE cl.EtablissementId = ? AND an.Statut = N'en_cours'${filtreEnseignant}
     ORDER BY cl.Niveau, cl.Nom, co.Nom`,
    params
  );
  return result.recordset;
}

/** Données nécessaires au formulaire : cours, périodes ouvertes, élèves des classes. */
export async function contexteSaisie(utilisateur) {
  const attributions = await attributionsAutorisees(utilisateur);

  const periodesRes = await query(
    `SELECT p.Id, p.Type, p.Numero, p.DateDebut, p.DateFin, p.Cloturee
     FROM dbo.Periode p
     JOIN dbo.AnneeScolaire an ON an.Id = p.AnneeScolaireId
     WHERE an.EtablissementId = ? AND an.Statut = N'en_cours'
     ORDER BY p.Numero`,
    [utilisateur.etablissementId]
  );

  const classeIds = [...new Set(attributions.map((a) => a.ClasseId))];
  let eleves = [];
  if (classeIds.length) {
    const elevesRes = await query(
      `SELECT u.Id, u.Nom, u.Postnom, u.Prenom, pe.Matricule, pe.ClasseActuelleId
       FROM dbo.Utilisateur u
       JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
       WHERE u.EtablissementId = ? AND u.Role = N'eleve'
         AND pe.ClasseActuelleId IN (${classeIds.map(() => '?').join(',')})
       ORDER BY u.Nom, u.Postnom, u.Prenom`,
      [utilisateur.etablissementId, ...classeIds]
    );
    eleves = elevesRes.recordset;
  }

  return {
    attributions: attributions.map((a) => ({
      id: a.Id,
      classeId: a.ClasseId,
      classeNom: a.ClasseNom,
      coursNom: a.CoursNom,
      enseignantNom: nomComplet(a, 'Enseignant') || null,
    })),
    periodes: periodesRes.recordset.map((p) => ({
      id: p.Id,
      type: p.Type,
      numero: p.Numero,
      libelle: libellePeriode(p.Type, p.Numero),
      dateDebut: jourIso(p.DateDebut),
      dateFin: jourIso(p.DateFin),
      cloturee: Boolean(p.Cloturee),
    })),
    eleves: eleves.map((e) => ({
      id: e.Id,
      nom: nomComplet(e),
      matricule: e.Matricule || null,
      classeId: e.ClasseActuelleId,
    })),
  };
}

function nombre(valeur) {
  if (valeur === null || valeur === undefined || valeur === '') return NaN;
  return Number(valeur);
}

/**
 * Vérifie une évaluation commune à plusieurs élèves et renvoie les lignes à
 * insérer. Toute la saisie est contrôlée avant la première écriture.
 */
export async function preparerNotes(utilisateur, commun, notes) {
  const {
    attributionCoursId,
    periodeId,
    type = 'interrogation',
    intitule,
    pointsMax,
    dateEvaluation,
    publie,
  } = commun || {};

  if (!attributionCoursId || !periodeId) {
    throw new ErreurSaisie('Choisissez le cours et la période.');
  }
  const titre = String(intitule || '').trim();
  if (!titre) throw new ErreurSaisie('Indiquez l’intitulé de l’évaluation.');
  if (titre.length > 200) throw new ErreurSaisie('Intitulé trop long (200 caractères au plus).');
  if (!estTypeEvaluation(type)) throw new ErreurSaisie('Type d’évaluation inconnu.');

  const maximum = nombre(pointsMax);
  if (!Number.isFinite(maximum) || maximum <= 0 || maximum > 1000) {
    throw new ErreurSaisie('Le maximum doit être un nombre positif.');
  }

  const date = dateEvaluation ? jourIso(dateEvaluation) : jourIso(new Date());
  if (!date) throw new ErreurSaisie('Date d’évaluation invalide.');

  if (!Array.isArray(notes) || notes.length === 0) {
    throw new ErreurSaisie('Aucune cote à enregistrer.');
  }
  if (notes.length > MAX_NOTES_PAR_LOT) {
    throw new ErreurSaisie(`${MAX_NOTES_PAR_LOT} cotes au plus par envoi.`);
  }

  const attributions = await attributionsAutorisees(utilisateur);
  const attribution = attributions.find((a) => a.Id === Number(attributionCoursId));
  if (!attribution) {
    throw new ErreurSaisie('Ce cours ne vous est pas attribué cette année.', 403);
  }

  const periodeRes = await query(
    `SELECT TOP (1) p.Id, p.Cloturee
     FROM dbo.Periode p
     WHERE p.Id = ? AND p.AnneeScolaireId = ?`,
    [Number(periodeId), attribution.AnneeScolaireId]
  );
  const periode = periodeRes.recordset[0];
  if (!periode) throw new ErreurSaisie('Période introuvable pour cette année scolaire.');
  if (periode.Cloturee) {
    throw new ErreurSaisie('Cette période est clôturée : ses cotes ne peuvent plus changer.');
  }

  const elevesRes = await query(
    `SELECT u.Id
     FROM dbo.Utilisateur u
     JOIN dbo.ProfilEleve pe ON pe.UtilisateurId = u.Id
     WHERE u.EtablissementId = ? AND u.Role = N'eleve' AND pe.ClasseActuelleId = ?`,
    [utilisateur.etablissementId, attribution.ClasseId]
  );
  const elevesClasse = new Set(elevesRes.recordset.map((e) => e.Id));

  const vus = new Set();
  return notes.map((ligne) => {
    const eleveId = Number(ligne?.eleveId);
    if (!elevesClasse.has(eleveId)) {
      throw new ErreurSaisie(`Un des élèves n’est pas inscrit en ${attribution.ClasseNom}.`);
    }
    if (vus.has(eleveId)) throw new ErreurSaisie('Un élève apparaît deux fois dans la saisie.');
    vus.add(eleveId);

    const points = nombre(ligne.pointsObtenus);
    if (!Number.isFinite(points) || points < 0 || points > maximum) {
      throw new ErreurSaisie(`Chaque cote doit être comprise entre 0 et ${maximum}.`);
    }

    return {
      eleveId,
      attributionCoursId: attribution.Id,
      periodeId: periode.Id,
      type,
      intitule: titre,
      pointsObtenus: points,
      pointsMax: maximum,
      dateEvaluation: date,
      publie: publie === false || publie === 0 ? 0 : 1,
    };
  });
}

export async function insererNote(utilisateur, ligne) {
  const inserted = await query(
    `INSERT INTO dbo.Evaluation
      (EleveId, AttributionCoursId, PeriodeId, Type, Intitule, PointsObtenus, PointsMax, DateEvaluation, Publie, SaisiParId)
     OUTPUT INSERTED.*
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ligne.eleveId,
      ligne.attributionCoursId,
      ligne.periodeId,
      ligne.type,
      ligne.intitule,
      ligne.pointsObtenus,
      ligne.pointsMax,
      ligne.dateEvaluation,
      ligne.publie,
      utilisateur.id,
    ]
  );
  return inserted.recordset[0];
}
