import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composerMessage,
  nombreSegmentsSms,
  retirerAccents,
  GABARITS,
  CANAUX,
  LONGUEUR_MAX_SMS,
} from './notifications.js';

test('un SMS part sans accent pour ne pas doubler le coût d’envoi', () => {
  const message = composerMessage(
    GABARITS.ABSENCE_CONSTATEE,
    { eleve: 'Grâce Ilunga', date: '12/09', ecole: 'Collège Boboto' },
    CANAUX.SMS
  );

  assert.equal(/[éèêàçô]/i.test(message), false);
  assert.match(message, /College Boboto/);
  assert.match(message, /Grace Ilunga/);
  assert.ok(message.length <= LONGUEUR_MAX_SMS);
});

test('WhatsApp conserve les accents', () => {
  const message = composerMessage(
    GABARITS.ABSENCE_CONSTATEE,
    { eleve: 'Grâce Ilunga', date: '12/09', ecole: 'Collège Boboto' },
    CANAUX.WHATSAPP
  );

  assert.match(message, /Collège Boboto/);
});

test('le nom de l’école est toujours rappelé, même sans contexte', () => {
  const message = composerMessage(GABARITS.BULLETIN_DISPONIBLE, {
    eleve: 'Joseph Kalala',
    periode: '1re periode',
  });
  assert.match(message, /Eduram/);
});

test('un gabarit inconnu rend une chaîne vide au lieu de lever une erreur', () => {
  assert.equal(composerMessage('gabarit_absent', {}), '');
});

test('le décompte des segments SMS suit la facturation par 153 caractères', () => {
  assert.equal(nombreSegmentsSms('court'), 1);
  assert.equal(nombreSegmentsSms('a'.repeat(LONGUEUR_MAX_SMS)), 1);
  assert.equal(nombreSegmentsSms('a'.repeat(LONGUEUR_MAX_SMS + 1)), 2);
  assert.equal(nombreSegmentsSms('a'.repeat(400)), 3);
});

test('les accents composés sont bien retirés', () => {
  assert.equal(retirerAccents('Réinscription à l’école'), 'Reinscription a l’ecole');
});

test('le devoir publié nomme les enfants concernés pour les parents', () => {
  const pourEleve = composerMessage(
    GABARITS.DEVOIR_PUBLIE,
    { cours: 'Mathématiques', dateLimite: 'mercredi 24 décembre', ecole: 'Collège Boboto' },
    CANAUX.WHATSAPP
  );
  assert.equal(
    pourEleve,
    'Collège Boboto: nouveau devoir de Mathématiques a remettre le mercredi 24 décembre.'
  );

  const pourParent = composerMessage(
    GABARITS.DEVOIR_PUBLIE,
    { cours: 'Mathématiques', dateLimite: 'mercredi 24 décembre', eleve: 'Grâce et Paul', ecole: 'Collège Boboto' },
    CANAUX.WHATSAPP
  );
  assert.match(pourParent, /pour Grâce et Paul a remettre/);
});
