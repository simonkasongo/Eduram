import bcrypt from 'bcryptjs';
import { query, closePool, utilisePostgres } from './pool.js';
import { env } from '../config/env.js';
import { exigerCibleConfirmee } from './garde.js';
import { MODULES, ROLES, numeroRecu } from '@eduram/shared';
import {
  amorcerEcole,
  creerReseaux,
  enrichirBoboto,
  insererCours,
  insererPeriodes,
  nettoyerBase,
  seedEvenements,
} from './seedDonnees.js';

const MOT_DE_PASSE_DEMO = 'Demo123!';

const NOMS = [
  'Ilunga', 'Kalonji', 'Nzuzi', 'Mbuyi', 'Kabongo', 'Tshibangu', 'Mukendi', 'Kasongo',
  'Lukusa', 'Mwamba', 'Nsimba', 'Kayembe', 'Mbelu', 'Kabeya', 'Ngoy', 'Mutombo',
  'Kabasele', 'Mpiana', 'Nkongolo', 'Lumbu', 'Tumba', 'Makiese', 'Banza', 'Kalala',
];

const POSTNOMS = [
  'Kabila', 'Mobutu', 'Tshisekedi', 'Lumumba', 'Kasa', 'Okito', 'Mwanza', 'Kanda',
  'Bemba', 'Katanga', 'Lukombo', 'Ndaye', 'Sumbu', 'Mputu', 'Diyoka', 'Kamanda',
];

const PRENOMS_M = [
  'Patrick', 'Jonathan', 'David', 'Joseph', 'Pierre', 'Michel', 'André', 'Paul',
  'Christian', 'Dieudonné', 'Serge', 'Alain', 'Jean', 'Emmanuel', 'Cédric', 'Gauthier',
];

const PRENOMS_F = [
  'Grace', 'Béatrice', 'Sarah', 'Esther', 'Ruth', 'Chantal', 'Claire', 'Marie',
  'Thérèse', 'Divine', 'Ornella', 'Carine', 'Naomie', 'Deborah', 'Dorcas', 'Vanessa',
];

const COMMUNES_KIN = [
  'Gombe', 'Lingwala', 'Ngaliema', 'Kintambo', 'Bandalungwa', 'Kalamu', 'Lemba',
  'Matete', 'Ndjili', 'Masina', 'Kinshasa', 'Barumbu',
];

const AVENUES = [
  'Avenue du Port', 'Avenue Tombalbaye', 'Boulevard du 30 Juin', 'Avenue de la Libération',
  'Avenue Kasa-Vubu', 'Avenue Lumumba', 'Avenue Sendwe', 'Avenue de l’Université',
  'Avenue Victoire', 'Avenue Kapela', 'Avenue Flambeau', 'Avenue Huileries',
];

const PROFESSIONS = [
  'Comptable', 'Commerçant', 'Enseignant', 'Infirmier', 'Chauffeur', 'Fonctionnaire',
  'Ingénieur', 'Médecin', 'Avocat', 'Entrepreneur', 'Journaliste', 'Agriculteur',
];

const LIENS_PARENTE = ['père', 'mère', 'tuteur', 'tutrice', 'oncle', 'tante'];

const OPTIONS_SECONDAIRE = [
  { nom: 'Scientifique', cycle: 'humanites' },
  { nom: 'Littéraire', cycle: 'humanites' },
  { nom: 'Commerciale et Gestion', cycle: 'humanites' },
  { nom: 'Technique Électricité', cycle: 'technique' },
  { nom: 'Pédagogie', cycle: 'humanites' },
];

/** ~20 classes Collège Boboto - maternelle → 6e secondaire (structure RDC). */
const CLASSES_BOBOTO = [
  { niveau: '1ère maternelle', nom: '1ère maternelle A', salle: 'Mat-1', option: null },
  { niveau: '2ème maternelle', nom: '2ème maternelle A', salle: 'Mat-2', option: null },
  { niveau: '3ème maternelle', nom: '3ème maternelle A', salle: 'Mat-3', option: null },
  { niveau: '1ère primaire', nom: '1ère primaire A', salle: 'P1', option: null },
  { niveau: '2ème primaire', nom: '2ème primaire A', salle: 'P2', option: null },
  { niveau: '3ème primaire', nom: '3ème primaire A', salle: 'P3', option: null },
  { niveau: '4ème primaire', nom: '4ème primaire A', salle: 'P4', option: null },
  { niveau: '5ème primaire', nom: '5ème primaire A', salle: 'P5', option: null },
  { niveau: '6ème primaire', nom: '6ème primaire A', salle: 'P6', option: null },
  { niveau: '1ère secondaire', nom: '1ère secondaire A', salle: 'S1', option: null },
  { niveau: '2ème secondaire', nom: '2ème secondaire A', salle: 'S2', option: null },
  { niveau: '3ème secondaire', nom: '3ème secondaire A', salle: 'S3', option: null },
  { niveau: '4ème secondaire', nom: '4ème Scientifique A', salle: 'Sc4', option: 'Scientifique' },
  { niveau: '5ème secondaire', nom: '5ème Scientifique A', salle: 'Sc5', option: 'Scientifique' },
  { niveau: '6ème secondaire', nom: '6ème Scientifique A', salle: 'Sc6', option: 'Scientifique' },
  { niveau: '4ème secondaire', nom: '4ème Littéraire A', salle: 'Lit4', option: 'Littéraire' },
  { niveau: '5ème secondaire', nom: '5ème Commerciale A', salle: 'CG5', option: 'Commerciale et Gestion' },
  { niveau: '6ème secondaire', nom: '6ème Commerciale A', salle: 'CG6', option: 'Commerciale et Gestion' },
  { niveau: '4ème secondaire', nom: '4ème Technique Électricité A', salle: 'El4', option: 'Technique Électricité' },
  { niveau: '5ème secondaire', nom: '5ème Pédagogie A', salle: 'Ped5', option: 'Pédagogie' },
];

/* Professeurs du secondaire, par matières enseignées. L'ordre des dix premiers
   fixe les comptes de démonstration (prof1 = mathématiques, etc.). */
const ENSEIGNANTS_BOBOTO = [
  { nom: 'Mwamba', postnom: 'Kanda', prenom: 'Chantal', specialite: 'Mathématiques', codes: ['MATH'] },
  { nom: 'Kabeya', postnom: 'Ndaye', prenom: 'Michel', specialite: 'Français', codes: ['FR'] },
  { nom: 'Ngoy', postnom: 'Mwanza', prenom: 'Patrick', specialite: 'Anglais', codes: ['ANGL'] },
  { nom: 'Mutombo', postnom: 'Okito', prenom: 'Sarah', specialite: 'Sciences', codes: ['SVT'] },
  { nom: 'Kalala', postnom: 'Sumbu', prenom: 'Joseph', specialite: 'Physique', codes: ['PHYS'] },
  { nom: 'Banza', postnom: 'Mputu', prenom: 'Esther', specialite: 'Chimie', codes: ['CHIM'] },
  { nom: 'Mpiana', postnom: 'Diyoka', prenom: 'André', specialite: 'Histoire', codes: ['HIST'] },
  { nom: 'Lumbu', postnom: 'Kamanda', prenom: 'Claire', specialite: 'Informatique', codes: ['INFO'] },
  { nom: 'Tumba', postnom: 'Lukombo', prenom: 'David', specialite: 'Électricité', codes: ['ELEC', 'MECA', 'TECH'] },
  { nom: 'Makiese', postnom: 'Bemba', prenom: 'Ruth', specialite: 'Économie et comptabilité', codes: ['ECO', 'COMPTA'] },
  { nom: 'Kisimba', postnom: 'Mukendi', prenom: 'Albert', specialite: 'Mathématiques', codes: ['MATH'] },
  { nom: 'Mbuyi', postnom: 'Tshala', prenom: 'Odette', specialite: 'Français', codes: ['FR'] },
  { nom: 'Ngalula', postnom: 'Kasongo', prenom: 'Grâce', specialite: 'Anglais', codes: ['ANGL'] },
  { nom: 'Lokwa', postnom: 'Bofale', prenom: 'Pierre', specialite: 'Philosophie et latin', codes: ['PHILO', 'LAT'] },
  { nom: 'Nkulu', postnom: 'Kitenge', prenom: 'Jacques', specialite: 'Éducation physique', codes: ['EPS'] },
  { nom: 'Masudi', postnom: 'Amisi', prenom: 'Fatuma', specialite: 'Géographie et éducation civique', codes: ['GEO', 'EDUC'] },
  { nom: 'Kapinga', postnom: 'Mulumba', prenom: 'Rose', specialite: 'Lingala et religion', codes: ['LINGALA', 'REL'] },
  { nom: 'Mulamba', postnom: 'Kabongo', prenom: 'Félix', specialite: 'Mathématiques', codes: ['MATH'] },
  { nom: 'Bokele', postnom: 'Mondo', prenom: 'Sylvie', specialite: 'Français', codes: ['FR'] },
];

/* En maternelle et au primaire, chaque classe a son instituteur titulaire,
   qui y donne tous les cours. */
const INSTITUTEURS_BOBOTO = [
  { nom: 'Mukeba', postnom: 'Nzeza', prenom: 'Béatrice' },
  { nom: 'Kalonji', postnom: 'Mbaya', prenom: 'Henriette' },
  { nom: 'Bompeti', postnom: 'Lisasi', prenom: 'Agnès' },
  { nom: 'Kazadi', postnom: 'Lunda', prenom: 'Emmanuel' },
  { nom: 'Mavungu', postnom: 'Tsasa', prenom: 'Jeanne' },
  { nom: 'Lusamba', postnom: 'Kapend', prenom: 'Gilbert' },
  { nom: 'Ekofo', postnom: 'Botuli', prenom: 'Martine' },
  { nom: 'Ndombe', postnom: 'Matondo', prenom: 'Alphonse' },
  { nom: 'Kabamba', postnom: 'Ilunga', prenom: 'Pauline' },
];

/** Créneaux hebdomadaires d'une classe (5 jours × 5 périodes). */
const CRENEAUX_PAR_SEMAINE = 25;

/** Répartit les 25 périodes de la semaine selon le poids de chaque cours. */
function repartirPeriodes(poids) {
  const total = poids.reduce((a, b) => a + b, 0);
  const exact = poids.map((p) => (p * CRENEAUX_PAR_SEMAINE) / total);
  const parts = exact.map(Math.floor);
  let reste = CRENEAUX_PAR_SEMAINE - parts.reduce((a, b) => a + b, 0);
  const ordre = exact.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of ordre) {
    if (reste <= 0) break;
    parts[i] += 1;
    reste -= 1;
  }
  return parts;
}

const STAFF_BOBOTO = [
  { role: ROLES.PREFET_ETUDES, email: 'prefet.boboto@eduram.cd', nom: 'Nsimba', postnom: 'Okito', prenom: 'Paul', tel: '+243 810 100 010' },
  { role: ROLES.DIRECTEUR, email: 'directeur.boboto@eduram.cd', nom: 'Lukusa', postnom: 'Kabila', prenom: 'Aimé', tel: '+243 810 100 001' },
  { role: ROLES.SECRETAIRE, email: 'secretaire.boboto@eduram.cd', nom: 'Mbelu', postnom: 'Kasa', prenom: 'Claire', tel: '+243 810 100 002' },
  { role: ROLES.ECONOME, email: 'econome.boboto@eduram.cd', nom: 'Kayembe', postnom: 'Mwanza', prenom: 'André', tel: '+243 810 100 003' },
  { role: ROLES.DIRECTEUR_DISCIPLINE, email: 'discipline.boboto@eduram.cd', nom: 'Kasongo', postnom: 'Ndaye', prenom: 'Jean', tel: '+243 810 100 004' },
  { role: ROLES.SECRETAIRE, email: 'secretaire2.boboto@eduram.cd', nom: 'Nzuzi', postnom: 'Sumbu', prenom: 'Marie', tel: '+243 810 100 005' },
  { role: ROLES.ECONOME, email: 'caisse.boboto@eduram.cd', nom: 'Ilunga', postnom: 'Mputu', prenom: 'Thérèse', tel: '+243 810 100 006' },
  { role: ROLES.PREFET_ETUDES, email: 'adjoint.boboto@eduram.cd', nom: 'Kabongo', postnom: 'Diyoka', prenom: 'Serge', tel: '+243 810 100 007' },
  { role: ROLES.DIRECTEUR_DISCIPLINE, email: 'censeur.boboto@eduram.cd', nom: 'Tshibangu', postnom: 'Kamanda', prenom: 'Dieudonné', tel: '+243 810 100 008' },
];

const ECOLES_LEGERES = [
  {
    key: 'malula',
    nom: 'Complexe Scolaire Malula',
    sigle: 'MALULA',
    type: 'complexe_scolaire',
    statutLegal: 'conventionne_protestant',
    numeroMinistere: 'SE/KIN/LIN/2015/0118',
    commune: 'Lingwala',
    adresse: 'Avenue Malula, Kinshasa',
    couleur: '#1a7a4c',
    classes: [
      { niveau: '5ème primaire', nom: '5ème Primaire A', salle: 'M1' },
      { niveau: '6ème primaire', nom: '6ème Primaire B', salle: 'M2' },
    ],
  },
  {
    key: 'straphael',
    nom: 'Institut Saint-Raphaël',
    sigle: 'ST-RAPHAEL',
    type: 'institut',
    statutLegal: 'conventionne_catholique',
    numeroMinistere: 'SE/KIN/NGA/2012/0077',
    commune: 'Ngaliema',
    adresse: 'Avenue de la Libération, Kinshasa',
    couleur: '#8b1a1a',
    classes: [
      { niveau: '1ère secondaire', nom: '1ère Secondaire A', salle: 'R1' },
      { niveau: '2ème secondaire', nom: '2ème Secondaire B', salle: 'R2' },
    ],
  },
];

function pick(arr, i) {
  return arr[i % arr.length];
}

function slug(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function adresseKin(i) {
  return `${12 + (i % 80)} ${pick(AVENUES, i)}, ${pick(COMMUNES_KIN, i)}, Kinshasa`;
}

function dateNaissancePourNiveau(niveau, i) {
  const base = {
    maternelle: 2021,
    primaire: 2015,
    secondaire: 2010,
  };
  let y = base.primaire;
  if (/maternelle/i.test(niveau)) y = base.maternelle;
  else if (/secondaire/i.test(niveau)) y = base.secondaire;
  const year = y - (i % 3);
  const month = String(1 + (i % 12)).padStart(2, '0');
  const day = String(1 + (i % 28)).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function insertUser({
  etablissementId,
  role,
  email,
  hash,
  nom,
  postnom = null,
  prenom,
  telephone = null,
}) {
  const result = await query(
    `INSERT INTO dbo.Utilisateur
      (EtablissementId, Role, Email, MotDePasseHash, Nom, Postnom, Prenom, Telephone)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [etablissementId, role, email, hash, nom, postnom, prenom, telephone]
  );
  return result.recordset[0].Id;
}

async function insertEtablissement(data) {
  const result = await query(
    `INSERT INTO dbo.Etablissement
      (ReseauScolaireId, Nom, Sigle, Type, StatutLegal, NumeroMinistere, Province, Ville, Commune, Adresse,
       Telephone, Email, CouleurMarque, PlanAbonnement, Statut)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, N'Kinshasa', N'Kinshasa', ?, ?, ?, ?, ?, N'essai', N'actif')`,
    [
      data.reseauScolaireId || null,
      data.nom,
      data.sigle,
      data.type,
      data.statutLegal,
      data.numeroMinistere,
      data.commune,
      data.adresse,
      data.telephone,
      data.email,
      data.couleur || '#0b5fff',
    ]
  );
  return result.recordset[0].Id;
}

async function insertAnneeEtPeriode(etablissementId) {
  const anneeRes = await query(
    `INSERT INTO dbo.AnneeScolaire (EtablissementId, Libelle, DateDebut, DateFin, Statut)
     OUTPUT INSERTED.Id VALUES (?, N'2025-2026', '2025-09-01', '2026-07-15', N'en_cours')`,
    [etablissementId]
  );
  const anneeId = anneeRes.recordset[0].Id;
  const periodes = await insererPeriodes(anneeId);
  return { anneeId, periodeId: periodes[0], periodeIds: periodes };
}

function statutFacture(i) {
  const r = i % 3;
  if (r === 0) return { paye: true, partiel: false, statut: 'solde' };
  if (r === 1) return { paye: false, partiel: true, statut: 'partiel' };
  return { paye: false, partiel: false, statut: 'impaye' };
}

async function creerFacturesEleve({
  etablissementId,
  eleveId,
  anneeId,
  fraisInscId,
  fraisMinId,
  montantInsc,
  montantMin,
  index,
}) {
  const stInsc = statutFacture(index);
  const stMin = statutFacture(index + 1);

  const inscPaye = stInsc.paye ? montantInsc : stInsc.partiel ? Math.round(montantInsc * 0.5) : 0;
  const minPaye = stMin.paye ? montantMin : stMin.partiel ? Math.round(montantMin * 0.4) : 0;

  const factInsc = await query(
    `INSERT INTO dbo.Facture
      (EleveId, FraisScolaireId, AnneeScolaireId, MontantDu, MontantPaye, Solde, Devise, Statut, DateEcheance)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, N'USD', ?, '2025-09-05')`,
    [eleveId, fraisInscId, anneeId, montantInsc, inscPaye, montantInsc - inscPaye, stInsc.statut]
  );
  const factMin = await query(
    `INSERT INTO dbo.Facture
      (EleveId, FraisScolaireId, AnneeScolaireId, MontantDu, MontantPaye, Solde, Devise, Statut, DateEcheance)
     OUTPUT INSERTED.Id
     VALUES (?, ?, ?, ?, ?, ?, N'USD', ?, '2026-06-30')`,
    [eleveId, fraisMinId, anneeId, montantMin, minPaye, montantMin - minPaye, stMin.statut]
  );

  let paiements = 0;
  const methodes = ['mobile_money', 'especes', 'virement'];
  const operateurs = ['Airtel Money', 'Orange Money', 'M-Pesa', null];

  if (inscPaye > 0) {
    const enCdf = index % 4 === 0;
    await query(
      `INSERT INTO dbo.Paiement
        (EtablissementId, FactureId, Montant, Devise, TauxApplique, MontantEquivalent, Methode,
         Operateur, Reference, RecuNumero, Statut, DatePaiement)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, N'confirme', '2025-09-03')`,
      [
        etablissementId,
        factInsc.recordset[0].Id,
        enCdf ? inscPaye * 2800 : inscPaye,
        enCdf ? 'CDF' : 'USD',
        enCdf ? 2800 : null,
        enCdf ? inscPaye : null,
        pick(methodes, index),
        pick(operateurs, index),
        `PAY-INS-${eleveId}-${index}`,
        numeroRecu(2025, eleveId * 2 + 1),
      ]
    );
    paiements += 1;
  }
  if (minPaye > 0) {
    await query(
      `INSERT INTO dbo.Paiement
        (EtablissementId, FactureId, Montant, Devise, Methode, Operateur, Reference, RecuNumero,
         Statut, DatePaiement)
       VALUES (?, ?, ?, N'USD', ?, ?, ?, ?, N'confirme', '2025-10-15')`,
      [
        etablissementId,
        factMin.recordset[0].Id,
        minPaye,
        pick(methodes, index + 1),
        pick(operateurs, index + 1),
        `PAY-MIN-${eleveId}-${index}`,
        numeroRecu(2025, eleveId * 2 + 2),
      ]
    );
    paiements += 1;
  }
  return { factures: 2, paiements };
}

async function seedBoboto(hash, counts, reseauId) {
  console.log('→ Collège Boboto (données riches)');

  console.log('  …établissement');
  const etablissementId = await insertEtablissement({
    reseauScolaireId: reseauId,
    nom: 'Collège Boboto',
    sigle: 'BOBOTO',
    type: 'college',
    statutLegal: 'conventionne_catholique',
    numeroMinistere: 'SE/KIN/GO/2018/0042',
    commune: 'Gombe',
    adresse: 'Avenue du Port, Gombe, Kinshasa',
    telephone: '+243 81 500 2042',
    email: 'contact.boboto@eduram.cd',
    couleur: '#0a3a6b',
  });
  counts.etablissements += 1;

  console.log('  …année et périodes');
  const { anneeId, periodeId } = await insertAnneeEtPeriode(etablissementId);

  console.log('  …sections');
  const sectionIds = {};
  for (const opt of OPTIONS_SECONDAIRE) {
    const res = await query(
      `INSERT INTO dbo.SectionOption (EtablissementId, Nom, Cycle)
       OUTPUT INSERTED.Id VALUES (?, ?, ?)`,
      [etablissementId, opt.nom, opt.cycle]
    );
    sectionIds[opt.nom] = res.recordset[0].Id;
    counts.sections += 1;
  }

  console.log('  …cours');
  const coursIds = await insererCours(etablissementId);
  counts.cours += Object.keys(coursIds).length;

  console.log('  …personnel');
  const staffIds = {};
  for (const s of STAFF_BOBOTO) {
    const id = await insertUser({
      etablissementId,
      role: s.role,
      email: s.email,
      hash,
      nom: s.nom,
      postnom: s.postnom,
      prenom: s.prenom,
      telephone: s.tel,
    });
    staffIds[s.email] = id;
    counts.utilisateurs += 1;
    counts.staff += 1;
  }

  console.log('  …enseignants');
  const enseignantIds = [];
  const fiches = [
    ...ENSEIGNANTS_BOBOTO.map((e) => ({ ...e, instituteur: false })),
    ...INSTITUTEURS_BOBOTO.map((e, i) => ({
      ...e,
      codes: [],
      specialite: i < 3 ? 'Éducation maternelle' : 'Enseignement primaire',
      instituteur: true,
    })),
  ];
  for (let i = 0; i < fiches.length; i += 1) {
    const e = fiches[i];
    const id = await insertUser({
      etablissementId,
      role: ROLES.ENSEIGNANT,
      email: `prof${i + 1}.boboto@eduram.cd`,
      hash,
      nom: e.nom,
      postnom: e.postnom,
      prenom: e.prenom,
      telephone: `+243 820 200 ${String(10 + i).padStart(3, '0')}`,
    });
    await query(
      `INSERT INTO dbo.ProfilEnseignant (UtilisateurId, EtablissementId, Matricule, Diplome, Specialite, DateEmbauche, StatutEmploi)
       VALUES (?, ?, ?, ?, ?, ?, N'actif')`,
      [
        id,
        etablissementId,
        `ENS-BOBOTO-${String(i + 1).padStart(3, '0')}`,
        e.instituteur ? 'Diplôme d’État (section pédagogique)' : 'Licence',
        e.specialite,
        `201${i % 8}-09-01`,
      ]
    );
    enseignantIds.push({ id, codes: e.codes, instituteur: e.instituteur });
    counts.utilisateurs += 1;
    counts.enseignants += 1;
  }
  const professeurs = enseignantIds.filter((e) => !e.instituteur);
  const instituteurs = enseignantIds.filter((e) => e.instituteur);
  const estPremierCycle = (niveau) => /maternelle|primaire/i.test(niveau);

  console.log('  …classes');
  const classes = [];
  let rangInstituteur = 0;
  let rangProfesseur = 0;
  for (let c = 0; c < CLASSES_BOBOTO.length; c += 1) {
    const def = CLASSES_BOBOTO[c];
    const titulaireId = estPremierCycle(def.niveau)
      ? instituteurs[rangInstituteur++ % instituteurs.length].id
      : professeurs[rangProfesseur++ % professeurs.length].id;
    const sectionOptionId = def.option ? sectionIds[def.option] : null;
    const res = await query(
      `INSERT INTO dbo.Classe
        (EtablissementId, AnneeScolaireId, SectionOptionId, Niveau, Nom, TitulaireId, CapaciteMax, Salle)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, ?, ?, 40, ?)`,
      [etablissementId, anneeId, sectionOptionId, def.niveau, def.nom, titulaireId, def.salle]
    );
    classes.push({
      id: res.recordset[0].Id,
      ...def,
      titulaireId,
    });
    counts.classes += 1;
  }

  /* Les données de démonstration (élève et parent de démo, notes, devoirs)
     se concentrent sur les premières classes : on commence par le secondaire,
     où l'élève de démo suit notamment les mathématiques de prof1. */
  classes.sort((a, b) => Number(estPremierCycle(a.niveau)) - Number(estPremierCycle(b.niveau)));

  console.log('  …attributions');
  const attributionsParClasse = new Map();
  const chargeParEnseignant = new Map();
  for (let c = 0; c < classes.length; c += 1) {
    const classe = classes[c];
    let codes;
    if (/maternelle/i.test(classe.niveau)) {
      codes = ['FR', 'MATH', 'ART', 'MUS', 'EPS'];
    } else if (/primaire/i.test(classe.niveau)) {
      codes = ['MATH', 'FR', 'ANGL', 'SVT', 'HIST', 'GEO', 'EPS', 'EDUC'];
    } else if (classe.option === 'Scientifique') {
      codes = ['MATH', 'PHYS', 'CHIM', 'SVT', 'FR', 'ANGL', 'INFO', 'PHILO'];
    } else if (classe.option === 'Littéraire') {
      codes = ['FR', 'ANGL', 'HIST', 'GEO', 'LAT', 'PHILO', 'LINGALA', 'EDUC'];
    } else if (classe.option === 'Commerciale et Gestion') {
      codes = ['ECO', 'COMPTA', 'MATH', 'FR', 'ANGL', 'INFO', 'EDUC'];
    } else if (classe.option === 'Technique Électricité') {
      codes = ['ELEC', 'MECA', 'TECH', 'MATH', 'PHYS', 'FR', 'INFO'];
    } else if (classe.option === 'Pédagogie') {
      codes = ['FR', 'MATH', 'EDUC', 'HIST', 'ANGL', 'EPS', 'REL'];
    } else {
      codes = ['MATH', 'FR', 'ANGL', 'SVT', 'HIST', 'GEO', 'INFO', 'EPS'];
    }

    const attrs = [];
    codes = codes.filter((code) => coursIds[code]);
    const coefDe = (code) =>
      code === 'MATH' || code === 'FR' ? 4 : code === 'PHYS' || code === 'CHIM' ? 3 : 2;
    const periodes = repartirPeriodes(codes.map(coefDe));
    for (let k = 0; k < codes.length; k += 1) {
      const code = codes[k];
      const coursId = coursIds[code];
      /* Premier cycle : l'instituteur titulaire donne tout. Secondaire : le
         professeur de la matière le moins chargé. */
      let ens;
      if (estPremierCycle(classe.niveau)) {
        ens = enseignantIds.find((x) => x.id === classe.titulaireId);
      } else {
        const candidats = professeurs.filter((x) => x.codes.includes(code));
        ens = (candidats.length ? candidats : professeurs).reduce((a, b) =>
          (chargeParEnseignant.get(b.id) || 0) < (chargeParEnseignant.get(a.id) || 0) ? b : a
        );
      }
      chargeParEnseignant.set(ens.id, (chargeParEnseignant.get(ens.id) || 0) + periodes[k]);
      const coef = coefDe(code);
      const vol = periodes[k];
      const res = await query(
        `INSERT INTO dbo.AttributionCours
          (EnseignantId, CoursId, ClasseId, AnneeScolaireId, Coefficient, VolumeHoraireHebdo)
         OUTPUT INSERTED.Id
         VALUES (?, ?, ?, ?, ?, ?)`,
        [ens.id, coursId, classe.id, anneeId, coef, vol]
      );
      attrs.push({ id: res.recordset[0].Id, enseignantId: ens.id, code, periodes: vol });
      counts.attributions += 1;
    }
    attributionsParClasse.set(classe.id, attrs);
  }

  console.log('  …frais');
  const montantInsc = 50;
  const montantMin = 200;
  const fraisInscId = (
    await query(
      `INSERT INTO dbo.FraisScolaire
        (EtablissementId, AnneeScolaireId, Libelle, Montant, Devise, Echeance)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, N'USD', CONVERT(date, ?, 23))`,
      [etablissementId, anneeId, 'Frais d\'inscription', montantInsc, '2025-09-05']
    )
  ).recordset[0].Id;
  const fraisMinId = (
    await query(
      `INSERT INTO dbo.FraisScolaire
        (EtablissementId, AnneeScolaireId, Libelle, Montant, Devise, Echeance)
       OUTPUT INSERTED.Id
       VALUES (?, ?, ?, ?, N'USD', CONVERT(date, ?, 23))`,
      [etablissementId, anneeId, 'Minerval (année complète)', montantMin, '2026-06-30']
    )
  ).recordset[0].Id;
  counts.frais += 2;

  const eleves = [];
  const NB_ELEVES = 100;
  const perClasse = Math.ceil(NB_ELEVES / classes.length);

  let eleveIndex = 0;
  for (let c = 0; c < classes.length && eleveIndex < NB_ELEVES; c += 1) {
    const classe = classes[c];
    const n = Math.min(perClasse, NB_ELEVES - eleveIndex);
    for (let e = 0; e < n; e += 1) {
      const i = eleveIndex;
      const sexe = i % 2 === 0 ? 'M' : 'F';
      const prenom = sexe === 'M' ? pick(PRENOMS_M, i) : pick(PRENOMS_F, i);
      const nom = pick(NOMS, i + 3);
      const postnom = pick(POSTNOMS, i + 7);
      const email =
        i === 0
          ? 'eleve.boboto@eduram.cd'
          : `${slug(prenom)}.${slug(nom)}.${i}.boboto@eduram.cd`;

      const tuteurNom = pick(NOMS, i + 11);
      const tuteurPostnom = pick(POSTNOMS, i + 5);
      const tuteurPrenom = i % 3 === 0 ? pick(PRENOMS_F, i + 2) : pick(PRENOMS_M, i + 4);
      const tuteurLien = pick(LIENS_PARENTE, i);
      const tuteurTel = `+243 970 ${String(100000 + i).slice(-6)}`;
      const tuteurEmail = `parent${i + 1}.boboto@eduram.cd`;
      const tuteurProfession = pick(PROFESSIONS, i);
      const tuteurAdresse = adresseKin(i + 20);
      const adresse = adresseKin(i);
      const optionScolaire = classe.option || null;

      const eleveId = await insertUser({
        etablissementId,
        role: ROLES.ELEVE,
        email,
        hash,
        nom,
        postnom,
        prenom,
        telephone: `+243 990 ${String(200000 + i).slice(-6)}`,
      });

      await query(
        `INSERT INTO dbo.ProfilEleve
          (UtilisateurId, EtablissementId, Matricule, DateNaissance, LieuNaissance, Sexe, Adresse,
           OptionScolaire, ClasseActuelleId, StatutScolaire,
           TuteurNom, TuteurPostnom, TuteurPrenom, TuteurTelephone, TuteurEmail,
           TuteurProfession, TuteurAdresse, TuteurLienParente)
         VALUES (?, ?, ?, ?, N'Kinshasa', ?, ?, ?, ?, N'actif',
                 ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          eleveId,
          etablissementId,
          `ELV-BOBOTO-${String(i + 1).padStart(3, '0')}`,
          dateNaissancePourNiveau(classe.niveau, i),
          sexe,
          adresse,
          optionScolaire,
          classe.id,
          tuteurNom,
          tuteurPostnom,
          tuteurPrenom,
          tuteurTel,
          tuteurEmail,
          tuteurProfession,
          tuteurAdresse,
          tuteurLien,
        ]
      );

      await query(
        `INSERT INTO dbo.Inscription (EleveId, ClasseId, AnneeScolaireId, DateInscription, Statut, FraisTotalDus)
         VALUES (?, ?, ?, '2025-09-02', N'inscrit', ?)`,
        [eleveId, classe.id, anneeId, montantInsc + montantMin]
      );

      const fin = await creerFacturesEleve({
        etablissementId,
        eleveId,
        anneeId,
        fraisInscId,
        fraisMinId,
        montantInsc,
        montantMin,
        index: i,
      });
      counts.factures += fin.factures;
      counts.paiements += fin.paiements;

      eleves.push({
        id: eleveId,
        classeId: classe.id,
        tuteur: {
          nom: tuteurNom,
          postnom: tuteurPostnom,
          prenom: tuteurPrenom,
          telephone: tuteurTel,
          email: tuteurEmail,
          profession: tuteurProfession,
          adresse: tuteurAdresse,
          lien: tuteurLien,
        },
      });
      counts.utilisateurs += 1;
      counts.eleves += 1;
      eleveIndex += 1;
    }
  }

  /** Parents pour ~40 % des élèves. */
  const nbParentsCibles = Math.round(eleves.length * 0.4);
  for (let p = 0; p < nbParentsCibles; p += 1) {
    const eleve = eleves[p];
    const t = eleve.tuteur;
    const parentId = await insertUser({
      etablissementId,
      role: ROLES.PARENT,
      email: p === 0 ? 'parent.boboto@eduram.cd' : t.email,
      hash,
      nom: t.nom,
      postnom: t.postnom,
      prenom: t.prenom,
      telephone: t.telephone,
    });
    await query(
      `INSERT INTO dbo.ProfilParent (UtilisateurId, Profession, Adresse, CanalPrefere)
       VALUES (?, ?, ?, ?)`,
      [parentId, t.profession, t.adresse, p % 2 === 0 ? 'whatsapp' : 'email']
    );
    await query(`INSERT INTO dbo.ParentEleve (ParentId, EleveId, LienParente) VALUES (?, ?, ?)`, [
      parentId,
      eleve.id,
      t.lien,
    ]);
    counts.utilisateurs += 1;
    counts.parents += 1;
    counts.liensParent += 1;
  }

  /** Évaluations publiées pour 55 élèves × 3 notes. */
  const typesEval = [
    { type: 'interrogation', intitule: 'Interrogation n°1', max: 20, date: '2025-09-22' },
    { type: 'devoir', intitule: 'Devoir de période', max: 40, date: '2025-10-10' },
    { type: 'examen', intitule: 'Examen 1ère période', max: 60, date: '2025-11-05' },
  ];
  const elevesNotes = eleves.slice(0, 55);
  for (let i = 0; i < elevesNotes.length; i += 1) {
    const eleve = elevesNotes[i];
    const attrs = attributionsParClasse.get(eleve.classeId) || [];
    if (!attrs.length) continue;
    for (let n = 0; n < typesEval.length; n += 1) {
      const attr = attrs[n % attrs.length];
      const ev = typesEval[n];
      const points = Math.max(8, Math.min(ev.max, Math.round(ev.max * (0.45 + ((i + n) % 10) / 20))));
      await query(
        `INSERT INTO dbo.Evaluation
          (EleveId, AttributionCoursId, PeriodeId, Type, Intitule, PointsObtenus, PointsMax,
           DateEvaluation, Publie, SaisiParId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [eleve.id, attr.id, periodeId, ev.type, ev.intitule, points, ev.max, ev.date, attr.enseignantId]
      );
      counts.evaluations += 1;
    }
  }

  await query(
    `INSERT INTO dbo.AbonnementPlateforme
      (EtablissementId, [Plan], PrixParEleve, NombreElevesFactures, DateDebut, DateRenouvellement, Statut)
     VALUES (?, N'essai', 30, ?, '2025-09-01', '2026-09-01', N'actif')`,
    [etablissementId, eleves.length]
  );
  counts.abonnements += 1;

  const directeurId = staffIds['directeur.boboto@eduram.cd'];
  await query(
    `INSERT INTO dbo.Annonce (EtablissementId, AuteurId, Titre, Contenu, RolesCibles, Epinglee, DatePublication)
     VALUES (?, ?, N'Réunion de parents',
             N'Réunion prévue le samedi 8 novembre à 9h dans la salle polyvalente du Collège Boboto.',
             N'parent,enseignant,directeur', 1, '2025-10-25')`,
    [etablissementId, directeurId]
  );
  await query(
    `INSERT INTO dbo.Annonce (EtablissementId, AuteurId, Titre, Contenu, RolesCibles, Epinglee, DatePublication)
     VALUES (?, ?, N'Début des examens de 1ère période',
             N'Les examens de la 1ère période se déroulent du 3 au 7 novembre 2025.',
             N'eleve,enseignant,parent', 0, '2025-10-28')`,
    [etablissementId, staffIds['prefet.boboto@eduram.cd']]
  );
  counts.annonces += 2;

  await amorcerEcole(etablissementId, { activerReinscription: true });
  await enrichirBoboto({
    etablissementId,
    anneeId,
    periodeId,
    classes,
    attributionsParClasse,
    eleves,
    enseignantIds,
    staffIds,
    counts,
  });

  return { etablissementId, anneeId, periodeId };
}

async function seedEcoleLegere(ecole, hash, counts, reseauId) {
  console.log(`→ ${ecole.nom} (léger)`);

  const prefixTel = ecole.key === 'malula' ? '301' : '302';
  const etablissementId = await insertEtablissement({
    reseauScolaireId: reseauId,
    nom: ecole.nom,
    sigle: ecole.sigle,
    type: ecole.type,
    statutLegal: ecole.statutLegal,
    numeroMinistere: ecole.numeroMinistere,
    commune: ecole.commune,
    adresse: ecole.adresse,
    telephone: `+243 81 ${prefixTel} 0000`,
    email: `${ecole.key}@eduram.cd`,
    couleur: ecole.couleur,
  });
  counts.etablissements += 1;

  const { anneeId, periodeId } = await insertAnneeEtPeriode(etablissementId);

  const prefetId = await insertUser({
    etablissementId,
    role: ROLES.PREFET_ETUDES,
    email: `prefet.${ecole.key}@eduram.cd`,
    hash,
    nom: 'Nsimba',
    postnom: 'Paul',
    prenom: 'Préfet',
    telephone: `+243 810 ${prefixTel} 001`,
  });
  counts.utilisateurs += 1;
  counts.staff += 1;

  await insertUser({
    etablissementId,
    role: ROLES.DIRECTEUR,
    email: `directeur.${ecole.key}@eduram.cd`,
    hash,
    nom: 'Lukusa',
    postnom: 'Aimé',
    prenom: 'Directeur',
    telephone: `+243 810 ${prefixTel} 002`,
  });
  counts.utilisateurs += 1;
  counts.staff += 1;

  const ensId = await insertUser({
    etablissementId,
    role: ROLES.ENSEIGNANT,
    email: `prof1.${ecole.key}@eduram.cd`,
    hash,
    nom: 'Mwamba',
    postnom: 'Chantal',
    prenom: 'Prof',
    telephone: `+243 810 ${prefixTel} 003`,
  });
  await query(
    `INSERT INTO dbo.ProfilEnseignant (UtilisateurId, EtablissementId, Matricule, Diplome, Specialite, DateEmbauche, StatutEmploi)
     VALUES (?, ?, ?, N'Licence', N'Mathématiques', '2019-09-01', N'actif')`,
    [ensId, etablissementId, `ENS-${ecole.sigle}-001`]
  );
  counts.utilisateurs += 1;
  counts.enseignants += 1;

  const coursRes = await query(
    `INSERT INTO dbo.Cours (EtablissementId, Nom, Code, Categorie, MaximaPeriode, OrdreBulletin)
     OUTPUT INSERTED.Id VALUES (?, N'Mathématiques', N'MATH', N'principale', 40, 0)`,
    [etablissementId]
  );
  const coursMathId = coursRes.recordset[0].Id;
  counts.cours += 1;

  for (let c = 0; c < ecole.classes.length; c += 1) {
    const def = ecole.classes[c];
    const classeId = (
      await query(
        `INSERT INTO dbo.Classe
          (EtablissementId, AnneeScolaireId, Niveau, Nom, TitulaireId, CapaciteMax, Salle)
         OUTPUT INSERTED.Id VALUES (?, ?, ?, ?, ?, 40, ?)`,
        [etablissementId, anneeId, def.niveau, def.nom, ensId, def.salle]
      )
    ).recordset[0].Id;
    counts.classes += 1;

    const attrId = (
      await query(
        `INSERT INTO dbo.AttributionCours
          (EnseignantId, CoursId, ClasseId, AnneeScolaireId, Coefficient, VolumeHoraireHebdo)
         OUTPUT INSERTED.Id VALUES (?, ?, ?, ?, 4, 5)`,
        [ensId, coursMathId, classeId, anneeId]
      )
    ).recordset[0].Id;
    counts.attributions += 1;

    for (let e = 0; e < 3; e += 1) {
      const i = c * 3 + e;
      const sexe = i % 2 === 0 ? 'M' : 'F';
      const prenom = sexe === 'M' ? pick(PRENOMS_M, i + 2) : pick(PRENOMS_F, i + 2);
      const nom = pick(NOMS, i + 5);
      const postnom = pick(POSTNOMS, i + 1);
      const email =
        c === 0 && e === 0
          ? `eleve.${ecole.key}@eduram.cd`
          : `${slug(prenom)}.${slug(nom)}.${i}.${ecole.key}@eduram.cd`;

      const eleveId = await insertUser({
        etablissementId,
        role: ROLES.ELEVE,
        email,
        hash,
        nom,
        postnom,
        prenom,
      });
      await query(
        `INSERT INTO dbo.ProfilEleve
          (UtilisateurId, EtablissementId, Matricule, DateNaissance, LieuNaissance, Sexe, Adresse,
           ClasseActuelleId, StatutScolaire, TuteurNom, TuteurPrenom, TuteurTelephone, TuteurLienParente)
         VALUES (?, ?, ?, '2012-05-10', N'Kinshasa', ?, ?, ?, N'actif', N'Kasongo', N'David', N'+243 810 200 001', N'père')`,
        [eleveId, etablissementId, `ELV-${ecole.sigle}-${String(i + 1).padStart(3, '0')}`, sexe, adresseKin(i), classeId]
      );
      await query(
        `INSERT INTO dbo.Inscription (EleveId, ClasseId, AnneeScolaireId, DateInscription, Statut, FraisTotalDus)
         VALUES (?, ?, ?, '2025-09-02', N'inscrit', 250)`,
        [eleveId, classeId, anneeId]
      );
      await query(
        `INSERT INTO dbo.Evaluation
          (EleveId, AttributionCoursId, PeriodeId, Type, Intitule, PointsObtenus, PointsMax,
           DateEvaluation, Publie, SaisiParId)
         VALUES (?, ?, ?, N'interrogation', N'Interrogation n°1', ?, 20, '2025-09-22', 1, ?)`,
        [eleveId, attrId, periodeId, 10 + (i % 8), ensId]
      );
      counts.utilisateurs += 1;
      counts.eleves += 1;
      counts.evaluations += 1;
    }
  }

  await query(
    `INSERT INTO dbo.Annonce (EtablissementId, AuteurId, Titre, Contenu, RolesCibles, Epinglee, DatePublication)
     VALUES (?, ?, N'Bienvenue', N'Année scolaire 2025-2026 - bienvenue à tous.',
             N'parent,enseignant,eleve', 0, '2025-09-01')`,
    [etablissementId, prefetId]
  );
  counts.annonces += 1;

  await amorcerEcole(etablissementId, {
    modulesInactifs: [MODULES.DISCIPLINE, MODULES.RESSOURCES],
  });
}

async function seed() {
  const hash = await bcrypt.hash(MOT_DE_PASSE_DEMO, 10);
  const counts = {
    etablissements: 0,
    utilisateurs: 0,
    staff: 0,
    enseignants: 0,
    eleves: 0,
    parents: 0,
    liensParent: 0,
    sections: 0,
    classes: 0,
    cours: 0,
    attributions: 0,
    evaluations: 0,
    frais: 0,
    factures: 0,
    paiements: 0,
    abonnements: 0,
    annonces: 0,
  };

  if (utilisePostgres()) exigerCibleConfirmee(env.databaseUrl, 'Seed (données remplacées par la démo)');
  console.log('Nettoyage des données existantes…');
  await nettoyerBase();

  const reseaux = await creerReseaux();

  await insertUser({
    etablissementId: null,
    role: ROLES.SUPER_ADMIN,
    email: 'superadmin@eduram.cd',
    hash,
    nom: 'Eduram',
    postnom: 'Plateforme',
    prenom: 'Support',
    telephone: '+243 800 000 000',
  });
  counts.utilisateurs += 1;

  await seedBoboto(hash, counts, reseaux.catholiqueId);
  const boboto = await query(`SELECT TOP 1 Id FROM dbo.Etablissement ORDER BY Id`);
  counts.evenements = await seedEvenements(boboto.recordset[0].Id);

  await seedEcoleLegere(ECOLES_LEGERES[0], hash, counts, reseaux.protestantId);
  await seedEcoleLegere(ECOLES_LEGERES[1], hash, counts, reseaux.catholiqueId);

  // Demandes d'ouverture reçues par l'équipe Eduram, à examiner.
  const demandes = [
    ['DEM-2026-K7Q3X', 'Complexe Scolaire La Colombe', 'CSLC', 'complexe_scolaire', 'prive', 'SE/KIN/LMB/2016/0231',
      'Lemba', 'Av. de la Libération 14', 640, 'Mulamba', 'Kasongo', 'Jeanne', 'directeur',
      'direction@lacolombe.cd', '+243 812 450 117', 'Nous souhaitons démarrer au 2e trimestre.', 'en_attente', null, 2],
    ['DEM-2026-P4M8T', 'Institut Mwinda', 'IMW', 'institut', 'conventionne_protestant', 'SE/KIN/KAL/2009/0145',
      'Kalamu', 'Rue Kasa-Vubu 220', 910, 'Ngoy', null, 'Patrick', 'prefet_etudes',
      'prefet@institutmwinda.cd', '+243 997 301 552', null, 'en_attente', null, 5],
    ['DEM-2026-Z2R9C', 'École Les Petits Génies', 'EPG', 'ecole_primaire', 'prive', 'SE/KIN/NGL/2020/0310',
      'Ngaliema', null, 180, 'Tshibangu', null, 'Aline', 'promoteur',
      'contact@petitsgenies.cd', '+243 851 220 904', null, 'refusee',
      'Numéro d’agrément introuvable auprès de la sous-division. Merci de joindre l’arrêté d’agrément.', 9],
  ];
  for (const d of demandes) {
    await query(
      `INSERT INTO dbo.DemandeOuverture
        (Reference, Nom, Sigle, Type, StatutLegal, NumeroMinistere, Province, Ville, Commune, Adresse,
         EffectifEleves, ResponsableNom, ResponsablePostnom, ResponsablePrenom, ResponsableFonction,
         ResponsableEmail, ResponsableTelephone, Message, Statut, MotifRefus, DateDemande, DateTraitement)
       VALUES (?, ?, ?, ?, ?, ?, N'Kinshasa', N'Kinshasa', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ...d.slice(0, -1),
        new Date(Date.now() - d.at(-1) * 86_400_000),
        d[16] === 'refusee' ? new Date(Date.now() - 86_400_000) : null,
      ]
    );
  }

  console.log('\n========== Seed terminé ==========');
  console.log(`Établissements     : ${counts.etablissements}`);
  console.log(`Utilisateurs       : ${counts.utilisateurs}`);
  console.log(`  Staff admin      : ${counts.staff}`);
  console.log(`  Enseignants      : ${counts.enseignants}`);
  console.log(`  Élèves           : ${counts.eleves}`);
  console.log(`  Parents          : ${counts.parents} (liens ParentEleve: ${counts.liensParent})`);
  console.log(`Sections / options : ${counts.sections}`);
  console.log(`Classes            : ${counts.classes}`);
  console.log(`Cours              : ${counts.cours}`);
  console.log(`Attributions       : ${counts.attributions}`);
  console.log(`Évaluations        : ${counts.evaluations}`);
  console.log(`Frais scolaires    : ${counts.frais}`);
  console.log(`Factures           : ${counts.factures}`);
  console.log(`Paiements          : ${counts.paiements}`);
  console.log(`Abonnements        : ${counts.abonnements}`);
  console.log(`Annonces           : ${counts.annonces}`);
  console.log(`Emplois du temps   : ${counts.emplois || 0}`);
  console.log(`Devoirs            : ${counts.devoirs || 0}`);
  console.log(`Présences          : ${counts.presences || 0}`);
  console.log(`Justifications     : ${counts.justifications || 0}`);
  console.log(`Observations SOI   : ${counts.observations || 0}`);
  console.log(`Interventions      : ${counts.interventions || 0}`);
  console.log(`Alertes protocole  : ${counts.alertes || 0}`);
  console.log(`Ressources         : ${counts.ressources || 0}`);
  console.log(`Réinscriptions     : ${counts.reinscriptions || 0}`);
  console.log(`SMS / WhatsApp     : ${counts.messagesSortants || 0}`);
  console.log(`Bulletins EPST     : ${counts.bulletins || 0}`);
  console.log(`Dates importantes  : ${counts.evenements || 0}`);
  console.log(`\nMot de passe commun : ${MOT_DE_PASSE_DEMO}`);
  console.log('Login principal    : prefet.boboto@eduram.cd');
  console.log('Autres             : directeur.boboto@eduram.cd / secretaire.boboto@eduram.cd');
  console.log('                   : econome.boboto@eduram.cd / discipline.boboto@eduram.cd');
  console.log('                   : prof1.boboto@eduram.cd / parent.boboto@eduram.cd / eleve.boboto@eduram.cd');
  console.log('                   : prefet.malula@eduram.cd / prefet.straphael@eduram.cd');
  console.log('                   : superadmin@eduram.cd');
}

seed()
  .then(() => {
    process.exitCode = 0;
  })
  .catch((err) => {
    console.error('Erreur seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
    process.exit(process.exitCode ?? 0);
  });
