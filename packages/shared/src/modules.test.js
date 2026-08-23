import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODULES,
  CATALOGUE_MODULES,
  fusionnerConfiguration,
  routeModuleActive,
  moduleParRoute,
  configurationParDefaut,
} from './modules.js';

test('sans configuration enregistrée le catalogue fait foi', () => {
  const configuration = fusionnerConfiguration([]);
  const notes = configuration.find((m) => m.cle === MODULES.NOTES);
  const reinscription = configuration.find((m) => m.cle === MODULES.REINSCRIPTION);

  assert.equal(notes.actif, true);
  // La réinscription n'est pas ouverte tant que l'école ne l'a pas demandée.
  assert.equal(reinscription.actif, false);
});

test('un module verrouillé ne peut pas être éteint', () => {
  const configuration = fusionnerConfiguration([
    { cleModule: MODULES.COMMUNICATION, actif: false },
    { cleModule: MODULES.DISCIPLINE, actif: false },
  ]);

  assert.equal(configuration.find((m) => m.cle === MODULES.COMMUNICATION).actif, true);
  assert.equal(configuration.find((m) => m.cle === MODULES.DISCIPLINE).actif, false);
});

test('la configuration est rendue dans l’ordre demandé par l’école', () => {
  const configuration = fusionnerConfiguration([
    { cleModule: MODULES.FINANCES, actif: true, ordre: 0 },
    { cleModule: MODULES.TABLEAU_DE_BORD, actif: true, ordre: 1 },
  ]);

  assert.equal(configuration[0].cle, MODULES.FINANCES);
  assert.equal(configuration[1].cle, MODULES.TABLEAU_DE_BORD);
});

test('une route hors catalogue reste accessible', () => {
  const configuration = fusionnerConfiguration([]);
  assert.equal(routeModuleActive('/mes-enfants', configuration), true);
  assert.equal(moduleParRoute('/mes-enfants'), null);
});

test('une route dont le module est éteint devient inaccessible', () => {
  const configuration = fusionnerConfiguration([{ cleModule: MODULES.AGENDA, actif: false }]);
  assert.equal(routeModuleActive('/agenda', configuration), false);
  assert.equal(routeModuleActive('/notes', configuration), true);
});

test('chaque module du catalogue est complet et unique', () => {
  const cles = new Set();
  const routes = new Set();

  CATALOGUE_MODULES.forEach((mod) => {
    assert.ok(mod.cle, 'clé manquante');
    assert.ok(mod.libelle, `libellé manquant pour ${mod.cle}`);
    assert.ok(mod.description, `description manquante pour ${mod.cle}`);
    assert.ok(mod.route?.startsWith('/'), `route invalide pour ${mod.cle}`);
    assert.ok(Array.isArray(mod.permissions) && mod.permissions.length > 0);
    assert.equal(cles.has(mod.cle), false, `clé dupliquée : ${mod.cle}`);
    assert.equal(routes.has(mod.route), false, `route dupliquée : ${mod.route}`);
    cles.add(mod.cle);
    routes.add(mod.route);
  });

  assert.equal(configurationParDefaut().length, CATALOGUE_MODULES.length);
});
