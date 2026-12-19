import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi, mapFacture, mapPaiement } from '../../../shared/api/eduramApi';
import { formaterMontant } from '../../../shared/rbac';
import { Alert, Button, EmptyState, LoadingState } from '../../../shared/components/ui';
import { imprimerRecu } from '../imprimerRecu';
import CarteFacture from './CarteFacture';
import FormulairePaiement from './FormulairePaiement';
import './DetailCompte.css';

/**
 * Factures d'un élève et leurs encaissements. Avec `peutEncaisser`, chaque
 * facture non soldée propose le formulaire d'encaissement.
 */
function DetailCompte({ eleveId, peutEncaisser = false, taux = null, onPaiement }) {
  const [factures, setFactures] = useState(null);
  const [operateurs, setOperateurs] = useState([]);
  const [erreur, setErreur] = useState('');
  const [dernierPaiement, setDernierPaiement] = useState(null);
  const [erreurImpression, setErreurImpression] = useState('');
  const [impression, setImpression] = useState(false);

  const chargerFactures = useCallback(
    () =>
      eduramApi.finances
        .factures({ eleveId })
        .then((rows) => setFactures(rows.map(mapFacture))),
    [eleveId]
  );

  useEffect(() => {
    setFactures(null);
    setErreur('');
    chargerFactures().catch((err) => setErreur(err.message));
    if (peutEncaisser) {
      eduramApi.finances
        .operateurs()
        .then((reponse) => setOperateurs(reponse.operateurs || []))
        .catch(() => setOperateurs([]));
    }
  }, [chargerFactures, peutEncaisser]);

  const payer = async (facture, payload) => {
    const { paiement } = await eduramApi.finances.payer(payload);
    setDernierPaiement({ ...mapPaiement(paiement, facture.devise), fraisLibelle: facture.fraisLibelle });
    setErreurImpression('');
    // Le paiement est enregistré : un échec du rechargement ne doit pas
    // apparaître comme un échec de l'encaissement.
    await chargerFactures().catch(() => {});
    onPaiement?.();
  };

  const imprimer = async () => {
    setErreurImpression('');
    setImpression(true);
    try {
      await imprimerRecu(dernierPaiement.id);
    } catch (err) {
      setErreurImpression(err.message);
    } finally {
      setImpression(false);
    }
  };

  if (erreur) return <Alert tone="danger">{erreur}</Alert>;
  if (!factures) return <LoadingState label="Chargement des factures…" />;

  return (
    <div className="detail-compte">
      {dernierPaiement && (
        <Alert
          tone="success"
          title={`Encaissement de ${formaterMontant(dernierPaiement.montant, dernierPaiement.devise)} enregistré`}
          onClose={() => setDernierPaiement(null)}
          action={
            <Button size="sm" variant="secondary" onClick={imprimer} loading={impression}>
              Imprimer le reçu
            </Button>
          }
        >
          {dernierPaiement.fraisLibelle} — reçu n° {dernierPaiement.recuNumero}.
          {erreurImpression && <span className="detail-compte-erreur"> {erreurImpression}</span>}
        </Alert>
      )}

      {factures.length === 0 ? (
        <EmptyState compact title="Aucune facture" description="Aucun frais n’est facturé à cet élève." />
      ) : (
        factures.map((facture) => (
          <CarteFacture key={facture.id} facture={facture}>
            {peutEncaisser && facture.solde > 0 && (
              <FormulairePaiement
                facture={facture}
                taux={taux}
                operateurs={operateurs}
                onPayer={(payload) => payer(facture, payload)}
              />
            )}
          </CarteFacture>
        ))
      )}
    </div>
  );
}

DetailCompte.propTypes = {
  eleveId: PropTypes.number.isRequired,
  peutEncaisser: PropTypes.bool,
  taux: PropTypes.shape({
    taux: PropTypes.number,
    dateEffet: PropTypes.string,
    valeurIndicative: PropTypes.bool,
  }),
  onPaiement: PropTypes.func,
};

export default DetailCompte;
