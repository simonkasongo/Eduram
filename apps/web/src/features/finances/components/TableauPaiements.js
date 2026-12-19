import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  formaterMontant,
  libelleMethodePaiement,
  libelleOperateur,
} from '../../../shared/rbac';
import { imprimerRecu } from '../imprimerRecu';
import './TableauPaiements.css';
import { Alert } from '../../../shared/components/ui';

function TableauPaiements({ lignes, colonneEleve = false }) {
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(null);

  if (lignes.length === 0) {
    return <p className="tableau-paiements-vide">Aucun paiement enregistré pour l’instant.</p>;
  }

  const imprimer = async (paiementId) => {
    setErreur('');
    setEnCours(paiementId);
    try {
      await imprimerRecu(paiementId);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(null);
    }
  };

  return (
    <>
      {erreur && <Alert tone="danger">{erreur}</Alert>}
      <table className="tableau-paiements">
        <thead>
          <tr>
            <th>Date</th>
            {colonneEleve && <th>Élève</th>}
            <th>Méthode</th>
            <th>Référence</th>
            <th>Reçu</th>
            <th>Montant</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => {
            const conversion =
              ligne.tauxApplique != null && ligne.montantEquivalent != null;
            return (
              <tr key={ligne.id}>
                <td>{ligne.date}</td>
                {colonneEleve && <td>{ligne.eleveNom}</td>}
                <td>
                  {libelleMethodePaiement(ligne.methode)}
                  {ligne.operateur ? ` (${libelleOperateur(ligne.operateur)})` : ''}
                </td>
                <td>{ligne.reference}</td>
                <td>
                  {ligne.recuNumero ? (
                    <button
                      type="button"
                      className="tableau-paiements-recu"
                      onClick={() => imprimer(ligne.id)}
                      disabled={enCours === ligne.id}
                    >
                      {ligne.recuNumero}
                    </button>
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  {formaterMontant(ligne.montant, ligne.devise)}
                  {conversion && (
                    <span className="tableau-paiements-equivalent">
                      ≈ {formaterMontant(ligne.montantEquivalent, ligne.deviseImputation)} au taux
                      de {Number(ligne.tauxApplique).toLocaleString('fr-CD')}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

TableauPaiements.propTypes = {
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
      date: PropTypes.string.isRequired,
      eleveNom: PropTypes.string,
      methode: PropTypes.string.isRequired,
      operateur: PropTypes.string,
      reference: PropTypes.string,
      recuNumero: PropTypes.string,
      montant: PropTypes.number.isRequired,
      devise: PropTypes.string.isRequired,
      tauxApplique: PropTypes.number,
      montantEquivalent: PropTypes.number,
      deviseImputation: PropTypes.string,
    })
  ).isRequired,
  colonneEleve: PropTypes.bool,
};

export default TableauPaiements;
