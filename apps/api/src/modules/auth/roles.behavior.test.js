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
  const { body } = await login(server, 'econome.malula@eduram.cd');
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
  return { status: res.status, body: await res.json() };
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

test('économe : encaissement d’une facture d’élève avec reçu', async () => {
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

  const paiement = await postAvecToken(server, '/api/finances/paiements', body.token, {
    factureId: facture.Id,
    montant: 1,
    devise: facture.Devise,
    methode: 'especes',
  });
  assert.equal(paiement.status, 201);
  assert.ok(paiement.body.paiement.RecuNumero);
  assert.equal(Number(paiement.body.facture.Solde), Number(facture.Solde) - 1);
});
