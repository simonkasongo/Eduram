import { query } from './pool.js';
import {
  CATEGORIES_SOI,
  CATALOGUE_COURS,
  composerMessage,
  configurationParDefaut,
  GABARITS,
  mentionPour,
  MODULES,
  numeroRecu,
  OPERATEURS_MOBILE_MONEY,
  TAUX_USD_CDF_PAR_DEFAUT,
} from '@eduram/shared';
import {
  initialiserDescripteurs,
  initialiserProtocoles,
} from '../modules/soi/protocoles.service.js';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'];
const CRENEAUX = [
  ['07:30', '08:20'],
  ['08:25', '09:15'],
  ['09:20', '10:10'],
  ['10:25', '11:15'],
  ['11:20', '12:10'],
];

/**
 * Horaire hebdomadaire sans conflit : un enseignant n'est jamais dans deux
 * classes au même créneau, et un cours ne revient pas plus de deux fois par
 * jour (trois au plus, seulement pour éviter un trou). À chaque créneau, la
 * classe qui a le moins de choix est servie d'abord, et elle prend le cours
 * dont l'enseignant a encore le plus d'heures à placer.
 */
export function construireHoraire(classes, attributionsParClasse) {
  const occupe = new Set();
  const reste = new Map();
  const parJour = new Map();
  const placesParAttribution = new Map();
  const creneaux = [];
  for (const classe of classes) {
    for (const attr of attributionsParClasse.get(classe.id) || []) {
      reste.set(attr.id, attr.periodes ?? 3);
      placesParAttribution.set(attr.id, 0);
    }
  }
  // Heures qu'il reste à placer pour un enseignant : les plus chargés d'abord.
  const toutes = classes.flatMap((c) => attributionsParClasse.get(c.id) || []);
  const resteEnseignant = (attr) =>
    toutes
      .filter((a) => a.enseignantId === attr.enseignantId)
      .reduce((total, a) => total + reste.get(a.id), 0);
  let tour = 0;
  for (let jour = 0; jour < JOURS.length; jour += 1) {
    for (let creneau = 0; creneau < CRENEAUX.length; creneau += 1) {
      const libre = (attr) => !occupe.has(`${attr.enseignantId}|${jour}|${creneau}`);
      const fois = (attr) => parJour.get(`${attr.id}|${jour}`) || 0;
      const candidatsDe = (classe, maxParJour) =>
        (attributionsParClasse.get(classe.id) || [])
          .filter((attr) => reste.get(attr.id) > 0 && libre(attr) && fois(attr) < maxParJour)
          .sort(
            (x, y) =>
              resteEnseignant(y) - resteEnseignant(x) ||
              reste.get(y.id) - reste.get(x.id) ||
              fois(x) - fois(y)
          );
      let enAttente = classes.map((_, i) => classes[(i + tour) % classes.length]);
      tour += 7;
      // Deux fois par jour au plus ; trois seulement pour ne pas laisser de trou.
      for (const maxParJour of [2, 3]) {
        for (;;) {
          // Parmi les classes encore vides, celle qui a le moins de choix passe d'abord.
          const options = enAttente
            .map((classe) => ({ classe, liste: candidatsDe(classe, maxParJour) }))
            .filter((o) => o.liste.length);
          if (!options.length) break;
          const { classe, liste } = options.reduce((x, y) => (y.liste.length < x.liste.length ? y : x));
          const choisi = liste[0];
          occupe.add(`${choisi.enseignantId}|${jour}|${creneau}`);
          reste.set(choisi.id, reste.get(choisi.id) - 1);
          parJour.set(`${choisi.id}|${jour}`, fois(choisi) + 1);
          placesParAttribution.set(choisi.id, placesParAttribution.get(choisi.id) + 1);
          creneaux.push({ classe, attr: choisi, jour, creneau });
          enAttente = enAttente.filter((c) => c !== classe);
        }
      }
    }
  }
  return { creneaux, placesParAttribution };
}

function isoRelatif(decalageJours) {
  const d = new Date();
  d.setDate(d.getDate() + decalageJours);
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const jour = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mois}-${jour}`;
}

/** Le `decalage`-ième jour ouvré avant aujourd'hui (0 : le plus récent), sans doublon. */
function jourOuvre(decalage) {
  const d = new Date();
  let restant = decalage;
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  while (restant > 0) {
    d.setDate(d.getDate() - 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) restant -= 1;
  }
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const jour = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mois}-${jour}`;
}

/** Ordre de suppression respectant les clés étrangères du schéma étendu. */
export async function nettoyerBase() {
  const verif = await query(
    `SELECT CASE WHEN EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_NAME IN ('FileSynchronisation', 'filesynchronisation')
      ) THEN 1 ELSE NULL END AS Id`
  );
  if (!verif.recordset[0]?.Id) {
    throw new Error(
      'Schéma incomplet (table FileSynchronisation absente). Lancez d’abord : npm run db:migrate'
    );
  }

  await query(`
    DELETE FROM dbo.EvenementCalendrier;
    DELETE FROM dbo.DemandeOuverture;
    DELETE FROM dbo.FileSynchronisation;
    DELETE FROM dbo.MessageSortant;
    DELETE FROM dbo.TauxChange;
    DELETE FROM dbo.OperateurPaiement;
    DELETE FROM dbo.Bulletin;
    DELETE FROM dbo.PieceJustificative;
    DELETE FROM dbo.DemandeRetraitEnfant;
    DELETE FROM dbo.DemandeJustification;
    DELETE FROM dbo.DemandeReinscription;
    DELETE FROM dbo.CampagneReinscription;
    DELETE FROM dbo.RessourceClasse;
    DELETE FROM dbo.Ressource;
    DELETE FROM dbo.DossierRessource;
    DELETE FROM dbo.DeclenchementProtocole;
    DELETE FROM dbo.ProtocoleAlerte;
    DELETE FROM dbo.Intervention;
    DELETE FROM dbo.Observation;
    DELETE FROM dbo.DescripteurSOI;
    DELETE FROM dbo.ConfigurationModule;
    DELETE FROM dbo.Paiement; DELETE FROM dbo.Facture; DELETE FROM dbo.FraisScolaire;
    DELETE FROM dbo.AbonnementPlateforme; DELETE FROM dbo.Notification; DELETE FROM dbo.Message;
    DELETE FROM dbo.Annonce; DELETE FROM dbo.Presence; DELETE FROM dbo.SoumissionDevoir;
    DELETE FROM dbo.Devoir; DELETE FROM dbo.Evaluation; DELETE FROM dbo.EmploiDuTemps;
    DELETE FROM dbo.AttributionCours; DELETE FROM dbo.Inscription; DELETE FROM dbo.ParentEleve;
    DELETE FROM dbo.ProfilEnseignant; DELETE FROM dbo.ProfilParent; DELETE FROM dbo.ProfilEleve;
    DELETE FROM dbo.Cours; DELETE FROM dbo.Classe; DELETE FROM dbo.SectionOption;
    DELETE FROM dbo.Periode; DELETE FROM dbo.AnneeScolaire; DELETE FROM dbo.JournalActivite;
    DELETE FROM dbo.Utilisateur; DELETE FROM dbo.Etablissement;
    DELETE FROM dbo.ReseauScolaire;
  `);
}

export async function creerReseaux() {
  const catholique = await query(
    `INSERT INTO dbo.ReseauScolaire (Nom, Sigle, Type, Province, Ville, Statut)
     OUTPUT INSERTED.Id
     VALUES (N'Coordination des écoles conventionnées catholiques de Kinshasa',
             N'CECC-KIN', N'conventionne_catholique', N'Kinshasa', N'Kinshasa', N'actif')`
  );
  const protestant = await query(
    `INSERT INTO dbo.ReseauScolaire (Nom, Sigle, Type, Province, Ville, Statut)
     OUTPUT INSERTED.Id
     VALUES (N'Coordination des écoles conventionnées protestantes de Kinshasa',
             N'CECP-KIN', N'conventionne_protestant', N'Kinshasa', N'Kinshasa', N'actif')`
  );
  return {
    catholiqueId: catholique.recordset[0].Id,
    protestantId: protestant.recordset[0].Id,
  };
}

/**
 * Paramétrage livré avec chaque école de démonstration.
 * `modulesInactifs` : clés à éteindre pour montrer qu'une école peut fermer des tuiles.
 */
export async function amorcerEcole(etablissementId, { activerReinscription = false, modulesInactifs = [] } = {}) {
  const defauts = configurationParDefaut();
  for (const entree of defauts) {
    let actif = entree.actif;
    if (entree.cle === MODULES.REINSCRIPTION && activerReinscription) actif = true;
    if (modulesInactifs.includes(entree.cle)) actif = false;
    await query(
      `INSERT INTO dbo.ConfigurationModule (EtablissementId, CleModule, Actif, Ordre)
       VALUES (?, ?, ?, ?)`,
      [etablissementId, entree.cle, actif ? 1 : 0, entree.ordre]
    );
  }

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
     VALUES (?, N'USD', N'CDF', ?, DATEADD(day, -30, CONVERT(date, GETDATE())))`,
    [etablissementId, TAUX_USD_CDF_PAR_DEFAUT - 50]
  );
  await query(
    `INSERT INTO dbo.TauxChange (EtablissementId, DeviseSource, DeviseCible, Taux, DateEffet)
     VALUES (?, N'USD', N'CDF', ?, CONVERT(date, GETDATE()))`,
    [etablissementId, TAUX_USD_CDF_PAR_DEFAUT]
  );
}

export async function insererCours(etablissementId) {
  const coursIds = {};
  for (const [index, cours] of CATALOGUE_COURS.entries()) {
    const res = await query(
      `INSERT INTO dbo.Cours (EtablissementId, Nom, Code, Categorie, MaximaPeriode, OrdreBulletin)
       OUTPUT INSERTED.Id VALUES (?, ?, ?, ?, ?, ?)`,
      [etablissementId, cours.nom, cours.code, cours.categorie || 'principale', cours.maxima || 20, index]
    );
    coursIds[cours.code] = res.recordset[0].Id;
  }
  return coursIds;
}

export async function insererPeriodes(anneeId) {
  const periodes = [
    { numero: 1, debut: '2025-09-01', fin: '2025-12-20', cloturee: 1 },
    { numero: 2, debut: '2026-01-06', fin: '2026-03-31', cloturee: 0 },
    { numero: 3, debut: '2026-04-07', fin: '2026-07-15', cloturee: 0 },
  ];
  const ids = [];
  for (const periode of periodes) {
    const res = await query(
      `INSERT INTO dbo.Periode (AnneeScolaireId, Type, Numero, DateDebut, DateFin, DateProclamation, Cloturee)
       OUTPUT INSERTED.Id VALUES (?, N'trimestre', ?, ?, ?, ?, ?)`,
      [
        anneeId,
        periode.numero,
        periode.debut,
        periode.fin,
        periode.numero === 1 ? '2025-12-22' : null,
        periode.cloturee,
      ]
    );
    ids.push(res.recordset[0].Id);
  }
  return ids;
}

/** Horaire, devoirs, présences, SOI, ressources, bulletins, réinscription, SMS. */
export async function enrichirBoboto({
  etablissementId,
  anneeId,
  periodeId,
  classes,
  attributionsParClasse,
  eleves,
  enseignantIds,
  staffIds,
  counts,
}) {
  const disciplineId = staffIds['discipline.boboto@eduram.cd'];
  const prefetId = staffIds['prefet.boboto@eduram.cd'];
  const secretaireId = staffIds['secretaire.boboto@eduram.cd'];
  counts.justifications = counts.justifications || 0;
  counts.emplois = counts.emplois || 0;
  counts.devoirs = counts.devoirs || 0;
  counts.presences = counts.presences || 0;
  counts.observations = counts.observations || 0;
  counts.interventions = counts.interventions || 0;
  counts.alertes = counts.alertes || 0;
  counts.ressources = counts.ressources || 0;
  counts.reinscriptions = counts.reinscriptions || 0;
  counts.messagesSortants = counts.messagesSortants || 0;

  const horaire = construireHoraire(classes, attributionsParClasse);
  for (const { classe, attr, jour, creneau } of horaire.creneaux) {
    await query(
      `INSERT INTO dbo.EmploiDuTemps
        (ClasseId, AttributionCoursId, JourSemaine, HeureDebut, HeureFin, Salle)
       VALUES (?, ?, ?, CONVERT(time, ?, 108), CONVERT(time, ?, 108), ?)`,
      [
        classe.id,
        attr.id,
        JOURS[jour],
        `${CRENEAUX[creneau][0]}:00`,
        `${CRENEAUX[creneau][1]}:00`,
        classe.salle,
      ]
    );
    counts.emplois = (counts.emplois || 0) + 1;
  }
  // Le volume horaire déclaré suit l'horaire réellement construit.
  for (const [attrId, nb] of horaire.placesParAttribution) {
    await query(`UPDATE dbo.AttributionCours SET VolumeHoraireHebdo = ? WHERE Id = ?`, [nb, attrId]);
  }

  for (const classe of classes.slice(0, 8)) {
    const attrs = attributionsParClasse.get(classe.id) || [];
    if (!attrs.length) continue;
    for (let d = 0; d < 3; d += 1) {
      const attr = attrs[d % attrs.length];
      const devoir = await query(
        `INSERT INTO dbo.Devoir
          (AttributionCoursId, Titre, Description, Type, DatePublication, DateLimite, NoteSur)
         OUTPUT INSERTED.Id
         VALUES (?, ?, N'Travail à remettre.', N'devoir', ?, ?, 20)`,
        // Publié une semaine avant l'échéance : un échu, deux en cours.
        [attr.id, `Devoir ${d + 1} - ${classe.nom}`, isoRelatif(d * 4 - 10), isoRelatif(d * 4 - 3)]
      );
      counts.devoirs = (counts.devoirs || 0) + 1;
      const elevesClasse = eleves.filter((e) => e.classeId === classe.id).slice(0, 6);
      for (let i = 0; i < elevesClasse.length; i += 1) {
        const statut = i % 3 === 0 ? 'non_remis' : i % 3 === 1 ? 'remis' : 'en_retard';
        await query(
          `INSERT INTO dbo.SoumissionDevoir (DevoirId, EleveId, DateSoumission, Statut, NoteObtenue)
           VALUES (?, ?, ?, ?, ?)`,
          [
            devoir.recordset[0].Id,
            elevesClasse[i].id,
            statut === 'non_remis' ? null : isoRelatif(-1),
            statut,
            statut === 'remis' ? 14 + (i % 5) : null,
          ]
        );
      }
    }
  }

  const parents = await query(
    `SELECT lien.ParentId, lien.EleveId FROM dbo.ParentEleve lien
     JOIN dbo.Utilisateur u ON u.Id = lien.ParentId
     WHERE u.EtablissementId = ?`,
    [etablissementId]
  );
  const parentParEleve = new Map(parents.recordset.map((r) => [r.EleveId, r.ParentId]));

  for (let i = 0; i < Math.min(eleves.length, 40); i += 1) {
    const eleve = eleves[i];
    for (let j = 0; j < 8; j += 1) {
      const datePresence = jourOuvre(j);
      let statut = 'present';
      if (i % 11 === j % 11) statut = 'absent';
      else if (i % 17 === j % 17) statut = 'retard';
      const presence = await query(
        `INSERT INTO dbo.Presence
          (EleveId, ClasseId, DatePresence, Statut, SaisiParId)
         OUTPUT INSERTED.Id
         VALUES (?, ?, ?, ?, ?)`,
        [eleve.id, eleve.classeId, datePresence, statut, disciplineId]
      );
      counts.presences = (counts.presences || 0) + 1;

      if (statut === 'absent' && parentParEleve.has(eleve.id) && counts.justifications < 15) {
        const demandeStatut = ['en_attente', 'acceptee', 'refusee'][counts.justifications % 3];
        await query(
          `INSERT INTO dbo.DemandeJustification
            (PresenceId, EleveId, DemandeParId, Categorie, Motif, DateDebut, DateFin, Statut)
           VALUES (?, ?, ?, N'maladie', N'Fièvre et consultation au centre de santé.', ?, ?, ?)`,
          [
            presence.recordset[0].Id,
            eleve.id,
            parentParEleve.get(eleve.id),
            datePresence,
            datePresence,
            demandeStatut,
          ]
        );
        counts.justifications = (counts.justifications || 0) + 1;
        if (demandeStatut === 'acceptee') {
          await query(
            `UPDATE dbo.Presence
             SET Statut = N'absent_justifie', StatutJustification = N'acceptee',
                 Justificatif = N'Fièvre et consultation au centre de santé.',
                 JustifieeParId = ?, DateJustification = SYSUTCDATETIME()
             WHERE Id = ?`,
            [secretaireId, presence.recordset[0].Id]
          );
        }
      }
    }
  }

  const descripteurs = await query(
    `SELECT Id, Categorie FROM dbo.DescripteurSOI WHERE EtablissementId = ?`,
    [etablissementId]
  );
  const parCategorie = new Map();
  for (const d of descripteurs.recordset) {
    if (!parCategorie.has(d.Categorie)) parCategorie.set(d.Categorie, []);
    parCategorie.get(d.Categorie).push(d.Id);
  }
  const categories = [
    CATEGORIES_SOI.POSITIF,
    CATEGORIES_SOI.POSITIF,
    CATEGORIES_SOI.A_SURVEILLER,
    CATEGORIES_SOI.A_MODIFIER,
    CATEGORIES_SOI.GRAVE,
  ];
  const observationsCibles = eleves.slice(0, 12);
  for (let i = 0; i < 60; i += 1) {
    const eleve = observationsCibles[i % observationsCibles.length];
    const categorie = categories[i % categories.length];
    const ids = parCategorie.get(categorie) || descripteurs.recordset.map((d) => d.Id);
    if (!ids.length) break;
    const auteur = i % 4 === 0 ? disciplineId : enseignantIds[i % enseignantIds.length].id;
    await query(
      `INSERT INTO dbo.Observation
        (EleveId, DescripteurId, AuteurId, ClasseId, DateObservation, Lieu, Commentaire,
         PartageParent, PartageEleve)
       VALUES (?, ?, ?, ?, ?, N'Classe', N'Constat de démonstration.', ?, ?)`,
      [
        eleve.id,
        ids[i % ids.length],
        auteur,
        eleve.classeId,
        isoRelatif(-(i % 40)),
        categorie === CATEGORIES_SOI.GRAVE || categorie === CATEGORIES_SOI.A_MODIFIER ? 1 : 0,
        0,
      ]
    );
    counts.observations = (counts.observations || 0) + 1;
  }

  const graves = await query(
    `SELECT TOP (8) o.Id, o.EleveId FROM dbo.Observation o
     JOIN dbo.DescripteurSOI d ON d.Id = o.DescripteurId
     JOIN dbo.Utilisateur u ON u.Id = o.EleveId
     WHERE u.EtablissementId = ? AND d.Gravite >= 3
     ORDER BY o.DateObservation DESC`,
    [etablissementId]
  );
  for (const obs of graves.recordset) {
    await query(
      `INSERT INTO dbo.Intervention
        (EleveId, ObservationId, AuteurId, Type, Libelle, Description, DateIntervention, Resultat, PartageParent)
       VALUES (?, ?, ?, N'entretien_eleve', N'Entretien de suivi', N'Démonstration.',
               CONVERT(date, GETDATE()), N'en_cours', 1)`,
      [obs.EleveId, obs.Id, disciplineId]
    );
    counts.interventions = (counts.interventions || 0) + 1;
  }

  const protocoles = await query(
    `SELECT TOP (2) Id FROM dbo.ProtocoleAlerte WHERE EtablissementId = ? ORDER BY GraviteMinimale DESC`,
    [etablissementId]
  );
  for (let i = 0; i < Math.min(3, observationsCibles.length); i += 1) {
    const proto = protocoles.recordset[i % protocoles.recordset.length];
    if (!proto) break;
    await query(
      `INSERT INTO dbo.DeclenchementProtocole
        (ProtocoleId, EleveId, NombreOccurrences, Traite, TraiteParId, DateTraitement)
       VALUES (?, ?, 3, ?, ?, ${i === 0 ? 'SYSUTCDATETIME()' : 'NULL'})`,
      [proto.Id, observationsCibles[i].id, i === 0 ? 1 : 0, i === 0 ? disciplineId : null]
    );
    counts.alertes = (counts.alertes || 0) + 1;
  }

  const dossierEcole = await query(
    `INSERT INTO dbo.DossierRessource (EtablissementId, ProprietaireId, Nom, Portee)
     OUTPUT INSERTED.Id VALUES (?, ?, N'Documents de l’école', N'etablissement')`,
    [etablissementId, prefetId]
  );
  const premiereClasse = classes[0];
  const premiereAttr = (attributionsParClasse.get(premiereClasse?.id) || [])[0];
  if (premiereAttr) {
    const ressource = await query(
      `INSERT INTO dbo.Ressource
        (DossierId, EtablissementId, ProprietaireId, AttributionCoursId, Titre, Type, Url, Note)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, N'Règlement intérieur', N'lien',
               N'https://eduram.cd/demo/reglement', N'Document de démonstration.')`,
      [dossierEcole.recordset[0].Id, etablissementId, prefetId, premiereAttr.id]
    );
    await query(
      `INSERT INTO dbo.RessourceClasse (RessourceId, ClasseId, VisibleEleves, VisibleParents)
       VALUES (?, ?, 1, 1)`,
      [ressource.recordset[0].Id, premiereClasse.id]
    );
    counts.ressources = (counts.ressources || 0) + 1;
  }

  const anneeCible = await query(
    `INSERT INTO dbo.AnneeScolaire (EtablissementId, Libelle, DateDebut, DateFin, Statut)
     OUTPUT INSERTED.Id VALUES (?, N'2026-2027', '2026-09-01', '2027-07-15', N'planifiee')`,
    [etablissementId]
  );
  const campagne = await query(
    `INSERT INTO dbo.CampagneReinscription
      (EtablissementId, AnneeScolaireSourceId, AnneeScolaireCibleId, Libelle,
       DateOuverture, DateFermeture, MessageAccueil, Statut, CreeParId)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, N'Réinscription 2026-2027', DATEADD(day, -7, CONVERT(date, GETDATE())),
             DATEADD(day, 21, CONVERT(date, GETDATE())),
             N'Confirmez la poursuite de la scolarité de votre enfant.', N'ouverte', ?)`,
    [etablissementId, anneeId, anneeCible.recordset[0].Id, prefetId]
  );
  const statutsRe = ['en_attente', 'confirmee', 'validee', 'abandon'];
  for (let i = 0; i < 30 && i < eleves.length; i += 1) {
    await query(
      `INSERT INTO dbo.DemandeReinscription (CampagneId, EleveId, ParentId, Statut)
       VALUES (?, ?, ?, ?)`,
      [
        campagne.recordset[0].Id,
        eleves[i].id,
        parentParEleve.get(eleves[i].id) || null,
        statutsRe[i % statutsRe.length],
      ]
    );
    counts.reinscriptions = (counts.reinscriptions || 0) + 1;
  }

  const gabarits = [
    GABARITS.ABSENCE_CONSTATEE,
    GABARITS.PAIEMENT_RECU,
    GABARITS.BULLETIN_DISPONIBLE,
    GABARITS.DEVOIR_PUBLIE,
  ];
  const canaux = ['sms', 'whatsapp', 'sms'];
  const statutsMsg = ['en_file', 'envoye', 'echec'];
  for (let i = 0; i < 24; i += 1) {
    const gabarit = gabarits[i % gabarits.length];
    const canal = canaux[i % canaux.length];
    const statut = statutsMsg[i % statutsMsg.length];
    const contenu = composerMessage(gabarit, {
      ecole: 'College Boboto',
      eleve: 'Grace Ilunga',
      date: isoRelatif(-1),
      montant: '50 USD',
      recu: numeroRecu(2026, i + 1),
      periode: '1re periode',
      cours: 'Mathematiques',
      dateLimite: isoRelatif(3),
    }, canal);
    await query(
      `INSERT INTO dbo.MessageSortant
        (EtablissementId, Destinataire, Canal, Gabarit, Contenu, Statut, Tentatives,
         DateEnvoi, ReferenceExterne, DerniereErreur)
       VALUES (?, N'+243812345678', ?, ?, ?, ?, ?,
               CASE WHEN ? = N'envoye' THEN SYSUTCDATETIME() ELSE NULL END, ?, ?)`,
      [
        etablissementId,
        canal,
        gabarit,
        contenu,
        statut,
        statut === 'echec' ? 2 : statut === 'envoye' ? 1 : 0,
        statut,
        statut === 'envoye' ? `simule-${i}` : null,
        statut === 'echec' ? 'Passerelle temporairement indisponible' : null,
      ]
    );
    counts.messagesSortants = (counts.messagesSortants || 0) + 1;
  }

  const effectifBulletin = Math.min(eleves.length, 12);
  for (let i = 0; i < effectifBulletin; i += 1) {
    const eleve = eleves[i];
    const total = 260 + (i % 50) * 2;
    const maxima = 400;
    const pct = Math.round((total / maxima) * 10000) / 100;
    await query(
      `INSERT INTO dbo.Bulletin
        (EleveId, AnneeScolaireId, PeriodeId, ClasseId, TotalPoints, MaximaPoints,
         Pourcentage, Place, EffectifClasse, Mention, Format, Publie, GenereParId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, N'epst', 1, ?)`,
      [
        eleve.id,
        anneeId,
        periodeId,
        eleve.classeId,
        total,
        maxima,
        pct,
        i + 1,
        effectifBulletin,
        mentionPour(pct).libelle,
        prefetId,
      ]
    );
    counts.bulletins = (counts.bulletins || 0) + 1;
  }
}

/**
 * Dates importantes de démonstration, placées autour d'aujourd'hui pour être
 * visibles dans l'agenda quel que soit le jour où la démo est lancée.
 */
export async function seedEvenements(etablissementId) {
  const classe = await query(
    `SELECT TOP 1 Id FROM dbo.Classe WHERE EtablissementId = ? ORDER BY Nom`,
    [etablissementId]
  );
  const auteur = await query(
    `SELECT TOP 1 Id FROM dbo.Utilisateur WHERE EtablissementId = ? AND Role = N'directeur'`,
    [etablissementId]
  );
  const classeId = classe.recordset[0]?.Id ?? null;
  const auteurId = auteur.recordset[0]?.Id ?? null;
  const evenements = [
    ['Réunion des parents', 'reunion', 2, 2, 'tous', null,
      'Rencontre parents - enseignants à 14 h dans la grande salle. Remise des bulletins du premier trimestre et échanges avec les titulaires de classe.'],
    ['Conseil de classe', 'reunion', 1, 1, 'personnel', null,
      'Délibérations du trimestre. Présence obligatoire des titulaires ; les cotes doivent être encodées la veille au plus tard.'],
    ['Congé de fin d’année', 'conge', 4, 13, 'tous', null,
      'Pas de cours pendant le congé. Reprise des cours le lundi suivant à 7 h 30, en uniforme.'],
    ['Interrogations générales', 'examen', 21, 25, 'tous', null,
      'Semaine d’interrogations dans toutes les branches. Les horaires détaillés sont affichés aux valves et communiqués par les titulaires.'],
    ['Sortie pédagogique au musée', 'evenement', 9, 9, 'classe', classeId,
      'Visite du Musée national. Départ à 8 h devant l’école ; autorisation parentale signée à remettre au titulaire.'],
    ['Dépôt des listes à la sous-division', 'administratif', -3, -3, 'personnel', null,
      'Transmission des listes d’élèves et des fiches de renseignements à la sous-division EPST.'],
    ['Journée pédagogique', 'evenement', 30, 30, 'personnel', null,
      'Formation des enseignants sur l’évaluation formative. Pas de cours pour les élèves ce jour-là.'],
  ];
  for (const [titre, categorie, debut, fin, publicCible, classe, message] of evenements) {
    await query(
      `INSERT INTO dbo.EvenementCalendrier
        (EtablissementId, Titre, Message, Categorie, DateDebut, DateFin, PublicCible, ClasseId, CreeParId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [etablissementId, titre, message, categorie, isoRelatif(debut), isoRelatif(fin), publicCible,
        publicCible === 'classe' ? classe : null, auteurId]
    );
  }
  return evenements.length;
}
