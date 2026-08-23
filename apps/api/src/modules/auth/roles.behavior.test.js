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
