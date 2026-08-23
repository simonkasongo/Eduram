import { eduramApi } from '../../shared/api/eduramApi';

/**
 * Ouvre le reçu dans une fenêtre dédiée puis déclenche l'impression.
 * Le document est autonome : l'école peut l'imprimer ou l'enregistrer en PDF
 * sans dépendre des styles de l'application.
 */
export async function imprimerRecu(paiementId) {
  const document = await eduramApi.finances.recu(paiementId);

  const fenetre = window.open('', '_blank', 'width=760,height=920');
  if (!fenetre) {
    throw new Error('Autorisez les fenêtres surgissantes pour imprimer le reçu.');
  }

  fenetre.document.open();
  fenetre.document.write(document);
  fenetre.document.close();
  fenetre.focus();
  fenetre.print();
}

export default imprimerRecu;
