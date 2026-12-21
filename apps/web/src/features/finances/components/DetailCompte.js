import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi, mapFacture } from '../../../shared/api/eduramApi';
import { Alert, EmptyState, LoadingState } from '../../../shared/components/ui';
import CarteFacture from './CarteFacture';
import './DetailCompte.css';

/** Factures d'un élève et paiements déjà enregistrés (consultation seule). */
function DetailCompte({ eleveId }) {
  const [factures, setFactures] = useState(null);
  const [erreur, setErreur] = useState('');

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
  }, [chargerFactures]);

  if (erreur) return <Alert tone="danger">{erreur}</Alert>;
  if (!factures) return <LoadingState label="Chargement des factures…" />;

  return (
    <div className="detail-compte">
      {factures.length === 0 ? (
        <EmptyState compact title="Aucune facture" description="Aucun frais n’est facturé à cet élève." />
      ) : (
        factures.map((facture) => <CarteFacture key={facture.id} facture={facture} />)
      )}
    </div>
  );
}

DetailCompte.propTypes = {
  eleveId: PropTypes.number.isRequired,
};

export default DetailCompte;
