import { query } from '../../db/pool.js';
import { PERMISSIONS, ROLES, roleAPermission } from '@eduram/shared';
import { classesAutorisees } from '../presences/saisiePresences.js';

/**
 * Indicateurs « à faire » du tableau de bord, propres au rôle de l'utilisateur.
 * Chaque indicateur : { cle, libelle, valeur, detail, ton, route }.
 *  - valeur : nombre, ou liste de montants { montant, devise } ;
 *  - ton : neutral | success | warning | danger, pour attirer l'œil.
 */

const plur = (n, singulier, pluriel = `${singulier}s`) => (Number(n) > 1 ? pluriel : singulier);

function ilYAJours(jours) {
  const d = new Date();
  d.setDate(d.getDate() - jours);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const montants = (lignes) =>
  lignes
    .map((l) => ({ montant: Number(l.Total), devise: l.Devise }))
    .filter((m) => m.montant > 0)
    .sort((a, b) => (a.devise === 'USD' ? -1 : b.devise === 'USD' ? 1 : 0));

/** « A, B, C et 4 autres » : une liste courte, lisible sur une tuile. */
function resumeNoms(noms, max = 3) {
  if (noms.length <= max) return noms.join(', ');
  const reste = noms.length - max;
  return `${noms.slice(0, max).join(', ')} et ${reste} ${plur(reste, 'autre')}`;
}

function placeholders(ids) {
  return ids.map(() => '?').join(',');
}

async function pourEnseignant(utilisateur) {
  const classes = await classesAutorisees(utilisateur);
  const indicateurs = [
    {
      cle: 'classes',
      libelle: 'Mes classes',
      valeur: classes.length,
      detail: classes.length
        ? resumeNoms(classes.map((c) => c.Nom))
        : 'Aucun cours attribué cette année.',
      ton: 'neutral',
      route: '/notes',
    },
  ];

  if (classes.length) {
    const ids = classes.map((c) => c.Id);
    const appels = await query(
      `SELECT DISTINCT ClasseId FROM dbo.Presence
       WHERE DatePresence = CONVERT(date, GETDATE()) AND ClasseId IN (${placeholders(ids)})`,
      ids
    );
    const faits = new Set(appels.recordset.map((r) => r.ClasseId));
    // L'appel du jour revient d'abord au titulaire ; sans titulariat, à toutes ses classes.
    const titulaires = classes.filter((c) => c.TitulaireId === utilisateur.id);
    const cibles = titulaires.length ? titulaires : classes;
    const restants = cibles.filter((c) => !faits.has(c.Id));
    indicateurs.push({
      cle: 'appel',
      libelle: 'Appel du jour',
      valeur: restants.length,
      detail: restants.length
        ? `À faire : ${resumeNoms(restants.map((c) => c.Nom))}`
        : 'Tous les appels du jour sont faits.',
      ton: restants.length ? 'warning' : 'success',
      route: '/presences',
    });
  }

  const devoirs = await query(
    `SELECT COUNT(*) AS Total FROM dbo.Devoir d
     JOIN dbo.AttributionCours a ON a.Id = d.AttributionCoursId
     WHERE a.EnseignantId = ? AND d.DateLimite >= CONVERT(date, GETDATE())`,
    [utilisateur.id]
  );
  const nbDevoirs = Number(devoirs.recordset[0]?.Total || 0);
  indicateurs.push({
    cle: 'devoirs',
    libelle: 'Devoirs en cours',
    valeur: nbDevoirs,
    detail: nbDevoirs
      ? `${nbDevoirs} ${plur(nbDevoirs, 'devoir')} pas encore ${plur(nbDevoirs, 'échu')}.`
      : 'Aucun devoir en cours.',
    ton: 'neutral',
    route: '/devoirs',
  });
  return indicateurs;
}

async function enfantsDe(utilisateur) {
  if (utilisateur.role === ROLES.ELEVE) return [utilisateur.id];
  const r = await query(`SELECT EleveId FROM dbo.ParentEleve WHERE ParentId = ?`, [utilisateur.id]);
  return r.recordset.map((l) => l.EleveId);
}

async function pourFamille(utilisateur, eleveId = null) {
  const tous = await enfantsDe(utilisateur);
  // Un parent consulte un enfant à la fois ; un autre identifiant ne donne rien.
  const enfants = eleveId ? tous.filter((id) => id === eleveId) : tous;
  const estParent = utilisateur.role === ROLES.PARENT;
  if (enfants.length === 0) {
    return estParent
      ? [
          {
            cle: 'enfants',
            libelle: 'Mes enfants',
            valeur: 0,
            detail: 'Rattachez votre enfant avec son matricule pour suivre sa scolarité.',
            ton: 'warning',
            route: '/mes-enfants',
          },
        ]
      : [];
  }
  const ph = placeholders(enfants);

  const [devoirs, absences, soldes] = await Promise.all([
    query(
      `SELECT COUNT(*) AS Total
       FROM dbo.ProfilEleve pe
       JOIN dbo.AttributionCours a ON a.ClasseId = pe.ClasseActuelleId
       JOIN dbo.Devoir d ON d.AttributionCoursId = a.Id
       WHERE pe.UtilisateurId IN (${ph}) AND d.DateLimite >= CONVERT(date, GETDATE())
         AND NOT EXISTS (SELECT 1 FROM dbo.SoumissionDevoir s
                         WHERE s.DevoirId = d.Id AND s.EleveId = pe.UtilisateurId)`,
      enfants
    ),
    query(
      `SELECT COUNT(*) AS Total FROM dbo.Presence
       WHERE EleveId IN (${ph}) AND Statut = N'absent' AND DatePresence >= ?
         AND (StatutJustification IS NULL OR StatutJustification <> N'acceptee')`,
      [...enfants, ilYAJours(30)]
    ),
    query(
      `SELECT Devise, SUM(Solde) AS Total FROM dbo.Facture
       WHERE EleveId IN (${ph}) AND Solde > 0
       GROUP BY Devise`,
      enfants
    ),
  ]);

  const nbDevoirs = Number(devoirs.recordset[0]?.Total || 0);
  const nbAbsences = Number(absences.recordset[0]?.Total || 0);
  const restes = montants(soldes.recordset);
  return [
    {
      cle: 'devoirs',
      libelle: 'Devoirs à rendre',
      valeur: nbDevoirs,
      detail: nbDevoirs ? 'Pas encore remis, échéance à venir.' : 'Aucun devoir en attente.',
      ton: nbDevoirs ? 'warning' : 'success',
      route: '/devoirs',
    },
    {
      cle: 'absences',
      libelle: 'Absences non justifiées',
      valeur: nbAbsences,
      detail: 'Sur les 30 derniers jours.',
      ton: nbAbsences ? 'danger' : 'success',
      route: estParent ? '/absences' : '/presences',
    },
    {
      cle: 'solde',
      libelle: 'Reste à payer',
      valeur: restes,
      detail: restes.length ? 'Frais scolaires de l’année.' : 'Tout est réglé.',
      ton: restes.length ? 'warning' : 'success',
      route: '/finances',
    },
  ];
}

async function pourGestion(utilisateur) {
  const etab = utilisateur.etablissementId;
  const peut = (perm) => roleAPermission(utilisateur.role, perm);
  const indicateurs = [];

  if (peut(PERMISSIONS.FINANCES_READ)) {
    const impayes = await query(
      `SELECT f.Devise, SUM(f.Solde) AS Total FROM dbo.Facture f
       JOIN dbo.FraisScolaire fs ON fs.Id = f.FraisScolaireId
       WHERE fs.EtablissementId = ? AND f.Solde > 0
       GROUP BY f.Devise`,
      [etab]
    );
    const restes = montants(impayes.recordset);
    indicateurs.push({
      cle: 'impayes',
      libelle: 'Soldes impayés',
      valeur: restes,
      detail: restes.length ? 'Frais restant dus pour l’année.' : 'Aucun impayé.',
      ton: restes.length ? 'warning' : 'success',
      route: '/finances',
    });
  }

  if (peut(PERMISSIONS.ABSENCES_VALIDER)) {
    const r = await query(
      `SELECT COUNT(*) AS Total FROM dbo.DemandeJustification dj
       JOIN dbo.Utilisateur u ON u.Id = dj.EleveId
       WHERE u.EtablissementId = ? AND dj.Statut = N'en_attente'`,
      [etab]
    );
    const n = Number(r.recordset[0]?.Total || 0);
    indicateurs.push({
      cle: 'justifications',
      libelle: 'Justifications à traiter',
      valeur: n,
      detail: n ? 'Envoyées par les familles.' : 'Aucune demande en attente.',
      ton: n ? 'warning' : 'success',
      route: '/absences',
    });
  }

  if (peut(PERMISSIONS.ELEVES_WRITE)) {
    const r = await query(
      `SELECT COUNT(*) AS Total FROM dbo.DemandeRetraitEnfant d
       JOIN dbo.Utilisateur u ON u.Id = d.EleveId
       WHERE u.EtablissementId = ? AND d.Statut = N'en_attente'`,
      [etab]
    );
    const n = Number(r.recordset[0]?.Total || 0);
    // Rare : la tuile n'apparaît que lorsqu'une décision est attendue.
    if (n) {
      indicateurs.push({
        cle: 'retraits',
        libelle: 'Retraits d’enfant à traiter',
        valeur: n,
        detail: 'Demandés par des parents.',
        ton: 'warning',
        route: '/administration/comptes?onglet=retraits',
      });
    }
  }

  if (peut(PERMISSIONS.REINSCRIPTION_MANAGE)) {
    const r = await query(
      `SELECT COUNT(*) AS Total FROM dbo.DemandeReinscription d
       JOIN dbo.CampagneReinscription c ON c.Id = d.CampagneId
       WHERE c.EtablissementId = ? AND d.Statut = N'confirmee'`,
      [etab]
    );
    const n = Number(r.recordset[0]?.Total || 0);
    indicateurs.push({
      cle: 'reinscriptions',
      libelle: 'Réinscriptions à valider',
      valeur: n,
      detail: n ? 'Confirmées par les tuteurs.' : 'Aucune demande à valider.',
      ton: n ? 'warning' : 'success',
      route: '/reinscription',
    });
  }

  if (peut(PERMISSIONS.SOI_MANAGE)) {
    const r = await query(
      `SELECT COUNT(*) AS Total FROM dbo.DeclenchementProtocole dp
       JOIN dbo.ProtocoleAlerte pa ON pa.Id = dp.ProtocoleId
       WHERE pa.EtablissementId = ? AND dp.Traite = 0`,
      [etab]
    );
    const n = Number(r.recordset[0]?.Total || 0);
    indicateurs.push({
      cle: 'alertes',
      libelle: 'Alertes de discipline',
      valeur: n,
      detail: n ? 'Protocoles déclenchés, non traités.' : 'Aucune alerte ouverte.',
      ton: n ? 'danger' : 'success',
      route: '/discipline',
    });
  }

  return indicateurs;
}

export async function indicateursTableauDeBord(utilisateur, { eleveId = null } = {}) {
  if (utilisateur.role === ROLES.ENSEIGNANT) return pourEnseignant(utilisateur);
  if (utilisateur.role === ROLES.PARENT || utilisateur.role === ROLES.ELEVE) {
    return pourFamille(utilisateur, eleveId);
  }
  return pourGestion(utilisateur);
}
