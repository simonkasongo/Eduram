import {
  DEVISES,
  formaterMontant,
  libelleMethodePaiement,
  libelleOperateur,
} from '@eduram/shared';

function echapper(valeur) {
  return String(valeur ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** AAAA-MM-JJ (ou Date) → JJ/MM/AAAA, sans décalage de fuseau pour une date seule. */
function formaterJour(valeur) {
  if (!valeur) return '-';
  if (valeur instanceof Date) {
    const jour = String(valeur.getDate()).padStart(2, '0');
    const mois = String(valeur.getMonth() + 1).padStart(2, '0');
    return `${jour}/${mois}/${valeur.getFullYear()}`;
  }
  return String(valeur).slice(0, 10).split('-').reverse().join('/');
}

function ligne(libelle, valeur) {
  if (!valeur) return '';
  return `<tr><th scope="row">${echapper(libelle)}</th><td>${echapper(valeur)}</td></tr>`;
}

/**
 * Reçu imprimable d'un paiement confirmé. `p` est la ligne lue par la route
 * /finances/paiements/:id/recu.
 */
export function rendreRecu(p, imprimeLe = new Date()) {
  const deviseFacture = p.FactureDevise || DEVISES.USD;
  const eleve = [p.ElevePrenom, p.ElevePostnom, p.EleveNom].filter(Boolean).join(' ');
  const encaissePar = [p.EncaissePrenom, p.EncaisseNom].filter(Boolean).join(' ');
  const adresse = [p.EcoleAdresse, p.EcoleCommune, p.EcoleVille].filter(Boolean).join(', ');
  const contact = [p.EcoleTelephone, p.EcoleEmail].filter(Boolean).join(' · ');
  const methode =
    libelleMethodePaiement(p.Methode) + (p.Operateur ? ` (${libelleOperateur(p.Operateur)})` : '');
  const conversion =
    p.Devise !== deviseFacture && p.MontantEquivalent != null
      ? `${formaterMontant(p.MontantEquivalent, deviseFacture)}${
          p.TauxApplique ? ` au taux de ${Number(p.TauxApplique).toLocaleString('fr-FR')}` : ''
        }`
      : '';

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Reçu ${echapper(p.RecuNumero)} - ${echapper(eleve)}</title>
<style>
  @page { size: A5; margin: 12mm }
  * { box-sizing: border-box }
  body {
    margin: 0 auto;
    padding: 8px;
    max-width: 560px;
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 12px;
    line-height: 1.45;
    color: #121826;
  }
  p { margin: 0 }
  .entete { border-bottom: 2px solid #0a3a6b; padding-bottom: 8px }
  .ecole { font-size: 15px; font-weight: 700; color: #0a3a6b }
  .details { font-size: 10.5px; color: #5c6678 }
  h1 { margin: 14px 0 2px; font-size: 16px }
  .montant {
    margin: 12px 0;
    padding: 10px;
    border: 1px solid #0a3a6b;
    text-align: center;
    font-size: 20px;
    font-weight: 700;
    color: #0a3a6b;
  }
  table { width: 100%; border-collapse: collapse }
  th, td { padding: 5px 0; border-bottom: 1px solid #dde3ea; text-align: left; vertical-align: top }
  th { width: 42%; font-weight: 400; color: #5c6678 }
  td { font-weight: 600 }
  .signature { margin: 26px 0 0 auto; width: 55%; text-align: center }
  .trait { margin-top: 44px; border-top: 1px solid #121826 }
  .pied { margin-top: 18px; font-size: 9.5px; color: #5c6678; text-align: center }
</style>
</head>
<body>
  <header class="entete">
    <p class="ecole">${echapper(p.EcoleNom)}</p>
    ${adresse ? `<p class="details">${echapper(adresse)}</p>` : ''}
    ${contact ? `<p class="details">${echapper(contact)}</p>` : ''}
    ${p.EcoleNumero ? `<p class="details">Agrément : ${echapper(p.EcoleNumero)}</p>` : ''}
  </header>

  <h1>Reçu de paiement n° ${echapper(p.RecuNumero)}</h1>
  <p class="details">Payé le ${formaterJour(p.DatePaiement)}</p>

  <p class="montant">${echapper(formaterMontant(p.Montant, p.Devise))}</p>

  <table>
    ${ligne('Élève', eleve)}
    ${ligne('Matricule', p.Matricule)}
    ${ligne('Classe', p.ClasseNom)}
    ${ligne('Motif', p.FraisLibelle)}
    ${ligne('Année scolaire', p.AnneeLibelle)}
    ${ligne('Mode de paiement', methode)}
    ${ligne('Référence', p.Reference)}
    ${ligne('Montant imputé à la facture', conversion)}
    ${ligne('Montant de la facture', formaterMontant(p.MontantDu, deviseFacture))}
    ${ligne(`Reste à payer au ${formaterJour(imprimeLe)}`, formaterMontant(p.Solde, deviseFacture))}
    ${ligne('Encaissé par', encaissePar)}
  </table>

  <div class="signature">
    <div class="trait"></div>
    <p>Signature et cachet de l’établissement</p>
  </div>

  <p class="pied">Document imprimé depuis Eduram le ${formaterJour(imprimeLe)}.</p>
</body>
</html>`;
}
