import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../app.js';
import { closePool } from '../../db/pool.js';
import { ROLES } from '@eduram/shared';

async function login(app, email) {
  const res = await fetch(`http://127.0.0.1:${app.address().port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, motDePasse: 'Demo123!' }),
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function getAvecToken(app, chemin, token) {
  const res = await fetch(`http://127.0.0.1:${app.address().port}${chemin}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { status: res.status, body: await res.json() };
}

let server;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closePool();
});

test('login directeur Boboto réussit et expose le rôle', async () => {
  const { status, body } = await login(server, 'directeur.boboto@eduram.cd');
  assert.equal(status, 200);
  assert.equal(body.utilisateur.role, ROLES.DIRECTEUR);
  assert.ok(body.token);
});

test('la connexion tolère majuscules et espaces saisis par un téléphone', async () => {
  const essayer = (identifiant, motDePasse) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiant, motDePasse }),
    });
  assert.equal((await essayer(' Directeur.Boboto@eduram.cd ', 'Demo123! ')).status, 200);
  assert.equal((await essayer('directeur.boboto@eduram.cd', 'demo123!')).status, 401);
});

test('enseignant peut lire les notes (200)', async () => {
  const { body } = await login(server, 'prof1.boboto@eduram.cd');
  const notes = await getAvecToken(server, '/api/notes', body.token);
  assert.equal(notes.status, 200);
  assert.ok(Array.isArray(notes.body));
});

test('enseignant est refusé sur les finances (403)', async () => {
  const { body } = await login(server, 'prof1.boboto@eduram.cd');
  const finances = await getAvecToken(server, '/api/finances/factures', body.token);
  assert.equal(finances.status, 403);
  assert.ok(finances.body.rolesAutorises || finances.body.permissionsRequises);
});

test('économe accède aux factures (200)', async () => {
  const { body } = await login(server, 'econome.boboto@eduram.cd');
  const finances = await getAvecToken(server, '/api/finances/factures', body.token);
  assert.equal(finances.status, 200);
});

test('élève ne peut pas poster une note (403)', async () => {
  const { body } = await login(server, 'eleve.boboto@eduram.cd');
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/notes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${body.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      eleveId: 1,
      attributionCoursId: 1,
      periodeId: 1,
      intitule: 'Hack',
      pointsObtenus: 20,
      pointsMax: 20,
    }),
  });
  assert.equal(res.status, 403);
  const json = await res.json();
  assert.ok(json.rolesAutorises?.includes(ROLES.ENSEIGNANT));
});

test('parent lit ses notes (200) et peut accéder aux finances own', async () => {
  const { body } = await login(server, 'parent.boboto@eduram.cd');
  const notes = await getAvecToken(server, '/api/notes', body.token);
  const finances = await getAvecToken(server, '/api/finances/factures', body.token);
  assert.equal(notes.status, 200);
  assert.equal(finances.status, 200);
});

async function postAvecToken(app, chemin, token, corps) {
  const res = await fetch(`http://127.0.0.1:${app.address().port}${chemin}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  });
  const texte = await res.text();
  return { status: res.status, body: texte ? JSON.parse(texte) : null };
}

test('enseignant : saisie d’une évaluation de classe, contrôlée avant écriture', async () => {
  const { body } = await login(server, 'prof1.boboto@eduram.cd');
  const contexte = await getAvecToken(server, '/api/notes/saisie', body.token);
  assert.equal(contexte.status, 200);
  assert.ok(contexte.body.attributions.length > 0);

  const attribution = contexte.body.attributions[0];
  const periode = contexte.body.periodes.find((p) => !p.cloturee);
  const eleves = contexte.body.eleves.filter((e) => e.classeId === attribution.classeId);
  assert.ok(periode && eleves.length >= 2);

  const commun = {
    attributionCoursId: attribution.id,
    periodeId: periode.id,
    type: 'interrogation',
    intitule: `Test de saisie groupée ${Date.now()}`,
    pointsMax: 20,
  };

  // Une cote hors barème fait refuser tout le lot.
  const refuse = await postAvecToken(server, '/api/notes/lot', body.token, {
    ...commun,
    notes: [
      { eleveId: eleves[0].id, pointsObtenus: 12 },
      { eleveId: eleves[1].id, pointsObtenus: 21 },
    ],
  });
  assert.equal(refuse.status, 400);

  const accepte = await postAvecToken(server, '/api/notes/lot', body.token, {
    ...commun,
    notes: [
      { eleveId: eleves[0].id, pointsObtenus: 12 },
      { eleveId: eleves[1].id, pointsObtenus: 15.5 },
    ],
  });
  assert.equal(accepte.status, 201);
  assert.equal(accepte.body.creees, 2);

  const notes = await getAvecToken(server, '/api/notes', body.token);
  const saisies = notes.body.filter((n) => n.Intitule === commun.intitule);
  assert.equal(saisies.length, 2);
});

test('élève n’accède pas au contexte de saisie des notes (403)', async () => {
  const { body } = await login(server, 'eleve.boboto@eduram.cd');
  const res = await getAvecToken(server, '/api/notes/saisie', body.token);
  assert.equal(res.status, 403);
});

test('économe : consultation des factures, sans encaissement possible', async () => {
  const { body } = await login(server, 'econome.boboto@eduram.cd');
  const etats = await getAvecToken(server, '/api/finances/etat-comptes', body.token);
  const eleve = etats.body.find((e) => Number(e.Solde) > 0);
  assert.ok(eleve);

  const factures = await getAvecToken(
    server,
    `/api/finances/factures?eleveId=${eleve.EleveId}`,
    body.token
  );
  assert.equal(factures.status, 200);
  assert.ok(factures.body.every((f) => f.EleveId === eleve.EleveId));
  const facture = factures.body.find((f) => Number(f.Solde) > 0);

  // La plateforme ne fournit que l'état des comptes : aucune route d'encaissement.
  const paiement = await fetch(`http://127.0.0.1:${server.address().port}/api/finances/paiements`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${body.token}` },
    body: JSON.stringify({ factureId: facture.Id, montant: 1, devise: facture.Devise, methode: 'especes' }),
  });
  assert.equal(paiement.status, 404);
});

test('reçu de paiement : économe et parent concerné, pas les autres', async () => {
  const lireRecu = async (id, token) => {
    const res = await fetch(
      `http://127.0.0.1:${server.address().port}/api/finances/paiements/${id}/recu`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return { status: res.status, texte: await res.text() };
  };
  const jeton = async (email) => (await login(server, email)).body.token;
  const paiementsDe = async (token) =>
    (await getAvecToken(server, '/api/finances/factures', token)).body.flatMap((f) => f.Paiements);

  const econome = await jeton('econome.boboto@eduram.cd');
  const tous = await paiementsDe(econome);
  const recu = await lireRecu(tous[0].Id, econome);
  assert.equal(recu.status, 200);
  assert.ok(recu.texte.includes(tous[0].RecuNumero));

  // Un parent ayant au moins un paiement, puis un paiement d'une autre famille.
  let teste = false;
  for (const email of ['parent.boboto@eduram.cd', 'parent2.boboto@eduram.cd', 'parent3.boboto@eduram.cd', 'parent4.boboto@eduram.cd']) {
    const parent = await jeton(email);
    const siens = await paiementsDe(parent);
    if (!siens.length) continue;
    teste = true;
    assert.equal((await lireRecu(siens[0].Id, parent)).status, 200);
    const autre = tous.find((p) => !siens.some((s) => s.Id === p.Id));
    assert.equal((await lireRecu(autre.Id, parent)).status, 404);
    break;
  }
  assert.ok(teste);

  // Ni une autre école, ni un enseignant.
  assert.equal((await lireRecu(tous[0].Id, await jeton('directeur.malula@eduram.cd'))).status, 404);
  assert.equal((await lireRecu(tous[0].Id, await jeton('prof1.boboto@eduram.cd'))).status, 403);
});

function jourLocal(decalageJours = 0) {
  const d = new Date(Date.now() + decalageJours * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test('enseignant : un second appel du même jour corrige le premier sans doublon', async () => {
  const { body } = await login(server, 'prof1.boboto@eduram.cd');
  const contexte = await getAvecToken(server, '/api/presences/saisie', body.token);
  assert.equal(contexte.status, 200);
  const classe = contexte.body.classes[0];
  // Le jeu de démo contient des absences justifiées, que l'appel ne remplace
  // jamais : on teste la correction sur un élève qui n'en a pas ce jour-là.
  const existant = await getAvecToken(
    server,
    `/api/presences/saisie/${classe.id}/${jourLocal(-1)}`,
    body.token
  );
  const justifies = new Set(existant.body.filter((p) => p.justifiee).map((p) => p.eleveId));
  const eleves = contexte.body.eleves
    .filter((e) => e.classeId === classe.id)
    .sort((a, b) => Number(justifies.has(a.id)) - Number(justifies.has(b.id)));
  assert.ok(eleves.length > 0 && !justifies.has(eleves[0].id));

  const appel = (statutPremier) =>
    postAvecToken(server, '/api/presences', body.token, {
      classeId: classe.id,
      datePresence: jourLocal(-1),
      lignes: eleves.map((e, i) => ({ eleveId: e.id, statut: i === 0 ? statutPremier : 'present' })),
    });

  assert.equal((await appel('absent')).status, 201);
  const correction = await appel('retard');
  assert.equal(correction.status, 201);
  assert.equal(correction.body.crees, 0);

  const relu = await getAvecToken(
    server,
    `/api/presences/saisie/${classe.id}/${jourLocal(-1)}`,
    body.token
  );
  assert.equal(relu.body.length, eleves.length);
  assert.equal(relu.body.find((p) => p.eleveId === eleves[0].id).statut, 'retard');

  const futur = await postAvecToken(server, '/api/presences', body.token, {
    classeId: classe.id,
    datePresence: jourLocal(3),
    lignes: [{ eleveId: eleves[0].id, statut: 'present' }],
  });
  assert.equal(futur.status, 400);
});

test('enseignant : devoir publié seulement pour ses cours', async () => {
  const { body } = await login(server, 'prof1.boboto@eduram.cd');
  const contexte = await getAvecToken(server, '/api/devoirs/saisie', body.token);
  assert.equal(contexte.status, 200);
  const cree = await postAvecToken(server, '/api/devoirs', body.token, {
    attributionCoursId: contexte.body.attributions[0].id,
    titre: 'Devoir de test',
    type: 'exercices',
    dateLimite: jourLocal(5),
  });
  assert.equal(cree.status, 201);

  const refuse = await postAvecToken(server, '/api/devoirs', body.token, {
    attributionCoursId: 999999,
    titre: 'Devoir de test',
    dateLimite: jourLocal(5),
  });
  assert.equal(refuse.status, 403);
});

test('parent : écrit aux enseignants de son enfant, pas aux autres parents', async () => {
  const { body } = await login(server, 'parent.boboto@eduram.cd');
  const annuaire = await getAvecToken(server, '/api/communication/destinataires', body.token);
  assert.equal(annuaire.status, 200);
  assert.ok(annuaire.body.every((p) => p.role !== ROLES.PARENT && p.role !== ROLES.ELEVE));

  const enseignant = annuaire.body.find((p) => p.role === ROLES.ENSEIGNANT);
  const envoye = await postAvecToken(server, '/api/communication/messages', body.token, {
    destinataireId: enseignant.id,
    objet: 'Question',
    contenu: 'Bonjour.',
  });
  assert.equal(envoye.status, 201);

  const directeur = await login(server, 'directeur.boboto@eduram.cd');
  const tous = await getAvecToken(
    server,
    '/api/communication/destinataires',
    directeur.body.token
  );
  const autreParent = tous.body.find((p) => p.role === ROLES.PARENT && p.id !== body.utilisateur.id);
  const refuse = await postAvecToken(server, '/api/communication/messages', body.token, {
    destinataireId: autreParent.id,
    objet: 'Question',
    contenu: 'Bonjour.',
  });
  assert.equal(refuse.status, 403);
});

test('devoir publié : élèves et parents de la classe sont notifiés', async () => {
  const parent = await login(server, 'parent.boboto@eduram.cd');
  const enfants = await getAvecToken(server, '/api/parents/mes-enfants', parent.body.token);
  const prof = await login(server, 'prof1.boboto@eduram.cd');
  const contexte = await getAvecToken(server, '/api/devoirs/saisie', prof.body.token);
  const attribution = contexte.body.attributions.find((a) =>
    enfants.body.some((e) => e.ClasseNom === a.classeNom)
  );
  assert.ok(attribution, 'prof1 enseigne dans la classe d’un enfant du parent de démo');

  const titre = `Devoir notifié ${Date.now()}`;
  const cree = await postAvecToken(server, '/api/devoirs', prof.body.token, {
    attributionCoursId: attribution.id,
    titre,
    dateLimite: jourLocal(4),
  });
  assert.equal(cree.status, 201);
  assert.ok(cree.body.Notifies.eleves > 0);
  assert.ok(cree.body.Notifies.parents > 0);

  const notifsParent = await getAvecToken(
    server,
    '/api/communication/notifications',
    parent.body.token
  );
  const recue = notifsParent.body.find(
    (n) => n.Type === 'devoir_publie' && n.Contenu.includes(attribution.coursNom)
  );
  assert.ok(recue);
  assert.equal(recue.LienAction, '/devoirs');
});

test('le destinataire marque ses notifications lues, pas celles des autres', async () => {
  const parent = await login(server, 'parent.boboto@eduram.cd');
  const eleve = await login(server, 'eleve.boboto@eduram.cd');
  const avant = await getAvecToken(server, '/api/communication/notifications', parent.body.token);
  const nonLue = avant.body.find((n) => !n.Lu);
  assert.ok(nonLue, 'le parent de démo a une notification non lue');

  // Un autre utilisateur ne peut pas la marquer : rien ne change.
  const intrus = await postAvecToken(server, '/api/communication/notifications/lues', eleve.body.token, {
    ids: [nonLue.Id],
  });
  assert.equal(intrus.status, 204);
  let liste = await getAvecToken(server, '/api/communication/notifications', parent.body.token);
  assert.equal(Boolean(liste.body.find((n) => n.Id === nonLue.Id).Lu), false);

  const ok = await postAvecToken(server, '/api/communication/notifications/lues', parent.body.token, {
    ids: [nonLue.Id],
  });
  assert.equal(ok.status, 204);
  liste = await getAvecToken(server, '/api/communication/notifications', parent.body.token);
  assert.equal(Boolean(liste.body.find((n) => n.Id === nonLue.Id).Lu), true);

  const invalide = await postAvecToken(server, '/api/communication/notifications/lues', parent.body.token, {
    ids: ['abc'],
  });
  assert.equal(invalide.status, 400);
});

test('seul le destinataire d’un message peut le marquer lu', async () => {
  const parent = await login(server, 'parent.boboto@eduram.cd');
  const prof = await login(server, 'prof1.boboto@eduram.cd');
  const destinataires = await getAvecToken(server, '/api/communication/destinataires', parent.body.token);
  const cible = destinataires.body.find((d) => d.id === prof.body.utilisateur.id);
  assert.ok(cible, 'le parent de démo peut écrire à prof1');
  const envoi = await postAvecToken(server, '/api/communication/messages', parent.body.token, {
    destinataireId: cible.id,
    objet: `Lecture ${Date.now()}`,
    contenu: 'Test de lecture.',
  });
  assert.equal(envoi.status, 201);
  const id = envoi.body.Id;

  // L'expéditeur ne peut pas marquer son propre envoi comme lu.
  await postAvecToken(server, '/api/communication/messages/lus', parent.body.token, { ids: [id] });
  let msgs = await getAvecToken(server, '/api/communication/messages', parent.body.token);
  assert.equal(Boolean(msgs.body.find((m) => m.Id === id).Lu), false);

  const lu = await postAvecToken(server, '/api/communication/messages/lus', prof.body.token, {
    ids: [id],
  });
  assert.equal(lu.status, 204);
  msgs = await getAvecToken(server, '/api/communication/messages', prof.body.token);
  assert.equal(Boolean(msgs.body.find((m) => m.Id === id).Lu), true);
});

test('la liste d’élèves d’un enseignant se limite à ses classes', async () => {
  const prof = await login(server, 'prof1.boboto@eduram.cd');
  const directeur = await login(server, 'directeur.boboto@eduram.cd');
  const pourProf = await getAvecToken(server, '/api/notes/eleves', prof.body.token);
  const pourDirection = await getAvecToken(server, '/api/notes/eleves', directeur.body.token);
  const appel = await getAvecToken(server, '/api/presences/saisie', prof.body.token);
  assert.equal(pourProf.status, 200);
  assert.ok(pourProf.body.length > 0);
  assert.ok(pourProf.body.length < pourDirection.body.length);
  const classesProf = new Set(appel.body.classes.map((c) => c.nom ?? c.Nom));
  assert.ok(pourProf.body.every((e) => classesProf.has(e.ClasseNom)));
});

test('l’état de compte donne une ligne par élève et par devise', async () => {
  const econome = await login(server, 'econome.boboto@eduram.cd');
  const etats = await getAvecToken(server, '/api/finances/etat-comptes', econome.body.token);
  assert.equal(etats.status, 200);
  const cles = etats.body.map((e) => `${e.EleveId}-${e.Devise}`);
  assert.equal(new Set(cles).size, cles.length);
  assert.ok(etats.body.every((e) => ['USD', 'CDF'].includes(e.Devise)));
  assert.ok(etats.body.every((e) => !('NombreDevises' in e)));
});

test('le tableau de bord donne à chaque rôle ses propres indicateurs', async () => {
  const cles = async (email) => {
    const { body } = await login(server, email);
    const r = await getAvecToken(server, '/api/etablissements/tableau-de-bord', body.token);
    assert.equal(r.status, 200, email);
    return r.body.indicateurs.map((i) => i.cle);
  };
  assert.deepEqual(await cles('prof1.boboto@eduram.cd'), ['classes', 'appel', 'devoirs']);
  assert.deepEqual(await cles('parent.boboto@eduram.cd'), ['devoirs', 'absences', 'solde']);
  assert.deepEqual(await cles('econome.boboto@eduram.cd'), ['impayes']);
  const direction = await cles('directeur.boboto@eduram.cd');
  for (const cle of ['impayes', 'justifications', 'reinscriptions', 'alertes']) {
    assert.ok(direction.includes(cle), cle);
  }
});

test('un compte créé par l’école doit changer son mot de passe à la première connexion', async () => {
  const directeur = await login(server, 'directeur.boboto@eduram.cd');
  const email = `econome.test.${Date.now()}@eduram.cd`;
  const cree = await postAvecToken(server, '/api/users/staff', directeur.body.token, {
    role: ROLES.ECONOME,
    nom: 'Test',
    prenom: 'Compte',
    email,
  });
  assert.equal(cree.status, 201);
  const provisoire = cree.body.motDePasseTemporaire;

  const connexion = async (motDePasse) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, motDePasse }),
    });
    return { status: res.status, body: await res.json() };
  };
  const premiere = await connexion(provisoire);
  assert.equal(premiere.status, 200);
  assert.equal(premiere.body.utilisateur.doitChangerMotDePasse, true);

  const identique = await postAvecToken(server, '/api/auth/mot-de-passe', premiere.body.token, {
    motDePasseActuel: provisoire,
    nouveauMotDePasse: provisoire,
  });
  assert.equal(identique.status, 400);

  const change = await postAvecToken(server, '/api/auth/mot-de-passe', premiere.body.token, {
    motDePasseActuel: provisoire,
    nouveauMotDePasse: 'une phrase bien à moi',
  });
  assert.equal(change.status, 200);

  const ensuite = await connexion('une phrase bien à moi');
  assert.equal(ensuite.status, 200);
  assert.equal(ensuite.body.utilisateur.doitChangerMotDePasse, false);
  assert.equal((await connexion(provisoire)).status, 401);
});

test('les compteurs de non-lus suivent la lecture', async () => {
  const parent = await login(server, 'parent.boboto@eduram.cd');
  const avant = await getAvecToken(server, '/api/communication/non-lus', parent.body.token);
  assert.equal(avant.status, 200);
  assert.equal(typeof avant.body.notifications, 'number');
  assert.equal(typeof avant.body.messages, 'number');
  await postAvecToken(server, '/api/communication/notifications/lues', parent.body.token, {});
  const apres = await getAvecToken(server, '/api/communication/non-lus', parent.body.token);
  assert.equal(apres.body.notifications, 0);
});

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function creerEleveTest(token, classeId, matricule) {
  return postAvecToken(server, '/api/users/eleves', token, {
    matricule,
    nom: 'Test',
    prenom: 'Contrainte',
    email: `eleve.${unique()}@eduram.cd`,
    classeId,
    tuteur: { nom: 'Tuteur', prenom: 'Test', telephone: `+24381${unique().slice(-7)}` },
  });
}

test('un matricule est unique dans une école, pas entre écoles', async () => {
  const boboto = await login(server, 'prefet.boboto@eduram.cd');
  const malula = await login(server, 'prefet.malula@eduram.cd');
  const classeBoboto = (await getAvecToken(server, '/api/etablissements/classes', boboto.body.token)).body[0];
  const classeMalula = (await getAvecToken(server, '/api/etablissements/classes', malula.body.token)).body[0];

  const matricule = `MAT-${unique()}`;
  assert.equal((await creerEleveTest(boboto.body.token, classeBoboto.Id, matricule)).status, 201);
  const doublon = await creerEleveTest(boboto.body.token, classeBoboto.Id, matricule);
  assert.equal(doublon.status, 409);
  assert.match(doublon.body.message, /matricule/);
  // Une autre école numérote librement ses élèves.
  assert.equal((await creerEleveTest(malula.body.token, classeMalula.Id, matricule)).status, 201);
});

test('un cours ne peut pas être attribué deux fois dans la même classe', async () => {
  const directeur = await login(server, 'directeur.boboto@eduram.cd');
  const prof = await login(server, 'prof1.boboto@eduram.cd');
  const liste = await getAvecToken(server, '/api/enseignants', directeur.body.token);
  const fiche = liste.body.find((e) => e.Id === prof.body.utilisateur.id);
  const existante = fiche.attributions[0];
  assert.ok(existante, 'prof1 a au moins une attribution');
  const doublon = await postAvecToken(
    server,
    `/api/enseignants/${fiche.Id}/attributions`,
    directeur.body.token,
    { coursId: existante.CoursId, classeId: existante.ClasseId, volumeHoraireHebdo: 2 }
  );
  assert.equal(doublon.status, 409);
  assert.match(doublon.body.message, /déjà attribué/);
});

test('ouverture d’un espace : demande publique, puis validation par l’équipe Eduram', async () => {
  const id = unique();
  const port = server.address().port;
  const demande = {
    etablissement: {
      nom: `Complexe Scolaire Essai ${id}`,
      sigle: `cse${id.slice(-4)}`,
      type: 'complexe_scolaire',
      statutLegal: 'prive',
      numeroMinistere: `MIN-${id}`,
      province: 'Kinshasa',
      ville: 'Kinshasa',
      commune: 'Lemba',
      adresse: '12, avenue des Écoliers',
      telephone: '+243 800 555 001',
      email: `contact.${id}@eduram.cd`,
      effectif: 420,
    },
    responsable: {
      nom: 'Essai',
      prenom: 'Responsable',
      fonction: 'directeur',
      telephone: `+24399${id.slice(-7)}`,
      email: `direction.${id}@eduram.cd`,
    },
    certification: true,
  };
  const deposer = (corps) =>
    fetch(`http://127.0.0.1:${port}/api/ouverture/demandes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    });

  const sansCertification = await deposer({ ...demande, certification: false });
  assert.equal(sansCertification.status, 400);

  for (const [champ, message] of [
    ['commune', /la commune/],
    ['adresse', /l’adresse/],
    ['telephone', /le téléphone de l’établissement/],
    ['email', /l’e-mail de l’établissement/],
  ]) {
    const incomplete = await deposer({
      ...demande,
      etablissement: { ...demande.etablissement, [champ]: '' },
    });
    assert.equal(incomplete.status, 400);
    assert.match((await incomplete.json()).message, message);
  }

  const depot = await deposer(demande);
  const recu = await depot.json();
  assert.equal(depot.status, 201, recu.message);
  assert.match(recu.reference, /^DEM-\d{4}-[A-Z0-9]{5}$/);

  // Une seule demande en cours par numéro d'agrément.
  const doublon = await deposer({
    ...demande,
    responsable: { ...demande.responsable, email: `autre.${id}@eduram.cd` },
  });
  assert.equal(doublon.status, 409);

  // Le personnel d'une école ne voit pas les demandes des autres.
  const directeur = await login(server, 'directeur.boboto@eduram.cd');
  assert.equal((await getAvecToken(server, '/api/ouverture/demandes', directeur.body.token)).status, 403);

  const admin = await login(server, 'superadmin@eduram.cd');
  const liste = await getAvecToken(server, '/api/ouverture/demandes', admin.body.token);
  const enAttente = liste.body.find((d) => d.Reference === recu.reference);
  assert.equal(enAttente.Statut, 'en_attente');
  assert.equal(enAttente.Sigle, demande.etablissement.sigle.toUpperCase());

  const validation = await postAvecToken(
    server,
    `/api/ouverture/demandes/${enAttente.Id}/valider`,
    admin.body.token,
    {}
  );
  assert.equal(validation.status, 200, validation.body?.message);
  const encore = await postAvecToken(
    server,
    `/api/ouverture/demandes/${enAttente.Id}/valider`,
    admin.body.token,
    {}
  );
  assert.equal(encore.status, 409);

  // Le responsable se connecte avec ses identifiants provisoires, à changer.
  const connexion = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifiant: demande.responsable.email,
      motDePasse: validation.body.motDePasseTemporaire,
    }),
  });
  const session = await connexion.json();
  assert.equal(connexion.status, 200);
  assert.equal(session.utilisateur.role, ROLES.DIRECTEUR);
  assert.equal(session.utilisateur.doitChangerMotDePasse, true);

  // Un établissement déjà ouvert ne peut pas redemander d'espace.
  const rejoue = await deposer({
    ...demande,
    responsable: { ...demande.responsable, email: `encore.${id}@eduram.cd`, telephone: '+243970000001' },
  });
  assert.equal(rejoue.status, 409);
});

test('agenda : le directeur voit tout l’établissement, par classe ou par enseignant', async () => {
  const { body } = await login(server, 'directeur.boboto@eduram.cd');
  const ref = await getAvecToken(server, '/api/agenda/referentiel', body.token);
  assert.equal(ref.status, 200);
  assert.ok(ref.body.classes.length > 1 && ref.body.enseignants.length > 1);

  const ensemble = await getAvecToken(server, '/api/agenda/semaine', body.token);
  assert.equal(ensemble.body.vue, 'etablissement');
  const classes = new Set(ensemble.body.creneaux.map((c) => c.ClasseId));
  assert.ok(classes.size > 1, 'les créneaux de plusieurs classes sont renvoyés');

  const enseignant = ensemble.body.creneaux[0].EnseignantId;
  const parEnseignant = await getAvecToken(
    server,
    `/api/agenda/semaine?vue=enseignant&enseignantId=${enseignant}`,
    body.token
  );
  assert.ok(parEnseignant.body.creneaux.length > 0);
  assert.ok(parEnseignant.body.creneaux.every((c) => c.EnseignantId === enseignant));

  // Un élève ne peut pas demander la vue d'ensemble : il reste sur la sienne.
  const eleve = await login(server, 'eleve.boboto@eduram.cd');
  const vueEleve = await getAvecToken(server, '/api/agenda/semaine?vue=etablissement', eleve.body.token);
  assert.equal(vueEleve.body.vue, 'eleve');
  assert.ok(vueEleve.body.creneaux.every((c) => c.ClasseId === vueEleve.body.classeId));
});

test('agenda : dates importantes créées par la direction, visibles selon le public', async () => {
  const directeur = await login(server, 'directeur.boboto@eduram.cd');
  const eleve = await login(server, 'eleve.boboto@eduram.cd');
  const prof = await login(server, 'prof1.boboto@eduram.cd');
  const jour = new Date().toISOString().slice(0, 10);
  const periode = `debut=${jour}&fin=${jour}`;

  const creer = (corps, token = directeur.body.token) =>
    postAvecToken(server, '/api/agenda/evenements', token, {
      categorie: 'reunion',
      dateDebut: jour,
      dateFin: jour,
      ...corps,
    });

  assert.equal((await creer({ titre: 'Interdit' }, prof.body.token)).status, 403);
  assert.equal((await creer({ titre: '' })).status, 400);
  assert.equal((await creer({ titre: 'Sans classe', publicCible: 'classe' })).status, 400);

  const pourTous = await creer({ titre: `Visite ${Date.now()}`, message: 'Accueil à 9 h.' });
  assert.equal(pourTous.status, 201);
  assert.equal(pourTous.body.Message, 'Accueil à 9 h.');
  const pourPersonnel = await creer({ titre: `Briefing ${Date.now()}`, publicCible: 'personnel' });
  assert.equal(pourPersonnel.status, 201);

  const vuParEleve = await getAvecToken(server, `/api/agenda/evenements?${periode}`, eleve.body.token);
  const ids = vuParEleve.body.map((e) => e.Id);
  assert.ok(ids.includes(pourTous.body.Id));
  assert.ok(!ids.includes(pourPersonnel.body.Id), 'une date réservée au personnel reste cachée');

  const port = server.address().port;
  const modifier = await fetch(`http://127.0.0.1:${port}/api/agenda/evenements/${pourTous.body.Id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${directeur.body.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ titre: 'Visite reportée', categorie: 'evenement', dateDebut: jour }),
  });
  assert.equal(modifier.status, 200);
  assert.equal((await modifier.json()).Titre, 'Visite reportée');

  for (const e of [pourTous.body, pourPersonnel.body]) {
    const sup = await fetch(`http://127.0.0.1:${port}/api/agenda/evenements/${e.Id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${directeur.body.token}` },
    });
    assert.equal(sup.status, 204);
  }
});

test('agenda : un enseignant n’est jamais dans deux classes au même moment', async () => {
  const { body } = await login(server, 'directeur.boboto@eduram.cd');
  const { body: semaine } = await getAvecToken(server, '/api/agenda/semaine', body.token);
  const enMinutes = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const conflits = [];
  const creneaux = semaine.creneaux;
  for (let i = 0; i < creneaux.length; i += 1) {
    for (let j = i + 1; j < creneaux.length; j += 1) {
      const a = creneaux[i];
      const b = creneaux[j];
      const chevauche =
        enMinutes(a.HeureDebut) < enMinutes(b.HeureFin) && enMinutes(b.HeureDebut) < enMinutes(a.HeureFin);
      if (a.EnseignantId === b.EnseignantId && a.JourSemaine === b.JourSemaine && chevauche) {
        conflits.push(`${a.JourSemaine} ${a.HeureDebut} : ${a.ClasseNom} / ${b.ClasseNom}`);
      }
    }
  }
  assert.ok(creneaux.length > 100, 'l’horaire de toute l’école est renvoyé');
  assert.deepEqual(conflits, []);
});

test('fiches élève et parent : corrigées par le secrétariat, contrôlées avant écriture', async () => {
  const secretaire = (await login(server, 'secretaire.boboto@eduram.cd')).body.token;
  const mettre = async (chemin, token, corps) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${chemin}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corps),
    });
    return { status: res.status, body: await res.json() };
  };
  const classes = (await getAvecToken(server, '/api/etablissements/classes', secretaire)).body;
  const id = unique();
  const telephone = `+24382${id.slice(-7)}`;
  const emailTuteur = `tuteur.${id}@eduram.cd`;
  const cree = await postAvecToken(server, '/api/users/eleves', secretaire, {
    matricule: `FICHE-${id}`,
    nom: 'Avant',
    prenom: 'Élève',
    email: `fiche.${id}@eduram.cd`,
    classeId: classes[0].Id,
    tuteur: { nom: 'Tuteur', prenom: 'Avant', telephone, email: emailTuteur, lienParente: 'Père' },
  });
  assert.equal(cree.status, 201);
  const chemin = `/api/users/eleves/${cree.body.utilisateur.Id}`;
  const compteParent = await postAvecToken(server, '/api/users/parents', secretaire, {
    eleveId: cree.body.utilisateur.Id,
  });
  const cheminParent = `/api/users/parents/${compteParent.body.utilisateur.Id}`;

  const fiche = (await getAvecToken(server, chemin, secretaire)).body;
  const autreClasse = fiche.Classes.find((c) => c.Id !== fiche.ClasseActuelleId);
  const corps = {
    matricule: `FICHE-${id}`,
    nom: 'Après',
    prenom: 'Élève',
    email: `fiche.${id}@eduram.cd`,
    dateNaissance: '2012-05-04',
    sexe: 'F',
    classeId: autreClasse.Id,
    tuteur: { nom: 'Tuteur', prenom: 'Avant', telephone, email: emailTuteur, lienParente: 'Père' },
  };
  const modifie = await mettre(chemin, secretaire, corps);
  assert.equal(modifie.status, 200, modifie.body.message);
  assert.equal(modifie.body.Nom, 'Après');
  assert.equal(modifie.body.DateNaissance, '2012-05-04');
  assert.equal(modifie.body.ClasseActuelleId, autreClasse.Id);

  // Saisies refusées : rien n'est enregistré, même partiellement.
  const autre = (await getAvecToken(server, '/api/users?role=eleve', secretaire)).body.find(
    (e) => e.Id !== fiche.Id
  );
  for (const [champs, statut] of [
    [{ matricule: autre.MatriculeEleve }, 409],
    [{ email: autre.Email }, 409],
    [{ telephone }, 409],
    [{ dateNaissance: '2090-01-01' }, 400],
    [{ classeId: 999999 }, 400],
    [{ tuteur: { ...corps.tuteur, telephone: 'abc' } }, 400],
    [{ nom: ' ' }, 400],
  ]) {
    const refus = await mettre(chemin, secretaire, { ...corps, nom: 'Refusé', ...champs });
    assert.equal(refus.status, statut, JSON.stringify(champs));
  }
  assert.equal((await getAvecToken(server, chemin, secretaire)).body.Nom, 'Après');

  // La fiche du parent met à jour le tuteur recopié sur celle de l'enfant.
  const parent = await mettre(cheminParent, secretaire, {
    nom: 'Corrigé',
    prenom: 'Parent',
    telephone,
    email: `nouveau.${id}@eduram.cd`,
    profession: 'Infirmière',
    enfants: [{ eleveId: fiche.Id, lienParente: 'Mère' }],
  });
  assert.equal(parent.status, 200, parent.body.message);
  assert.equal(parent.body.Enfants[0].LienParente, 'Mère');
  const apres = (await getAvecToken(server, chemin, secretaire)).body;
  assert.equal(apres.TuteurNom, 'Corrigé');
  assert.equal(apres.TuteurEmail, `nouveau.${id}@eduram.cd`);
  assert.equal(apres.TuteurLienParente, 'Mère');

  // Ni les autres rôles, ni les autres écoles, ni un compte d'un autre type.
  for (const [email, statut] of [
    ['prof1.boboto@eduram.cd', 403],
    ['parent.boboto@eduram.cd', 403],
    ['econome.boboto@eduram.cd', 403],
    ['directeur.malula@eduram.cd', 404],
  ]) {
    const { token } = (await login(server, email)).body;
    assert.equal((await getAvecToken(server, chemin, token)).status, statut, email);
    assert.equal((await mettre(cheminParent, token, {})).status, statut, email);
  }
  assert.equal(
    (await getAvecToken(server, `/api/users/eleves/${compteParent.body.utilisateur.Id}`, secretaire)).status,
    404
  );
});

/** Élève de la première classe de Boboto, avec le compte de son parent. */
async function creerFamilleTest(secretaire) {
  const classes = (await getAvecToken(server, '/api/etablissements/classes', secretaire)).body;
  const id = unique();
  const email = `famille.${id}@eduram.cd`;
  const eleve = await postAvecToken(server, '/api/users/eleves', secretaire, {
    matricule: `FAM-${id}`,
    nom: 'Famille',
    prenom: 'Enfant',
    email: `enfant.${id}@eduram.cd`,
    classeId: classes[0].Id,
    tuteur: { nom: 'Famille', prenom: 'Parent', telephone: `+24383${id.slice(-7)}`, email },
  });
  assert.equal(eleve.status, 201);
  const eleveId = eleve.body.utilisateur.Id;
  const parent = await postAvecToken(server, '/api/users/parents', secretaire, { eleveId });
  assert.equal(parent.status, 201);
  const connexion = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiant: email, motDePasse: parent.body.motDePasseTemporaire }),
  });
  assert.equal(connexion.status, 200);
  return { eleveId, parent: (await connexion.json()).token };
}

async function putAvecToken(chemin, token, corps) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}${chemin}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  });
  return { status: res.status, body: await res.json() };
}

test('retrait d’un enfant : demandé par le parent, décidé par l’administration', async () => {
  const secretaire = (await login(server, 'secretaire.boboto@eduram.cd')).body.token;
  const { eleveId, parent } = await creerFamilleTest(secretaire);
  const mesEnfants = async () => (await getAvecToken(server, '/api/parents/mes-enfants', parent)).body;
  const enAttente = async () =>
    (await getAvecToken(server, '/api/parents/retraits', secretaire)).body.find((d) => d.EleveId === eleveId);

  // Plus de retrait direct.
  const direct = await fetch(
    `http://127.0.0.1:${server.address().port}/api/parents/rattachements/${eleveId}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${parent}` } }
  );
  assert.equal(direct.status, 404);

  const demande = await postAvecToken(server, '/api/parents/retraits', parent, { eleveId, motif: 'Essai' });
  assert.equal(demande.status, 201);
  assert.ok(demande.body.RetraitDemandeLe);
  assert.equal((await postAvecToken(server, '/api/parents/retraits', parent, { eleveId })).status, 409);
  assert.equal((await mesEnfants()).length, 1, 'l’enfant reste rattaché pendant l’examen');

  // Ni le parent, ni un autre parent, ni une autre école ne peuvent décider.
  const { Id } = await enAttente();
  const accepter = { statut: 'acceptee' };
  assert.equal((await putAvecToken(`/api/parents/retraits/${Id}`, parent, accepter)).status, 403);
  const autreParent = (await login(server, 'parent.boboto@eduram.cd')).body.token;
  assert.equal((await postAvecToken(server, '/api/parents/retraits', autreParent, { eleveId })).status, 404);
  const malula = (await login(server, 'directeur.malula@eduram.cd')).body.token;
  assert.equal((await putAvecToken(`/api/parents/retraits/${Id}`, malula, accepter)).status, 404);

  const refus = await putAvecToken(`/api/parents/retraits/${Id}`, secretaire, { statut: 'refusee' });
  assert.equal(refus.status, 200);
  assert.equal((await mesEnfants())[0].RetraitDemandeLe, null);

  assert.equal((await postAvecToken(server, '/api/parents/retraits', parent, { eleveId })).status, 201);
  const seconde = await enAttente();
  assert.equal((await putAvecToken(`/api/parents/retraits/${seconde.Id}`, secretaire, accepter)).status, 200);
  assert.deepEqual(await mesEnfants(), []);
  assert.equal((await putAvecToken(`/api/parents/retraits/${seconde.Id}`, secretaire, accepter)).status, 404);
  const notifs = (await getAvecToken(server, '/api/communication/notifications', parent)).body;
  assert.equal(notifs.filter((n) => n.Type === 'retrait_traite').length, 2);
});

test('justificatif : fichier joint contrôlé, lisible par la famille et l’école seulement', async () => {
  const secretaire = (await login(server, 'secretaire.boboto@eduram.cd')).body.token;
  const { eleveId, parent } = await creerFamilleTest(secretaire);
  const demander = (extra) =>
    postAvecToken(server, '/api/absences/justifications', parent, {
      eleveId,
      categorie: 'maladie',
      motif: 'Grippe',
      dateDebut: jourLocal(1),
      dateFin: jourLocal(1),
      ...extra,
    });
  const piece = (octets, nom) => ({ piece: { nom, contenu: Buffer.from(octets).toString('base64') } });

  assert.equal((await demander(piece('<script>alert(1)</script>', 'certificat.pdf'))).status, 400);
  assert.equal((await demander({ pieceJointeUrl: 'javascript:alert(1)' })).status, 400);
  const lourd = Buffer.alloc(3 * 1024 * 1024 + 1);
  lourd.write('%PDF-1.4');
  assert.equal((await demander(piece(lourd, 'lourd.pdf'))).status, 413);
  assert.equal((await demander(piece(Buffer.alloc(5 * 1024 * 1024), 'enorme.pdf'))).status, 413);

  // La plus grande taille admise passe, au-delà de la limite JSON habituelle.
  const fichier = lourd.subarray(0, 3 * 1024 * 1024);
  const cree = await demander(piece(fichier, '../Certificat médical.exe'));
  assert.equal(cree.status, 201, cree.body?.message);
  const liste = (await getAvecToken(server, '/api/absences/justifications', parent)).body;
  assert.equal(liste.length, 1, 'aucune demande n’est née des envois refusés');
  assert.equal(liste[0].PieceNom, 'Certificat médical.pdf');
  assert.ok(!('Contenu' in liste[0]));

  const lire = async (token) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/absences/justifications/${cree.body.Id}/piece`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  for (const token of [parent, secretaire]) {
    const recu = await lire(token);
    assert.equal(recu.status, 200);
    assert.equal(recu.headers.get('content-type'), 'application/pdf');
    assert.ok(Buffer.from(await recu.arrayBuffer()).equals(fichier));
  }
  for (const [email, statut] of [
    ['parent.boboto@eduram.cd', 404],
    ['directeur.malula@eduram.cd', 404],
    ['eleve.boboto@eduram.cd', 403],
  ]) {
    assert.equal((await lire((await login(server, email)).body.token)).status, statut, email);
  }
});

test('agenda : le parent reçoit l’assiduité de son enfant, pas les autres rôles', async () => {
  const secretaire = (await login(server, 'secretaire.boboto@eduram.cd')).body.token;
  const discipline = (await login(server, 'discipline.boboto@eduram.cd')).body.token;
  const { eleveId, parent } = await creerFamilleTest(secretaire);
  const appel = (await getAvecToken(server, '/api/presences/saisie', discipline)).body;
  const { classeId } = appel.eleves.find((e) => e.id === eleveId);
  const date = jourLocal(-1);
  const saisi = await postAvecToken(server, '/api/presences', discipline, {
    classeId,
    datePresence: date,
    lignes: [{ eleveId, statut: 'absent' }],
  });
  assert.equal(saisi.status, 201);

  const semaine = (token) => getAvecToken(server, `/api/agenda/semaine?date=${date}&eleveId=${eleveId}`, token);
  const { presences } = (await semaine(parent)).body;
  assert.deepEqual(
    presences.map((p) => [String(p.DatePresence).slice(0, 10), p.Statut]),
    [[date, 'absent']]
  );
  assert.equal((await semaine(secretaire)).body.presences, null);
});

test('minerval : la facture annuelle est présentée en trois trimestres', async () => {
  const { token } = (await login(server, 'parent.boboto@eduram.cd')).body;
  const factures = (await getAvecToken(server, '/api/finances/factures', token)).body;
  const minerval = factures.find((f) => /minerval/i.test(f.FraisLibelle));
  assert.equal(minerval.Tranches.length, 3);
  const total = (champ) => Math.round(minerval.Tranches.reduce((s, t) => s + t[champ] * 100, 0));
  assert.equal(total('MontantDu'), Math.round(minerval.MontantDu * 100));
  assert.equal(total('Solde'), Math.round(minerval.Solde * 100));
  assert.ok(factures.filter((f) => f !== minerval && !/minerval/i.test(f.FraisLibelle)).every((f) => f.Tranches === null));
});

test('tableau de bord : un parent peut le limiter à un de ses enfants', async () => {
  const { token } = (await login(server, 'parent.boboto@eduram.cd')).body;
  const [enfant] = (await getAvecToken(server, '/api/parents/mes-enfants', token)).body;
  const cles = async (id) =>
    (await getAvecToken(server, `/api/etablissements/tableau-de-bord?eleveId=${id}`, token)).body.indicateurs.map((i) => i.cle);
  assert.deepEqual(await cles(enfant.Id), ['devoirs', 'absences', 'solde']);
  assert.deepEqual(await cles(999999), ['enfants'], 'l’enfant d’un autre ne donne rien');
});
