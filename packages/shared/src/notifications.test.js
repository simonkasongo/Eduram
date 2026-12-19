import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composerMessage,
  nombreSegmentsSms,
  retirerAccents,
  GABARITS,
  CANAUX,
  LONGUEUR_MAX_SMS,
  versAlphabetSms,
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
    'Collège Boboto : nouveau devoir de Mathématiques, à remettre le mercredi 24 décembre.'
  );

  const pourParent = composerMessage(
    GABARITS.DEVOIR_PUBLIE,
    { cours: 'Mathématiques', dateLimite: 'mercredi 24 décembre', eleve: 'Grâce et Paul', ecole: 'Collège Boboto' },
    CANAUX.WHATSAPP
  );
  assert.match(pourParent, /pour Grâce et Paul, à remettre/);
});

// Alphabet GSM 03.38 de base, sans la table d'extension.
const ALPHABET_GSM =
  /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà]*$/;

test('aucun SMS ne sort de l’alphabet GSM, quel que soit le gabarit', () => {
  const contexte = {
    eleve: 'Grâce Œlinga',
    date: '12/09',
    statut: 'acceptée',
    cours: 'Mathématiques',
    periode: '1re période',
    dateLimite: 'mercredi 24 décembre',
    categorie: 'Comportement',
    protocole: 'Retards répétés',
    occurrences: 3,
    montant: '1 285 000 FC',
    recu: 'EDU-2026-000001',
    solde: '$250,00',
    echeance: '30 juin',
    dateFermeture: '15 août',
    classe: '3e A',
    identifiant: 'parent@eduram.cd',
    motDePasse: 'Demo123!',
    ecole: 'Collège Saint-Raphaël',
  };
  for (const gabarit of Object.values(GABARITS)) {
    const sms = composerMessage(gabarit, contexte, CANAUX.SMS);
    assert.ok(sms.length > 0, gabarit);
    assert.match(sms, ALPHABET_GSM, `${gabarit} : ${sms}`);
  }
});

test('versAlphabetSms remplace la ponctuation typographique', () => {
  assert.equal(versAlphabetSms('l’école « Saint-Raphaël »'), 'l\'ecole "Saint-Raphael"');
  assert.equal(versAlphabetSms('cœur\u00a0:'), 'coeur :');
});
