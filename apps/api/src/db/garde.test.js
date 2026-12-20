import test from 'node:test';
import assert from 'node:assert/strict';
import { adresseMigration, estBaseLocale, memeBase, verifierCible } from './garde.js';

const LOCALE = 'postgres://postgres:test@127.0.0.1:55432/eduram';
const NEON_DIRECTE = 'postgresql://u:p@ep-abc-123.us-east-1.aws.neon.tech/neondb?sslmode=require';
const NEON_POOLER = 'postgresql://u:p@ep-abc-123-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require';

test('la migration suit la base de l’API, pas une adresse directe étrangère', () => {
  // Cas de l'incident : API sur la base locale, secret Neon présent dans l'environnement.
  assert.equal(adresseMigration({ databaseUrl: LOCALE, databaseUrlUnpooled: NEON_DIRECTE }), LOCALE);
  // Même base Neon : l'adresse directe est préférée pour migrer.
  assert.equal(
    adresseMigration({ databaseUrl: NEON_POOLER, databaseUrlUnpooled: NEON_DIRECTE }),
    NEON_DIRECTE
  );
  assert.ok(memeBase(NEON_POOLER, NEON_DIRECTE));
  assert.ok(!memeBase(LOCALE, NEON_DIRECTE));
});

test('une base distante exige une confirmation qui la nomme', () => {
  assert.ok(estBaseLocale(LOCALE));
  assert.equal(verifierCible(LOCALE, 'Seed', ''), null);
  assert.match(verifierCible(NEON_DIRECTE, 'Seed', ''), /EDURAM_CONFIRMER_BASE=neondb/);
  assert.match(verifierCible(NEON_DIRECTE, 'Seed', 'eduram'), /refusé/);
  assert.equal(verifierCible(NEON_DIRECTE, 'Seed', 'neondb'), null);
  assert.doesNotMatch(verifierCible(NEON_DIRECTE, 'Seed', ''), /u:p@/);
});
