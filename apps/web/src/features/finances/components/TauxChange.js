import { useState } from 'react';
import PropTypes from 'prop-types';
import { DEVISES, formaterMontant } from '../../../shared/rbac';
import { Alert, Button, Field, Input } from '../../../shared/components/ui';
import { dateDuJourIso, formaterDate } from '../../../shared/utils/dates';
import './TauxChange.css';

/**
 * Taux USD → CDF de l'école. Tant qu'aucun taux n'est saisi, Eduram applique
 * une valeur indicative : l'avertissement le rappelle explicitement.
 */
function TauxChange({ taux, onEnregistrer }) {
  const [valeur, setValeur] = useState(taux?.taux ? String(taux.taux) : '');
  const [dateEffet, setDateEffet] = useState(dateDuJourIso);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const tauxActuel = Number(taux?.taux || 0);

  const enregistrer = async (evenement) => {
    evenement.preventDefault();
    setErreur('');

    const nombre = Number(String(valeur).replace(',', '.'));
    if (!Number.isFinite(nombre) || nombre <= 0) {
      setErreur('Indiquez un taux positif, en francs congolais pour un dollar.');
      return;
    }

    setEnvoi(true);
    try {
      await onEnregistrer({ taux: nombre, dateEffet: dateEffet || undefined });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="taux-change">
      <div className="taux-change-courant">
        <p className="taux-change-valeur">
          1 {DEVISES.USD} = {tauxActuel.toLocaleString('fr-FR')} FC
        </p>
        <p className="taux-change-detail">
          {taux?.valeurIndicative
            ? 'Valeur indicative Eduram : aucun taux n’a encore été saisi par l’école.'
            : `En vigueur depuis le ${formaterDate(taux?.dateEffet, 'long')}${
                taux?.definiPar ? `, saisi par ${taux.definiPar}` : ''
              }.`}{' '}
          Exemple : {formaterMontant(100, DEVISES.USD)} ={' '}
          {formaterMontant(tauxActuel * 100, DEVISES.CDF)}.
        </p>
      </div>

      {taux?.valeurIndicative && (
        <Alert tone="warning">
          Enregistrez le taux pratiqué par l’école : un reçu opposable doit mentionner le taux
          réellement appliqué à l’encaissement.
        </Alert>
      )}

      <form className="taux-change-formulaire" onSubmit={enregistrer} noValidate>
        <Field label="Taux (FC pour 1 USD)" required>
          <Input
            inputMode="decimal"
            value={valeur}
            onChange={(evenement) => setValeur(evenement.target.value)}
            placeholder="2800"
          />
        </Field>
        <Field label="Date d’effet">
          <Input
            type="date"
            value={dateEffet}
            onChange={(evenement) => setDateEffet(evenement.target.value)}
          />
        </Field>
        <Button type="submit" loading={envoi}>
          Enregistrer le taux
        </Button>
      </form>

      {erreur && <Alert tone="danger">{erreur}</Alert>}
    </div>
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
