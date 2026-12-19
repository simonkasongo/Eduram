import { useState } from 'react';
import PropTypes from 'prop-types';
import { DEVISES, formaterMontant } from '../../../shared/rbac';
import './TauxChange.css';
import { Alert } from '../../../shared/components/ui';

/**
 * Taux USD → CDF de l'école. Tant qu'aucun taux n'est saisi, Eduram applique
 * une valeur indicative : l'avertissement le rappelle explicitement.
 */
function TauxChange({ taux, onEnregistrer }) {
  const [valeur, setValeur] = useState(taux?.taux ? String(taux.taux) : '');
  const [dateEffet, setDateEffet] = useState('');
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const enregistrer = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    setSucces('');

    const nombre = Number(valeur);
    if (!Number.isFinite(nombre) || nombre <= 0) {
      setErreur('Indiquez un taux positif, en francs congolais pour un dollar.');
      return;
    }

    setEnvoi(true);
    try {
      const enregistre = await onEnregistrer({
        taux: nombre,
        dateEffet: dateEffet || undefined,
      });
      setSucces(
        `Taux enregistré : 1 ${DEVISES.USD} = ${Number(enregistre.taux).toLocaleString('fr-CD')} FC` +
          (enregistre.dateEffet ? ` à partir du ${enregistre.dateEffet}.` : '.')
      );
      setDateEffet('');
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <section className="app-section taux-change">
      <h2 className="app-section-title">Taux de change</h2>

      <div className="taux-change-courant">
        <p className="taux-change-valeur">
          1 {DEVISES.USD} = {Number(taux?.taux || 0).toLocaleString('fr-CD')} FC
        </p>
        <p className="taux-change-detail">
          {taux?.valeurIndicative
            ? 'Valeur indicative Eduram : aucun taux n’a encore été saisi par l’école. Les conversions des encaissements l’utiliseront tant qu’un taux officiel n’est pas enregistré.'
            : `En vigueur depuis le ${String(taux?.dateEffet || '').slice(0, 10)}${
                taux?.definiPar ? `, saisi par ${taux.definiPar}` : ''
              }.`}
        </p>
        <p className="taux-change-exemple">
          Exemple : {formaterMontant(100, DEVISES.USD)} de frais correspondent à{' '}
          {formaterMontant(Number(taux?.taux || 0) * 100, DEVISES.CDF)}.
        </p>
      </div>

      {taux?.valeurIndicative && (
        <p className="taux-change-avertissement">
          Enregistrez le taux pratiqué par l’école : un reçu opposable doit mentionner le taux
          réellement appliqué à l’encaissement.
        </p>
      )}

      <form className="taux-change-formulaire" onSubmit={enregistrer}>
        <label className="taux-change-label">
          Nouveau taux (FC pour 1 USD)
          <input
            type="number"
            step="0.0001"
            min="0"
            value={valeur}
            onChange={(evenement) => setValeur(evenement.target.value)}
            placeholder="2800"
          />
        </label>
        <label className="taux-change-label">
          Date d’effet
          <input
            type="date"
            value={dateEffet}
            onChange={(evenement) => setDateEffet(evenement.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={envoi}>
          {envoi ? 'Enregistrement…' : 'Enregistrer le taux'}
        </button>
      </form>

      {erreur && <Alert tone="danger">{erreur}</Alert>}
      {succes && <Alert tone="success">{succes}</Alert>}
    </section>
  );
}

TauxChange.propTypes = {
  taux: PropTypes.shape({
    taux: PropTypes.number,
    dateEffet: PropTypes.string,
    valeurIndicative: PropTypes.bool,
    definiPar: PropTypes.string,
  }),
  onEnregistrer: PropTypes.func.isRequired,
};

export default TauxChange;
